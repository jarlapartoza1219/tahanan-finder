const router = require('express').Router();
const c = require('../controllers/tenantController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { tenantUpdateSchema, moveOutSchema } = require('../validators/schemas');

router.use(authenticate, authorize('admin'));

router.get('/', c.listTenants);
router.get('/:id', c.getTenant);
router.put('/:id', validate(tenantUpdateSchema), c.updateTenant);
router.patch('/:id/move-out', validate(moveOutSchema), c.moveOut);
router.delete('/:id', c.deleteTenant);

module.exports = router;
