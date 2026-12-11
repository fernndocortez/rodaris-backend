require('dotenv').config();

const pool_            = require('../../util/pool_');
const response_        = require('../../util/response');
const { v4: uuidv4 }   = require('uuid');
const jwt              = require('jwt-simple');
const _ = require("lodash");
const moment = require("moment");

/**
 * Consulta pública de guías. Busca en este orden y responde siempre con el mismo formato:
 *   1. Envíos de la plataforma actual (rodaris-app): código RD-…, guía MiFact (VM01-00005114) o solo el número.
 *   2. Campañas de regalo (RDX-NAV26-001).
 *   3. Guías del sistema anterior (tracking_code de 8 dígitos).
 * De los envíos nuevos y los regalos solo se muestran ciudades y empresa: nunca direcciones, personas ni teléfonos.
 */

// Estados de la plataforma actual → código del sistema anterior (el que ya entiende la web) + nombre a mostrar.
const CORE_STATUS = {
    REGISTERED:                 ['created',    'Solicitud registrada'],
    PICKUP_SCHEDULED:           ['confirmed',  'Recojo programado'],
    ASSIGNED:                   ['confirmed',  'Unidad asignada'],
    PICKED_UP:                  ['in_transit', 'Recojo realizado'],
    IN_TRANSIT:                 ['in_transit', 'En tránsito'],
    ARRIVED_DESTINATION:        ['in_transit', 'Llegó a destino'],
    OUT_FOR_DELIVERY:           ['ending',     'En ruta de entrega'],
    DELIVERED:                  ['delivered',  'Entregado'],
    DELIVERED_WITH_OBSERVATION: ['delivered',  'Entregado con observación'],
    DELIVERY_FAILED:            ['ending',     'Entrega no concretada'],
    INCIDENT:                   ['in_transit', 'Incidencia en proceso'],
    CARGO_AVAILABLE:            ['delivered',  'Cargo disponible'],
    CANCELLED:                  ['cancelled',  'Cancelado'],
};

// Fechas de la plataforma actual: guardadas en UTC, se muestran en hora de Lima.
const LIMA = (col, fmt) => `DATE_FORMAT(CONVERT_TZ(${col}, '+00:00', '-05:00'), '${fmt}')`;

/** Empresa (RUC 20…): nombre completo. Persona (DNI o RUC 10…): solo iniciales, los números son correlativos. */
const publicReceiver = (name, doc) => {
    if (!name) return null;
    const n = String(name).trim().toUpperCase();
    if (/^20\d{9}$/.test(String(doc || ''))) return n;
    return n.split(/\s+/).filter(Boolean).map((w) => `${w[0]}.`).join(' ');
};

const coreStatus = (code) => {
    const [status_code, name] = CORE_STATUS[code] || ['in_transit', code];
    return { status_code, current_status: String(name).toUpperCase(), status_detail: code };
};

