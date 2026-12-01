const router = require('express').Router();
const { summary, charts } = require('../controllers/dashboardController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/summary', authenticate, authorize('admin'), summary);
router.get('/charts', authenticate, authorize('admin'), charts);

module.exports = router;
