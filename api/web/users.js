require('dotenv').config();

const pool_ = require('../../util/pool_');
const response_ = require('../../util/response');
const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');

exports.upsert = async ctx => {

    let {
        id,
        dni,
        full_name,
        phone,
        password,
        status_id = 1
    } = ctx.request.body;

    if (!dni || !full_name) {
        ctx.status = 400;
        return ctx.body = response_.error(
            'validation_error',
            'DNI y nombre son obligatorios'
        );
    }

    // =====================================
    // UPDATE
    // =====================================

    if (id) {

        let userData = await pool_.rodaris.manual.get(`
            SELECT *
            FROM users
            WHERE id = ?
        `,[id]);

        if (!userData.length) {
            ctx.status = 404;
            return ctx.body = response_.error(
                'not_found',
                'Usuario no encontrado'
            );
        }

        let dniExists = await pool_.rodaris.manual.get(`
            SELECT id
            FROM users
            WHERE dni = ?
            AND id <> ?
        `,[dni,id]);

        if (dniExists.length) {
            ctx.status = 400;
            return ctx.body = response_.error(
                'already_exists',
                'El DNI ya se encuentra registrado'
            );
        }

        if (password) {

            let passwordHash = await bcrypt.hash(password, 10);

            await pool_.rodaris.manual.update(`
                UPDATE users
                SET
                    dni = ?,
                    full_name = ?,
                    phone = ?,
                    password = ?,
                    status_id = ?
                WHERE id = ?
            `,[
                dni,
                full_name,
                phone,
                passwordHash,
                status_id,
                id
            ]);

        } else {

            await pool_.rodaris.manual.update(`
                UPDATE users
                SET
                    dni = ?,
                    full_name = ?,
                    phone = ?,
                    status_id = ?
                WHERE id = ?
            `,[
                dni,
                full_name,
                phone,
                status_id,
                id
            ]);

        }

        return ctx.body = response_.success({}, 'Usuario actualizado');
    }

    // =====================================
    // CREATE
    // =====================================

    let dniExists = await pool_.rodaris.manual.get(`
        SELECT id
        FROM users
        WHERE dni = ?
    `,[dni]);

    if (dniExists.length) {
        ctx.status = 400;
        return ctx.body = response_.error(
            'already_exists',
            'El DNI ya se encuentra registrado'
        );
    }

    if (!password) {
        ctx.status = 400;
        return ctx.body = response_.error(
            'validation_error',
            'La contraseña es obligatoria'
        );
    }

    let passwordHash = await bcrypt.hash(password, 10);

    let userId = uuidv4();

    await pool_.rodaris.manual.insert(`
        INSERT INTO users(
            id,
            dni,
            full_name,
            phone,
            password,
            status_id
        )
        VALUES(
            ?,
            ?,
            ?,
            ?,
            ?,
            ?
        )
    `,[
        userId,
        dni,
        full_name,
        phone,
        passwordHash,
        status_id
    ]);

    return ctx.body = response_.success({
        id: userId
    }, 'Usuario registrado');
};

exports.getById = async ctx => {

    let { id } = ctx.params;

    let userData = await pool_.rodaris.manual.get(`
        SELECT
            id,
            dni,
            full_name,
            phone,
            status_id,
            created_at
        FROM users
        WHERE id = ?
    `,[id]);

    if (!userData.length) {
        ctx.status = 404;
        return ctx.body = response_.error(
            'not_found',
            'Usuario no encontrado'
        );
    }

    return ctx.body = response_.success(
        userData[0],
        'Ok'
    );
};

exports.updateStatus = async ctx => {

    let { id, checked : status_id } = ctx.request.body;

    let userData = await pool_.rodaris.manual.get(`
        SELECT id
        FROM users
        WHERE id = ?
    `,[id]);

    if (!userData.length) {
        ctx.status = 404;
        return ctx.body = response_.error(
            'not_found',
            'Usuario no encontrado'
        );
    }

    await pool_.rodaris.manual.update(`
        UPDATE users
        SET status_id = ?
        WHERE id = ?
    `,[status_id, id]);

    return ctx.body = response_.success(
        {},
        'Usuario actualizado correctamente'
    );
};

exports.getAll = async ctx => {

    let users = await pool_.rodaris.manual.get(`
        SELECT
            id,
            dni,
            full_name,
            phone,
            status_id,
            created_at
        FROM users
        ORDER BY full_name ASC
    `);
    

    // '1','created','Creado','1','2026-06-05 14:40:46','1'
    // '2','confirmed','Rocojo Confirmado','1','2026-06-05 14:40:46','1'
    // '3','in_transit','En tránsito','1','2026-06-05 14:40:46','1'
    // '4','ending','En ruta final','1','2026-06-05 14:40:46','1'
    // '5','delivered','Entregado','1','2026-06-05 14:40:46','1'
    // '7','cancelled','Cancelado','1','2026-06-05 14:40:46','1'


    return ctx.body = response_.success(
        users,
        'Ok'
    );
};