const router = require('express').Router();
const { runReport } = require('../controllers/reportController');
const { authenticate, authorize } = require('../middleware/auth');

// /api/reports/rooms | applications | tenants | payments
router.get('/:type', authenticate, authorize('admin'), runReport);

module.exports = router;
