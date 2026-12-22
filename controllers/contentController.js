const Content = require("../models/Content");
const { CONTENT_CATEGORIES, CONTENT_STATUSES } = require("../utils/constants");
const {
  sanitizeString,
  isValidObjectId,
  isValidUrl,
  createAppError,
} = require("../utils/validators");

const getPublishedContent = async (req, res, next) => {
  try {
    const category = sanitizeString(req.query.category, 30).toLowerCase();
    const limit = Math.min(30, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));

    const filter = { status: "published" };
    if (category && category !== "all" && CONTENT_CATEGORIES.includes(category)) {
      filter.category = category;
    }

    const items = await Content.find(filter)
      .select("title summary body category imageUrl createdAt updatedAt")
      .sort({ createdAt: -1 })
      .limit(limit);

    res.json({
      success: true,
      items,
    });
  } catch (err) {
    next(err);
  }
};

const getAllContentAdmin = async (req, res, next) => {
  try {
    const status = sanitizeString(req.query.status, 20).toLowerCase();
    const category = sanitizeString(req.query.category, 30).toLowerCase();

    const filter = {};
    if (status && status !== "all" && CONTENT_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (category && category !== "all" && CONTENT_CATEGORIES.includes(category)) {
      filter.category = category;
    }

    const items = await Content.find(filter)
      .populate("createdBy", "name email")
      .populate("updatedBy", "name email")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      items,
    });
  } catch (err) {
    next(err);
  }
};

const validateContentPayload = (body) => {
  const title = sanitizeString(body.title, 160);
  const summary = sanitizeString(body.summary, 300);
  const bodyText = sanitizeString(body.body, 4000);
  const category = sanitizeString(body.category || "announcement", 30).toLowerCase();
  const status = sanitizeString(body.status || "published", 20).toLowerCase();
  const imageUrl = sanitizeString(body.imageUrl, 500);

  if (!title || title.length < 3) {
    return { error: "Title must be at least 3 characters long." };
  }
  if (!bodyText || bodyText.length < 10) {
    return { error: "Content body must be at least 10 characters long." };
  }
  if (!CONTENT_CATEGORIES.includes(category)) {
    return {
      error: `Category must be one of: ${CONTENT_CATEGORIES.join(", ")}.`,
    };
  }
  if (!CONTENT_STATUSES.includes(status)) {
    return { error: "Status must be 'draft' or 'published'." };
  }
  if (!isValidUrl(imageUrl)) {
    return { error: "Image URL must be a valid HTTP/HTTPS link." };
  }

  return {
    data: {
      title,
      summary,
      body: bodyText,
      category,
      status,
      imageUrl,
    },
  };
};

const createContent = async (req, res, next) => {
  try {
    const validated = validateContentPayload(req.body);
    if (validated.error) {
      return next(createAppError(validated.error, 400));
    }

    const item = await Content.create({
      ...validated.data,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: "Content published successfully.",
      item,
    });
  } catch (err) {
    next(err);
  }
};

const updateContent = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(createAppError("Invalid content ID.", 400));
    }

    const validated = validateContentPayload(req.body);
    if (validated.error) {
      return next(createAppError(validated.error, 400));
    }

    const item = await Content.findByIdAndUpdate(
      id,
      {
        $set: {
          ...validated.data,
          updatedBy: req.user._id,
        },
      },
      { new: true, runValidators: true }
    );

    if (!item) {
      return next(createAppError("Content item not found.", 404));
    }

    res.json({
      success: true,
      message: "Content updated successfully.",
      item,
    });
  } catch (err) {
    next(err);
  }
};

const deleteContent = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(createAppError("Invalid content ID.", 400));
    }

    const item = await Content.findByIdAndDelete(id);
    if (!item) {
      return next(createAppError("Content item not found.", 404));
    }

    res.json({
      success: true,
      message: "Content deleted successfully.",
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getPublishedContent,
  getAllContentAdmin,
  createContent,
  updateContent,
  deleteContent,
};
