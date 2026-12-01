const router = require('express').Router();
const c = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { userCreateSchema, userUpdateSchema } = require('../validators/schemas');

router.use(authenticate, authorize('admin'));

router.get('/', c.listUsers);
router.post('/', validate(userCreateSchema), c.createUser);
router.get('/:id', c.getUser);
router.put('/:id', validate(userUpdateSchema), c.updateUser);
router.delete('/:id', c.deleteUser);

module.exports = router;
