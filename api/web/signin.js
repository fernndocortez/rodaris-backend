require('dotenv').config();
const pool_ 			= require('../../util/pool_');
const response_ 		= require('../../util/response');
const generalFx 		= require('../../util/general');
const moment 			= require('moment')
const { v5: uuidv5 } 	= require('uuid');
const shortid36 		= require('shortid-36');
const hash 				= require('object-hash');
const _ 				= require('lodash')
const validator 		= require('validator');
const bcrypt 			= require('bcrypt');
const jwt      			= require('jwt-simple');


exports.signin = async ctx => {

	let { dni, password } = ctx.request.body

	let userData = await pool_.rodaris.manual.get(`select * from users
		where dni = ? and is_active = 1;`, [dni])

	if (!userData.length) {
		ctx.status = response_.error('custom').error.errorCode;
		return ctx.body = response_.error('custom', 'DNI o contraseña incorrecta');
	}

	let mainUserData = userData[0];


	if(+mainUserData.status_id == 0) {
		ctx.status = response_.error('custom').error.errorCode;
		return ctx.body = response_.error('custom', 'Usuario se encuentra deshabilitado');
	}

	// PASSWORD VALIDATION
	let passwordIsMatch = await bcrypt.compare(password, mainUserData.password);

	if (!passwordIsMatch) {
		ctx.status = response_.error('custom').error.errorCode;
		return ctx.body = response_.error('custom', 'Correo electrónico o contraseña incorrecta');
	}

	// JWT GENERATION TOKEN

	let jwt_content 	= {
		uuid 		: mainUserData.id,
		fullname 	: _.startCase(_.toLower(mainUserData.full_name)),
		dni 		: mainUserData.dni,
		iat 		: +new Date()
	}
	
	let token   	= jwt.encode(jwt_content, process.env.JWT_KEY);
	
	return ctx.body = response_.success({
		token, 
		uuid : jwt_content.uuid,
		dni : jwt_content.dni,
		fullname : _.startCase(_.toLower(jwt_content.fullname))		
	}, 'Ok')

}
