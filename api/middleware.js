const jwt      			= require('jwt-simple');
const response 			= require('../util/response');
const pool_ 	   		= require('../util/pool_');

exports.log = async (ctx, next) => {
	console.log('request:', ctx.method, ctx.url);
	// console.log('query:', ctx.query);
	// console.log('headers:', ctx.request.headers)
	// console.log('body:', ctx.request.body);
	// console.log('auth:', ctx.header.authorization);
	await next();
	// const responseSizeInBytes = Buffer.byteLength(JSON.stringify(ctx.response.body));
	// const responseSizeInBytesHeaders = Buffer.byteLength(JSON.stringify(ctx.request.headers));
	// console.log('Tamaño de la respuesta en bytes:', responseSizeInBytes, responseSizeInBytesHeaders);

	
};

exports.handleError = async (ctx, next) => {
	try {
		await next();
	} catch (err) {
		ctx.app.emit('error', err, ctx);
		return ctx.body = response.error('custom', err.toString())
	}
};

exports.loadSession = async (ctx, next) => {
	
	let headers 		= ctx.request.headers;
	let authorization 	= headers.authorization;

	if (authorization) {

		console.log('TOKEN', authorization)

		try {
			let token          = authorization.split(' ')[1];
			ctx.state.session  = jwt.decode(token, process.env.JWT_KEY);
			console.log('ctx.state.session Session valida', ctx.state.session)

			await next();

		} catch (e) {
			ctx.status = 401
			return ctx.body = response.error('custom', e.message)
		}
	} else {
		ctx.status = 401
		return ctx.body = response.error('custom', 'Debe enviar token de autorizacion')
	}

	
	
};

exports.loadOptionalSession = async (ctx, next) => {
	
	let headers 		= ctx.request.headers;
	let authorization 	= headers.authorization;

	if (authorization) {
		try {
			let token          = authorization.split(' ')[1];
			ctx.state.session  = jwt.decode(token, process.env.JWT_KEY);
		} catch (e) {
			console.log('No hay sesion activa')
		}
	}

	await next();
	
};

exports.validateSession = async (ctx, next) => {

	if(!ctx.state.session)			return ctx.body = response.error('Debe enviar el token dentro del header Authorization: Bearer [token]')
	
	await next();

}



exports.validateApikey = async (ctx, next) => {

	let { apikey } = ctx.request.body;

	if ( apikey == process.env.PAYMENT_APIKEY) {
		await next()
	} else {
		return ctx.body = response.error('custom', 'Apikey invalida');
	}

}