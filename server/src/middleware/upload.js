const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/AppError');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true }); // a fresh copy of the project works without creating this folder by hand
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    // Random name + extension from the mime type. The client's file name is never used.
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + EXT[file.mimetype]),
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 5 }, // 2 MB each, 5 per request
  fileFilter: (req, file, cb) =>
    EXT[file.mimetype]
      ? cb(null, true)
      : cb(new AppError('Only JPG, PNG or WEBP images are allowed.', 400)),
});

// A client can lie about the mime type, so also check the real file signature
async function looksLikeImage(file) {
  const handle = await fs.promises.open(file.path, 'r');
  try {
    const buf = Buffer.alloc(12);
    await handle.read(buf, 0, 12, 0);
    if (file.mimetype === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    if (file.mimetype === 'image/png') return buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    if (file.mimetype === 'image/webp') return buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
    return false;
  } finally {
    await handle.close();
  }
}

const removeFiles = (files = []) =>
  Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => {})));

// Use as: router.post('/:id/images', ..., uploadImages, controller)
function uploadImages(req, res, next) {
  upload.array('images', 5)(req, res, async (err) => {
    if (err instanceof multer.MulterError) {
      const message =
        err.code === 'LIMIT_FILE_SIZE' ? 'Each image must be 2 MB or smaller.'
        : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE' ? 'You can upload up to 5 images at a time.'
        : 'Upload failed.';
      return next(new AppError(message, 400));
    }
    if (err) return next(err);

    const files = req.files || [];
    if (!files.length) return next(new AppError('No images uploaded.', 400));

    for (const file of files) {
      if (!(await looksLikeImage(file))) {
        await removeFiles(files);
        return next(new AppError('One of the files is not a valid image.', 400));
      }
    }
    next();
  });
}

module.exports = { uploadImages, removeFiles, UPLOAD_DIR };