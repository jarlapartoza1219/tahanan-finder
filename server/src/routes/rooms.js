const router = require('express').Router();
const c = require('../controllers/roomController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { uploadImages } = require('../middleware/upload');
const { roomSchema } = require('../validators/schemas');

const admin = [authenticate, authorize('admin')];

// Public
router.get('/', c.listRooms);
router.get('/locations', c.listLocations); // must come before '/:id'
router.get('/types', c.listRoomTypes); // must come before '/:id'
router.get('/:id', c.getRoom);

// Admin
router.post('/', admin, validate(roomSchema), c.createRoom);
router.put('/:id', admin, validate(roomSchema), c.updateRoom);
router.delete('/:id', admin, c.deleteRoom);
router.post('/:id/images', admin, uploadImages, c.addImages);
router.delete('/:id/images/:imageId', admin, c.deleteImage);
router.patch('/:id/images/:imageId/primary', admin, c.setPrimaryImage);

module.exports = router;
