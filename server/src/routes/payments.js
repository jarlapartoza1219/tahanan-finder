const router = require('express').Router();
const c = require('../controllers/paymentController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  paymentCreateSchema, paymentUpdateSchema, paySchema, generateSchema,
} = require('../validators/schemas');

router.use(authenticate);

router.get('/mine', authorize('user'), c.listMine); // before '/:id'

router.get('/', authorize('admin'), c.listPayments);
router.post('/', authorize('admin'), validate(paymentCreateSchema), c.createPayment);
router.post('/generate', authorize('admin'), validate(generateSchema), c.generateMonthly);
router.put('/:id', authorize('admin'), validate(paymentUpdateSchema), c.updatePayment);
router.patch('/:id/pay', authorize('admin'), validate(paySchema), c.markPaid);
router.delete('/:id', authorize('admin'), c.deletePayment);

module.exports = router;