async function findCoreShipment(raw) {
    const code = raw.toUpperCase();
    const where = ['s.code = ?'];
    const params = [code];

    // Guía MiFact: SERIE-NUMERO (VM01-5114 o VM01-00005114)
    const gre = code.match(/^([A-Z0-9]{3,8})-(\d{1,12})$/);
    if (gre) {
        where.push('(s.gre_series = ? AND s.gre_number IN (?, ?))');
        params.push(gre[1], gre[2].padStart(8, '0'), gre[2].replace(/^0+/, '') || gre[2]);
    }
    // Solo el número de guía (como en el sistema anterior)
    if (/^\d{1,12}$/.test(code)) {
        where.push('s.gre_number IN (?, ?)');
        params.push(code.padStart(8, '0'), code.replace(/^0+/, '') || code);
    }

    const rows = await pool_.core.manual.get(`
        SELECT
            s.id, s.code, s.gre_series, s.gre_number, s.status,
            v.plate AS vehicle,
            COALESCE(s.receiver_company, c.trade_name, c.business_name) AS receiver,
            CASE WHEN s.receiver_company IS NULL THEN c.ruc ELSE s.receiver_ruc END AS receiver_doc,
            s.origin_city, s.destination_city,
            ${LIMA('COALESCE(s.picked_up_at, s.pickup_scheduled_at, s.requested_at)', '%d/%m/%Y')} AS transferDate,
            ${LIMA('s.estimated_delivery_at', '%d/%m/%Y')} AS estimatedDeliveryDate,
            ${LIMA('s.delivered_at', '%d/%m/%Y %H:%i')} AS deliveredAt,
            ${LIMA('COALESCE(s.status_changed_at, s.updated_at)', '%d/%m/%Y %H:%i')} AS updated_at
        FROM shipments s
        LEFT JOIN vehicles v ON v.id = s.vehicle_id
        LEFT JOIN companies c ON c.id = s.company_id
        WHERE ${where.join(' OR ')}
        ORDER BY (s.code = ?) DESC, s.created_at DESC
        LIMIT 1
    `, [...params, code]);
    if (!rows.length) return null;
    const s = rows[0];

    const events = await pool_.core.manual.get(`
        SELECT id, to_status, ${LIMA('created_at', '%d/%m/%Y %H:%i')} AS created_at
        FROM shipment_events
        WHERE shipment_id = ? AND to_status IS NOT NULL AND type IN ('CREATED', 'STATUS', 'SCHEDULE', 'ASSIGNMENT', 'OVERRIDE')
        ORDER BY created_at ASC, id ASC
    `, [s.id]);

    return {
        id: s.id,
        source: 'shipment',
        tracking_code: s.code,
        gre: s.gre_series && s.gre_number ? `${s.gre_series}-${s.gre_number}` : null,
        ...coreStatus(s.status),
        vehicle: s.vehicle || null,
        receiver: publicReceiver(s.receiver, s.receiver_doc),
        transferDate: s.transferDate,
        arrivalAddress: s.destination_city ? String(s.destination_city).toUpperCase() : null,
        startAddress: s.origin_city ? String(s.origin_city).toUpperCase() : null,
        estimatedDeliveryDate: s.estimatedDeliveryDate,
        deliveredAt: s.deliveredAt,
        driver: null,
        reason: null,
        updated_at: s.updated_at,
        logs: events.map((e) => ({ id: e.id, created_at: e.created_at, ...coreStatus(e.to_status) })),
    };
}

async function findGift(raw) {
    const code = raw.toUpperCase();
    // La web pública quita todo lo que no es número (RDX-NAV26-001 → 26001): también se busca por los dígitos de la guía.
    const digits = /^\d{3,12}$/.test(raw) ? raw : '';
    const rows = await pool_.core.manual.get(`
        SELECT
            r.id, r.guide_code, r.status, r.fulfillment, r.company_name, r.option_title, r.variant,
            r.delivery_day, r.delivery_hour, c.name AS campaign,
            ${LIMA('r.created_at', '%d/%m/%Y %H:%i')} AS createdAt,
            ${LIMA('r.responded_at', '%d/%m/%Y %H:%i')} AS respondedAt,
            ${LIMA('r.updated_at', '%d/%m/%Y %H:%i')} AS updated_at
        FROM gift_recipients r
        INNER JOIN gift_campaigns c ON c.id = r.campaign_id
        WHERE r.guide_code = ?
           OR (? <> '' AND REGEXP_REPLACE(r.guide_code, '[^0-9]', '') = ?)
        ORDER BY (r.guide_code = ?) DESC, r.created_at DESC
        LIMIT 1
    `, [code, digits, digits, code]);
    if (!rows.length) return null;
    const g = rows[0];

    const st = (status_code, name, detail) => ({ status_code, current_status: name.toUpperCase(), status_detail: detail });
    const status =
        g.status === 'DECLINED' ? st('cancelled', 'No desea regalo', 'DECLINED')
        : g.status !== 'CHOSEN' ? st('created', 'Regalo por elegir', g.status)
        : g.fulfillment === 'DELIVERED' ? st('delivered', 'Entregado', 'DELIVERED')
        : g.fulfillment === 'PREPARING' ? st('in_transit', 'En preparación', 'PREPARING')
        : st('confirmed', 'Regalo elegido', 'CHOSEN');

    const logs = [{ id: 1, created_at: g.createdAt, ...st('created', 'Regalo en camino', 'CREATED') }];
    if (g.status === 'DECLINED') logs.push({ id: 2, created_at: g.respondedAt, ...status });
    if (g.status === 'CHOSEN') {
        logs.push({ id: 2, created_at: g.respondedAt, ...st('confirmed', 'Regalo elegido', 'CHOSEN') });
        if (g.fulfillment !== 'PENDING') logs.push({ id: 3, created_at: g.updated_at, ...status });
    }

    return {
        id: g.id,
        source: 'gift',
        tracking_code: g.guide_code,
        campaign: g.campaign,
        gift: g.status === 'CHOSEN' ? [g.option_title, g.variant].filter(Boolean).join(' · ') : null,
        ...status,
        vehicle: null,
        receiver: g.company_name ? String(g.company_name).toUpperCase() : null,
        transferDate: null,
        arrivalAddress: null,
        startAddress: 'RODARIS · LIMA',
        estimatedDeliveryDate: g.delivery_day ? [g.delivery_day, g.delivery_hour].filter(Boolean).join(', ') : null,
        driver: null,
        reason: null,
        updated_at: g.updated_at,
        logs,
    };
}

