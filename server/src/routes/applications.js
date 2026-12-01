const router = require('express').Router();
const c = require('../controllers/applicationController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { applicationSchema, statusSchema } = require('../validators/schemas');

router.use(authenticate); // every route needs a login

router.post('/', authorize('user'), validate(applicationSchema), c.createApplication);
router.get('/mine', authorize('user'), c.listMine); // before '/:id'
router.get('/', authorize('admin'), c.listAll);
router.get('/:id', c.getApplication); // owner or admin, checked in the controller
router.patch('/:id/status', authorize('admin'), validate(statusSchema), c.updateStatus);
router.delete('/:id', authorize('admin'), c.deleteApplication);

module.exports = router;
