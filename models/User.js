const mongoose = require("mongoose");
const { BLOOD_GROUPS, USER_ROLES, USER_STATUSES } = require("../utils/constants");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: [true, "Password hash is required"],
      select: false,
    },
    avatar: {
      type: String,
      default: "",
      trim: true,
    },
    bloodGroup: {
      type: String,
      required: [true, "Blood group is required"],
      enum: BLOOD_GROUPS,
      index: true,
    },
    district: {
      type: String,
      required: [true, "District is required"],
      trim: true,
      index: true,
    },
    upazila: {
      type: String,
      required: [true, "Upazila is required"],
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
      maxlength: 20,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: "donor",
      index: true,
    },
    status: {
      type: String,
      enum: USER_STATUSES,
      default: "active",
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.index({ status: 1, bloodGroup: 1, district: 1, upazila: 1 });

module.exports = mongoose.model("User", userSchema);