async function findLegacy(raw) {
    const tracking_code = raw.padStart(8, '0');
    const rows = await pool_.rodaris.manual.get(`
            SELECT
            s.id,
            s.tracking_code,
            s.current_status as status_code,
            UPPER(st.name) as current_status,
            s.vehicle,
            receiver,
            DATE_FORMAT(transferDate, '%d/%m/%Y') AS transferDate,
            arrivalAddress,
            startAddress,
            DATE_FORMAT(estimatedDeliveryDate, '%d/%m/%Y') AS estimatedDeliveryDate,
            UPPER(u.full_name) as driver,
            s.reason,
            DATE_FORMAT(s.updated_at, '%d/%m/%Y %H:%i') AS updated_at
        FROM shipments s
        INNER JOIN statuses st
            ON st.code = s.current_status
        INNER JOIN users u
            ON u.id = s.driverId
        WHERE tracking_code = ?
        `, [tracking_code]);
    if (!rows.length) return null;

    const rowsLogs = await pool_.rodaris.manual.get(`
            SELECT
            s.id,
            s.status_code as status_code,
            UPPER(st.name) as current_status,
            DATE_FORMAT(s.created_at, '%d/%m/%Y %H:%i') AS created_at
        FROM tracking_logs s
        INNER JOIN statuses st
        ON st.code = s.status_code
        WHERE shipment_id = ?
        `, [rows[0].id]);

    return { ...rows[0], source: 'legacy', logs: rowsLogs };
}

exports.getTracking = async ctx => {

    const raw = String(ctx.params.tracking_code || '').trim();
    if (!raw || raw.length > 45) {
        return ctx.body = response_.error('custom', 'No se encontraron datos');
    }

    // Si una base no responde, se sigue buscando en las otras.
    const tryFind = async (fn, label) => {
        try { return await fn(raw); } catch (e) { console.error(`consulta-guia [${label}]`, e.message); return null; }
    };

    const data = await tryFind(findCoreShipment, 'envíos')
        || await tryFind(findGift, 'regalos')
        || await tryFind(findLegacy, 'antiguas');

    if (data) return ctx.body = response_.success(data, 'OK');
    return ctx.body = response_.error('custom', 'No se encontraron datos');

}

exports.getStats = async ctx => {

    const rows = await pool_.rodaris.manual.get(`
        SELECT
            s.code,
            COUNT(sh.id) AS total
        FROM statuses s
        LEFT JOIN shipments sh
            ON s.code = sh.current_status
        GROUP BY s.code
    `, []);

    const stats = {};

    rows.forEach(row => {
        stats[row.code] = Number(row.total);
    });

    return ctx.body = response_.success(
        stats,
        'OK'
    );
}

exports.register = async ctx => {

    let { guide, vehicle, receiver, transferDate, arrivalAddress, startAddress, estimatedDeliveryDate, driverId, categoryId } = ctx.request.body;

    if (!guide) {
        return ctx.body = response_.error('custom', 'Guia de remisión requerida');
    }

    let shipmentExist = await pool_.rodaris.manual.get(`
        SELECT id
        FROM shipments
        WHERE tracking_code = ? and status_id = 1
    `,[guide]);

    if (shipmentExist.length) {
        return ctx.body = response_.error('custom', 'La guía de remisión ya se encuentra registrada');
    }

    let shipmentId = uuidv4();

    await pool_.rodaris.manual.insert(`
        INSERT INTO shipments(
            id,
            tracking_code,
            current_status,
            vehicle, receiver, transferDate, arrivalAddress, startAddress, estimatedDeliveryDate, driverId, category, created_at
        )
        VALUES(
            ?,
            ?,
            'created',
            ?, ?, ?, ?, ?, ?, ?, ?,
            DATE_SUB(NOW(), INTERVAL 5 HOUR)
        )
    `,[
        shipmentId,
        guide,
        vehicle, receiver, transferDate, arrivalAddress, startAddress, estimatedDeliveryDate, driverId, categoryId
    ]);

    await pool_.rodaris.manual.insert(`
        INSERT INTO tracking_logs(
            shipment_id,
            status_code,
            observation,
            user_id
        )
        VALUES(
            ?,
            ?,
            ?,
            ?
        )
    `,[
        shipmentId,
        'created',
        null,
        ctx.state.session.uuid
    ]);

    return ctx.body = response_.success({
        ...ctx.request.body
    }, 'Envío registrado');
};

