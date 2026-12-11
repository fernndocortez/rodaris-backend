require('dotenv').config();
const Sequelize = require('sequelize');

let pools = {}

const connect = async (poolDefinition) => {

	for (let pool of poolDefinition) {
		if (pool.name && pool.host) {
			let user = pool.user;
			let pass = pool.pass;
			let options = {
				host: pool.host,
				port: pool.port,
				dialect: 'mysql',
				pool: {
					max: pool.max,
					min: pool.min,
					acquire: 60000,
					idle: 60000
				},
				operatorsAliases: 0,
				logging: false,
				define: {
					timestamps: true,
					underscored: true,
					paranoid: true
				},
				retry: {
					match: [/Deadlock/i, /Lock/i],
					max: 10
				}
			};
			const sequelize = new Sequelize(pool.dbName, user, pass, options);
			pools[pool.name] = {
				sequelize
			}
		}
	}
};

const env = (k) => process.env[`LEGACY_${k}`] || process.env[k];

connect(
	[
		// Esquema del sistema anterior (users, statuses, shipments con tracking_code, tracking_logs).
		// Lo usan login, dashboard, registro y las guías antiguas. Si no hay LEGACY_DB_*, usa DB_*.
		{
			name: 'rodaris',
			dbName: env('DB_NAME'),
			user : env('DB_USER'),
			pass : env('DB_PASSWORD'),
			host : env('DB_HOST'),
			port : env('DB_PORT'),
			max  : process.env.DB_MAX_CON || 10,
			min  : process.env.DB_MIN_CON || 1
		},
		// Plataforma actual (rodaris-app): envíos nuevos y campañas de regalo. Solo lectura desde aquí.
		{
			name: 'core',
			dbName: process.env.DB_NAME,
			user : process.env.DB_USER,
			pass : process.env.DB_PASSWORD,
			host : process.env.DB_HOST,
			port : process.env.DB_PORT,
			max  : process.env.DB_MAX_CON || 10,
			min  : process.env.DB_MIN_CON || 1
		}
	]
)

let assignObject = function (poolName) {
 return {
		manual : {
			get: async function (query, replacements = []) {
				return await pools[poolName].sequelize.query(query, {
					replacements: replacements,
					type: pools[poolName].sequelize.QueryTypes.SELECT
				});
			},
			insert: async function (query, replacements = []) {
				return await pools[poolName].sequelize.query(query, {
					replacements: replacements,
					type: pools[poolName].sequelize.QueryTypes.INSERT
				});
			},
			update: async function (query, replacements = []) {
				return await pools[poolName].sequelize.query(query, {
					replacements: replacements,
					type: pools[poolName].sequelize.QueryTypes.UPDATE
				});
			},
			transaction: async function (callback) {

				const transaction = await pools[poolName].sequelize.transaction();
				
				try {
					const result = await callback(transaction);
					await transaction.commit();
					return result;
				} catch (err) {
					await transaction.rollback();
					throw err;
				}
			},
		},
		auto : {
			get:  async function (table, obj) {
				let keys = obj ? Object.keys(obj) : []

				let arrayWhere   = []
				let replacements = []
				let where        = ''
				let query = ''

			  for (let i = 0; i < keys.length; i++) {
			    let element = keys[i];
			    arrayWhere.push(`${element} = ?`)
			    replacements.push(`${obj[element]}`)
			  }

			  query = `select * from ${table}`

				if (keys.length > 0) {
			 		where = arrayWhere.join(' and ')
			    query += ` where ${where}`
			  }

				return await pools[poolName].sequelize.query(query, {
					replacements: replacements,
					type: pools[poolName].sequelize.QueryTypes.SELECT
				});
			},
			insert: async function (table, obj) {

				let keys = Object.keys(obj)

				if (keys.length === 0) {
					return false;
				}

				let arrayFieldsQuery = []
				let arrayFieldsQueryParams = []
				let arrayParametersQuery = []

				for (let aux in obj) {
					let element = obj[aux];
					arrayFieldsQuery.push(aux)
					arrayParametersQuery.push(`${element}`)
					arrayFieldsQueryParams.push('?')
				}

				let queryFields = arrayFieldsQuery.join(',')
				let queryFieldsParams = arrayFieldsQueryParams.join(',')
				
				let query = `
					insert into ${table}
					(${queryFields})
					values
					(${queryFieldsParams});
				  `

				return await pools[poolName].sequelize.query(query, {
					replacements: arrayParametersQuery,
					type: pools[poolName].sequelize.QueryTypes.INSERT
				});
			},
			update: async function (table, obj, condition) {

				if (Object.keys(obj).length === 0 || Object.keys(condition).length === 0) {
					return false;
				}

				let arrayFieldsQuery = []
				let arrayFieldsQueryConditions = []
				let arrayParametersQuery = []
				let arrayParametersQueryConditions = []

				for (let aux in obj) {
					let element = obj[aux];
					arrayFieldsQuery.push(aux)
					arrayParametersQuery.push((element == null) ? null : `${element}`)
				}

				for (let aux in condition) {
					let element = condition[aux]
					arrayFieldsQueryConditions.push(aux)
					arrayParametersQuery.push(`${element}`)
				}

				let queryFields = arrayFieldsQuery.join('=?,')
				let queryFieldsParams = arrayFieldsQueryConditions.join('=? and ')
				
				let query = `
					update ${table} set 
					${queryFields}=?
					where
					(${queryFieldsParams}=?);
				  `
				await pools[poolName].sequelize.query(query, {
					replacements: arrayParametersQuery,
					type: pools[poolName].sequelize.QueryTypes.UPDATE
				});

				return true

			}
		}
	}
}

let rodaris = assignObject('rodaris')
let core = assignObject('core')


module.exports = {
	rodaris: rodaris,
	core: core
};