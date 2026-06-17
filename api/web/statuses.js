require('dotenv').config();

const pool_            = require('../../util/pool_');
const response_        = require('../../util/response');
const { v4: uuidv4 }   = require('uuid');
const jwt              = require('jwt-simple');

exports.getStatuses = async ctx => {

    let statuses = await pool_.rodaris.manual.get(`
        SELECT id, name
        FROM statuses
        WHERE is_active = 1
        ORDER BY id
    `);

    return ctx.body = response_.success(statuses);
}