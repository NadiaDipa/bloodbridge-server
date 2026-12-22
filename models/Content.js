const mongoose = require("mongoose");
const { CONTENT_CATEGORIES, CONTENT_STATUSES } = require("../utils/constants");

const contentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: 160,
    },
    summary: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
    },
    body: {
      type: String,
      required: [true, "Content body is required"],
      trim: true,
      maxlength: 4000,
    },
    category: {
      type: String,
      enum: CONTENT_CATEGORIES,
      default: "announcement",
      index: true,
    },
    status: {
      type: String,
      enum: CONTENT_STATUSES,
      default: "published",
      index: true,
    },
    imageUrl: {
      type: String,
      default: "",
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

contentSchema.index({ status: 1, category: 1, createdAt: -1 });

module.exports = mongoose.model("Content", contentSchema);
