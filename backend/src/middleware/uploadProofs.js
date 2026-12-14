const multer = require('multer');

const allowedTypes = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5,
    fields: 10,
    parts: 15,
  },
  fileFilter: (req, file, callback) => {
    if (!allowedTypes.has(file.mimetype)) {
      const error = new Error('Proof files must be PDF, JPEG, PNG, GIF, or WEBP.');
      error.statusCode = 400;
      callback(error);
      return;
    }
    callback(null, true);
  },
}).array('attachments', 5);

const uploadProofs = (req, res, next) => {
  upload(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      const message = error.code === 'LIMIT_FILE_SIZE'
        ? 'Each proof file must be 5 MB or smaller.'
        : error.code === 'LIMIT_FILE_COUNT'
          ? 'You can attach up to 5 proof files.'
          : 'The proof upload could not be processed.';
      return res.status(status).json({ success: false, message });
    }
    return next(error);
  });
};

module.exports = uploadProofs;
