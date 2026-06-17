require('dotenv').config();

const pool_            = require('../../util/pool_');
const response_        = require('../../util/response');
const { v4: uuidv4 }   = require('uuid');
const jwt              = require('jwt-simple');

exports.getStats = async ctx => {

    let totals = await pool_.rodaris.manual.get(`
        SELECT COUNT(*) AS total_shipments
        FROM shipments
        WHERE status_id = 1
    `);

    let statuses = await pool_.rodaris.manual.get(`
        SELECT
            st.id,
            st.name,
            COUNT(sh.id) AS total
        FROM statuses st
        LEFT JOIN shipments sh
            ON sh.current_status_id = st.id
            AND sh.status_id = 1
        GROUP BY st.id, st.name
        ORDER BY st.id
    `);

    return ctx.body = response_.success({
        total_shipments : totals[0].total_shipments,
        statuses
    });
}