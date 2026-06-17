require('dotenv').config();

const Koa         = require('koa');
const cors        = require('koa2-cors');
const etag        = require('koa-etag');
const bodyParser  = require('koa-bodyparser');
const conditional = require('koa-conditional-get');
const serve       = require('koa-static');

const api      		= require('./api');
// const apiApp      	= require('./apiApp');

const app         = new Koa();

app.use(cors());
app.use(conditional());
app.use(etag());
app.use(bodyParser());
app.use(serve('./doc'));

// Rutas
app.use(api.routes());
// app.use(apiApp.routes());
app.use(serve('public'));

app.proxy = true;

app.listen(process.env.PORT_API);

app.on('error', err => {
	console.error(err);
});

console.log(`Servidor escuchando en puerto ${process.env.PORT_API}`);