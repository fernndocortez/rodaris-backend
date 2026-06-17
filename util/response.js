exports.success = (data = {}, successMessage = 'Ok') => {
	return {
		status: true,
		msg : successMessage,
		data
	};
};

exports.error = (errorCode, errorMessage) => {
	let code = 0
	let message = ''

	switch(errorCode){
		case 'no_authorized_request':
			code  	= 599;
			message = 'No tiene permisos para ejecutar esta acción'
			break;
		case 'no_authorized':
			code  	= 600;
			message = 'No tiene permisos para solicitar este servicio'
			break;
		case 'sign_in_failed':
			code  	= 401;
			message = 'Credenciales incorrectas'
			break;
		case 'confirm':
			code  	= 700;
			message = 'Confirmacion requerida'
			break;
		case 'custom':
			code  	= 599;
			message = errorMessage
			break;
		default:
			code 	= 500;
			message = 'Error interno'
			break;
	}
	
	let obj = {
		status : false,
		error: {
			errorCode: code || 599,
			errorMessage: message || 'Ocurrió un error',
		}
	};

	if (['development', 'testing', 'staging'].indexOf(process.env.NODE_ENVIROMENT) > -1 || process.env.ENVIRONMENT === 'dev') {
		obj.error.errorMessageDetail = errorDetail || message;
	}

	return obj;
};

exports.successSocket = (data = {}, successMessage = 'Ok') => {
	return {
		success: true,
		body: {
			successMessage,
			data
		}
	};
};
