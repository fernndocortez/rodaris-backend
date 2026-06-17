require('dotenv').config();
const pool_ = require('../util/pool_');
const { v5: uuidv5 } = require('uuid');
const shortid36 = require('shortid-36');
const hash = require('object-hash');
const moment 			= require('moment')
const crypto = require("crypto");
const { ConsoleMessage } = require('puppeteer-core');
const numeroALetras = require("numero-a-letras").NumerosALetras;

let numberToLetters = (amount) => {

	amount = Number(amount);

	const integerPart = Math.floor(amount);

	const decimalPart = Math.round(
		(amount - integerPart) * 100
	);

	const decimalFormatted = decimalPart
		.toString()
		.padStart(2, '0');

	let text = numeroALetras(integerPart);

	// solo tomar antes de "PESOS"
	text = text.split('Pesos')[0];
	console.log('text', text)

	text = text
		.trim()
		.toUpperCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");

	return `SON ${text} CON ${decimalFormatted}/100 SOLES`;
};



let getNextInvoiceNumber = async (documentType) => {

	let serie = '';

	switch (documentType) {

		case '01':
			serie = 'F001';
			break;

		case '03':
			serie = 'B001';
			break;

		default:
			throw new Error('Tipo de documento inválido');
	}

	return await pool_.lunchy.manual.transaction(async (t) => {

		const rows = await pool_.lunchy.manual.get(`
			SELECT current_number
			FROM invoice_series
			WHERE serie = ?
			FOR UPDATE
		`, [serie], t);

		if (!rows.length) {
			throw new Error(`No existe la serie ${serie}`);
		}

		const current = rows[0].current_number;

		const next = current + 1;

		await pool_.lunchy.manual.update(`
			UPDATE invoice_series
			SET current_number = ?
			WHERE serie = ?
		`, [next, serie], t);

		return {
			serie,
			correlativo: next,
			fullNumber: `${serie}-${next}`
		};
	});
}

let generateLetterHash = () => {
  // Usar timestamp + nanosegundos como fuente única
  const fuente = `${Date.now()}-${process.hrtime.bigint()}`;

  // Generar hash SHA-256
  const hash = crypto.createHash("sha256").update(fuente).digest("base64");

  // Filtrar solo letras y pasar a mayúsculas
  const soloLetras = hash.replace(/[^A-Za-z]/g, "").toUpperCase();

  // Tomar las primeras 9 letras
  return soloLetras.substring(0, 9);
}

let withComma = async (value, min_fixed) => {
	var b = false
	var calculateFixed = 0
	value = value || 0
	value = value + ''

	if (value.indexOf('.') === -1) {
		b = true
	} else {
		if(min_fixed){
			calculateFixed = min_fixed
		}else{
			calculateFixed = value.split('.')[1].length
		}
	}

	value = value.toString()
	value = parseFloat(value).toFixed(calculateFixed);

	var fNumber = 0

	if (value.split('.')[0] !== '0') {
		fNumber = value.split('.')[0].toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
	}

	if (b === true) {
		return fNumber
	} else {
		return fNumber + '.' + value.split('.')[1]
	}
}

let truncateNumber = (num, places) => {
	let _num = Math.trunc(num * Math.pow(10, places)) / Math.pow(10, places);
	return _num.toFixed(places)
}

let generateUUID = async (id) => {

	let uuid = uuidv5(`${new Date()}${id}`, process.env.UUID_KEY);
	return uuid;

}

let isValidEmail = (email) => {
	const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
	return regexEmail.test(email);
}

let formatData = async (data) => {
	for (let aux of data) {
		for (let key in aux) {
			if (['created_at', 'updated_at', 'deleted_at'].includes(key)) {
				aux[key] = aux[key] ? moment(aux[key]).format('DD-MM-YYYY HH:mm') : '';
			} else if (['status_id'].includes(key)) {
				aux['status'] = aux[key] == 1 ? 'Activo' : '';
			} else if (aux[key] === null) {
				aux[key] = "";
			}
		}
	}
	return data;
};

let formatDataWorker = async (data) => {
	for (let aux of data) {
		for (let key in aux) {
			if (['created_at', 'updated_at', 'deleted_at'].includes(key)) {
				aux[key] = aux[key] ? moment(aux[key]).format('DD-MM-YYYY HH:mm') : '';
			} else if (['status_id'].includes(key)) {
				aux['status'] = aux[key] == 1 ? 'Activo' : aux[key] == 2 ? 'Baja' : aux[key] == 3 ? 'Suspensión perfecta' : aux[key] == 4 ? 'Sin Vinculo Lab.' : aux[key] == 5 ? 'Subsidiado' : aux[key] == 6 ? 'Ingresante' : 'Baja Temporal'
			} else if (aux[key] === null) {
				aux[key] = "";
			}
		}
	}
	return data;
};

let getByData = async (table, equalConditions = {}, notEqualConditions = {}) => {
    if (!table) throw new Error("El nombre de la tabla es obligatorio.");
    if (!equalConditions && !notEqualConditions) throw new Error("Debes proporcionar al menos una condición.");

    let whereClauses = [];
    let values = [];

    // Procesar condiciones de igualdad (columna = valor)
    for (let key in equalConditions) {
        whereClauses.push(`${key} = ?`);
        values.push(equalConditions[key]);
    }

    // Procesar condiciones de diferencia (columna != valor)
    for (let key in notEqualConditions) {
        whereClauses.push(`${key} != ?`);
        values.push(notEqualConditions[key]);
    }

    // Si no hay condiciones, evitar hacer una consulta sin WHERE
    if (whereClauses.length === 0) {
        throw new Error("Debes proporcionar al menos una condición para la consulta.");
    }

    const query = `SELECT * FROM ${table} WHERE ${whereClauses.join(" AND ")};`;
    return await pool_.cyz.manual.get(query, values);
};

let buildUUID = async (data) => {
	let accountUUID = shortid36.generate(hash({iad : new Date(), data}))
	let uuid = await generateUUID(accountUUID)
	return uuid
}

exports.generateUUID = generateUUID
exports.withComma = withComma
exports.truncateNumber = truncateNumber
exports.isValidEmail = isValidEmail
exports.formatData = formatData
exports.formatDataWorker = formatDataWorker
exports.getByData = getByData
exports.buildUUID = buildUUID
exports.generateLetterHash = generateLetterHash
exports.getNextInvoiceNumber = getNextInvoiceNumber
exports.numberToLetters = numberToLetters