const Router 					          = require('koa-router');
const router 					          = new Router({ prefix: '/v1/api' });
const multer       				      = require('koa-multer');

const signin 					          = require('./web/signin')
const shipments                 = require('./web/shipments')
const tracking                 = require('./web/tracking')
const statuses                  = require('./web/statuses')
const dashboard                 = require('./web/dashboard')
const users                     = require('./web/users')
const middleware 				        = require('./middleware')

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, '/tmp'); // carpeta temporal
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ storage });

router.use(middleware.log);
router.use(middleware.handleError);


// AUTHENTICATION
router.post('/authentication/signin', signin.signin)

router.get('/shipments/:tracking_code', tracking.getTracking)
router.get('/consulta-guia/:tracking_code', shipments.getTracking)

router.use(middleware.loadSession)

// DASHBOARD
router.get('/dashboard', dashboard.getStats)

// USERS
router.get('/users', users.getAll)
router.post('/users', users.upsert)
router.get('/users/:id', users.getById)
router.post('/users/status', users.updateStatus)

// SHIPMENTS
router.post('/shipments/register', shipments.register)
router.post('/shipments/status', shipments.changeStatus)
router.get('/shipments', shipments.getAll)
router.get('/shipments-current', shipments.getCurrents)
router.get('/shipments-stats', shipments.getStats)

//STATUSES
router.get('/statuses', statuses.getStatuses)



module.exports = router;
