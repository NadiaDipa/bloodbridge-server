const { uploadImageToImgBB } = require("../utils/imgbb");
const { createAppError } = require("../utils/validators");

const uploadImage = async (req, res, next) => {
  try {
    if (!req.file || !req.file.buffer) {
      return next(createAppError("Please attach an image file to upload.", 400));
    }

    const cleanName = (req.file.originalname || "avatar")
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 40);

    const result = await uploadImageToImgBB(req.file.buffer, cleanName || "avatar");

    res.status(201).json({
      success: true,
      url: result.url,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  uploadImage,
};
