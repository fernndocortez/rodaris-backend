require('dotenv').config();
const redis = require("redis");
const { promisify } = require("util");
console.log('process.env.REDIS_URL', process.env.REDIS_URL)
const client = redis.createClient({ 
	url: process.env.REDIS_URL, 
	tls: {
		rejectUnauthorized: false
	},
	retry_strategy: function (options) {
		if (options.error) console.log('[Redis] Connection Error', options.error.code, options.error.message);
		// the reconnect retry will happen exactly after this time in milliseconds
		let attempt = options.attempt * 100;
		console.log('[Redis] Retrying connection in...', attempt, 'ms');
		return Math.max(attempt, 3000);
	}
});

client.on('connect', () => console.log('[Redis] Connection stablished'));
client.on('ready', () => console.log('[Redis] Connection ready'));
client.on('reconnecting', () => console.log('[Redis] Re-connecting...'));
client.on('error', (err) => console.log('[Redis] Connection Error:', err.code, err.message));

module.exports = {
	GET: promisify(client.GET).bind(client),
	KEYS: promisify(client.KEYS).bind(client),
	SETEX: promisify(client.SETEX).bind(client),
	SET: promisify(client.SET).bind(client),
	RPUSH: promisify(client.RPUSH).bind(client),
	LRANGE: promisify(client.LRANGE).bind(client),
	DEL: promisify(client.DEL).bind(client),
	SADD: promisify(client.SADD).bind(client),
	SMEMBERS: promisify(client.SMEMBERS).bind(client),
	RPOPLPUSH: promisify(client.RPOPLPUSH).bind(client),
	INCRBYFLOAT: promisify(client.INCRBYFLOAT).bind(client),
	MSET: promisify(client.MSET).bind(client),
	INCR: promisify(client.INCR).bind(client),
	ZADD: promisify(client.ZADD).bind(client),
	ZRANGE: promisify(client.ZRANGE).bind(client),
	ZREMRANGEBYSCORE: promisify(client.ZREMRANGEBYSCORE).bind(client),
	GETSET: promisify(client.GETSET).bind(client),
	LPOP: promisify(client.LPOP).bind(client),
	ZPOPMIN: promisify(client.ZPOPMIN).bind(client),
	HSET: promisify(client.HSET).bind(client),
	SISMEMBER: promisify(client.SISMEMBER).bind(client),
	ZRANK: promisify(client.ZRANK).bind(client),
	DECR: promisify(client.DECR).bind(client),
	SREM: promisify(client.SREM).bind(client),
	redis_: client
};
