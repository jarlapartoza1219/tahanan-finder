const router = require('express').Router();
const { listLogs } = require('../controllers/logController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/', authenticate, authorize('admin'), listLogs);

module.exports = router;
