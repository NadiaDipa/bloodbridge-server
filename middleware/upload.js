const multer = require("multer");
const { createAppError } = require("../utils/validators");

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(
        createAppError("Only JPEG, PNG, WEBP, and GIF images are allowed.", 400)
      );
    }
    cb(null, true);
  },
});

module.exports = upload;
