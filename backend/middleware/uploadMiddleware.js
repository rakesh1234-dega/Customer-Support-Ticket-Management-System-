const multer = require('multer');
const ApiError = require('../utils/ApiError');
const { ATTACHMENT_CONFIG } = require('../utils/constants');

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  if (!ATTACHMENT_CONFIG.ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    return cb(
      new ApiError(
        400,
        `Unsupported file type (${file.mimetype}). Allowed formats: PNG, JPG, WEBP, GIF, and PDF.`
      )
    );
  }
  return cb(null, true);
};

const multerUpload = multer({
  storage,
  limits: {
    fileSize: ATTACHMENT_CONFIG.MAX_FILE_SIZE_BYTES,
    files: ATTACHMENT_CONFIG.MAX_FILES_PER_UPLOAD,
  },
  fileFilter,
}).array('attachments', ATTACHMENT_CONFIG.MAX_FILES_PER_UPLOAD);

function handleMulterError(err, next) {
  if (!err) return next();
  if (err instanceof ApiError) return next(err);
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(new ApiError(400, 'Each attachment must be 5 MB or smaller.'));
    }
    if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      return next(
        new ApiError(
          400,
          `You can upload at most ${ATTACHMENT_CONFIG.MAX_FILES_PER_UPLOAD} attachments at once (field name: attachments).`
        )
      );
    }
    return next(new ApiError(400, err.message));
  }
  return next(err);
}

function uploadAttachments(req, res, next) {
  multerUpload(req, res, (err) => handleMulterError(err, next));
}

function uploadOptionalAttachments(req, res, next) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }
  return multerUpload(req, res, (err) => handleMulterError(err, next));
}

module.exports = {
  uploadAttachments,
  uploadOptionalAttachments,
};