exports.changeStatus = async ctx => {

    let { status, uuid, reason = null } = ctx.request.body;

    let shipmentData = await pool_.rodaris.manual.get(`
        SELECT *
        FROM shipments
        WHERE id = ?
    `,[uuid]);

    if (!shipmentData.length) {
        return ctx.body = response_.error('not_found', 'Guía de remisión no encontrada');
    }


    await pool_.rodaris.manual.update(`
        UPDATE shipments
        SET current_status = ?, updated_at = DATE_SUB(NOW(), INTERVAL 5 HOUR)
        WHERE id = ?
    `,[
        status,
        uuid
    ]);

    await pool_.rodaris.manual.insert(`
        INSERT INTO tracking_logs(
            shipment_id,
            status_code,
            observation,
            user_id,
            created_at
        )
        VALUES(
            ?,
            ?,
            ?,
            ?,
            DATE_SUB(NOW(), INTERVAL 5 HOUR)
        )
    `,[
        uuid,
        status,
        reason || null,
        ctx.state.session.uuid
    ]);

    return ctx.body = response_.success({}, 'Estado actualizado');
};

exports.getDetail = async ctx => {

    let { tracking_code } = ctx.params;

    let shipmentData = await pool_.rodaris.manual.get(`
        SELECT
            s.id,
            s.tracking_code,
            st.id as current_status_id,
            st.name as current_status,
            s.created_at
        FROM shipments s
        INNER JOIN statuses st
            ON st.id = s.current_status_id
        WHERE s.tracking_code = ?
    `,[tracking_code]);

    if (!shipmentData.length) {
        ctx.status = 404;
        return ctx.body = response_.error('not_found', 'Tracking no encontrado');
    }

    let shipment = shipmentData[0];

    let timeline = await pool_.rodaris.manual.get(`
        SELECT
            tl.id,
            st.name as status,
            tl.observation,
            u.full_name,
            tl.created_at
        FROM tracking_logs tl
        INNER JOIN statuses st
            ON st.id = tl.status_id
        INNER JOIN users u
            ON u.id = tl.user_id
        WHERE tl.shipment_id = ?
        ORDER BY tl.created_at ASC
    `,[shipment.id]);

    shipment.timeline = timeline;

    return ctx.body = response_.success(shipment);
};

exports.getAll = async ctx => {

    let shipments = await pool_.rodaris.manual.get(`
        SELECT
            s.id,
            s.tracking_code,
            s.current_status as status_code,
            UPPER(st.name) as current_status,
            s.vehicle,
            receiver,
            category,
            transferDate,
            arrivalAddress,
            startAddress,
            estimatedDeliveryDate,
            UPPER(u.full_name) as driver,
            s.reason,
            s.created_at,
            s.updated_at
        FROM shipments s
        INNER JOIN statuses st
            ON st.code = s.current_status
        INNER JOIN users u
            ON u.id = s.driverId
        ORDER BY CAST(s.tracking_code AS UNSIGNED) DESC
    `);

    return ctx.body = response_.success(shipments);
};




exports.getCurrents = async ctx => {

    const shipments = await pool_.rodaris.manual.get(`
        SELECT
            s.id,
            s.tracking_code,
            s.current_status as status_code,
            UPPER(st.name) as current_status,
            s.vehicle,
            receiver,
            transferDate,
            arrivalAddress,
            category,
            startAddress,
            estimatedDeliveryDate,
            UPPER(u.full_name) as driver,
            s.created_at,
            s.updated_at
        FROM shipments s
        INNER JOIN statuses st
            ON st.code = s.current_status
        INNER JOIN users u
            ON u.id = s.driverId
        WHERE s.current_status <> 'cancelled'
        ORDER BY CAST(s.tracking_code AS UNSIGNED) DESC
    `);

    const grouped = {
        created: [],
        confirmed: [],
        in_transit: [],
        ending: [],
        delivered: [],
    };

    const shipmentsWithPriority = shipments.map((shipment) => {
        const daysLeft = moment(shipment.estimatedDeliveryDate)
            .startOf("day")
            .diff(moment().startOf("day"), "days");

        let priority = "normal";

        if (daysLeft <= 1) {
            priority = "danger";
        } else if (daysLeft <= 2) {
            priority = "warning";
        }

        return {
            ...shipment,
            priority,
            daysLeft,
        };
    });

    Object.assign(
        grouped,
        _.groupBy(shipmentsWithPriority, "status_code")
    );

    return ctx.body = response_.success(grouped);
};