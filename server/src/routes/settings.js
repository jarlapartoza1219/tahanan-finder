const router = require('express').Router();
const { getPaymentSettings, updatePaymentSettings } = require('../controllers/settingsController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { paymentSettingsSchema } = require('../validators/schemas');

router.get('/payment', authenticate, getPaymentSettings);
router.put('/payment', authenticate, authorize('admin'), validate(paymentSettingsSchema), updatePaymentSettings);

module.exports = router;
