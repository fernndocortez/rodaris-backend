require('dotenv').config();

const pool_            = require('../../util/pool_');
const response_        = require('../../util/response');
const { v4: uuidv4 }   = require('uuid');
const jwt              = require('jwt-simple');
const _ = require("lodash");
const moment = require("moment");

exports.getTracking = async ctx => {

    let { tracking_code } = ctx.params;

    tracking_code = tracking_code.toString().padStart(8, '0');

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

    if (rows.length) {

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

        return ctx.body = response_.success(
            {...rows[0], logs : rowsLogs},
            'OK'
        );
        
    } else {
        return ctx.body = response_.error('custom', 'No se encontraron datos');
    }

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