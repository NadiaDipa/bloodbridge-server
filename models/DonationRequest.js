const mongoose = require("mongoose");
const { BLOOD_GROUPS, REQUEST_STATUSES } = require("../utils/constants");

const donationRequestSchema = new mongoose.Schema(
  {
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    requesterName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    requesterEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    recipientName: {
      type: String,
      required: [true, "Recipient name is required"],
      trim: true,
      maxlength: 120,
    },
    recipientDistrict: {
      type: String,
      required: [true, "Recipient district is required"],
      trim: true,
      index: true,
    },
    recipientUpazila: {
      type: String,
      required: [true, "Recipient upazila is required"],
      trim: true,
      index: true,
    },
    hospitalName: {
      type: String,
      required: [true, "Hospital name is required"],
      trim: true,
      maxlength: 180,
    },
    fullAddress: {
      type: String,
      required: [true, "Full address is required"],
      trim: true,
      maxlength: 300,
    },
    bloodGroup: {
      type: String,
      required: [true, "Blood group is required"],
      enum: BLOOD_GROUPS,
      index: true,
    },
    donationDate: {
      type: String,
      required: [true, "Donation date is required"],
      trim: true,
    },
    donationTime: {
      type: String,
      required: [true, "Donation time is required"],
      trim: true,
    },
    requestMessage: {
      type: String,
      required: [true, "Request message is required"],
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: "pending",
      index: true,
    },
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    donorName: {
      type: String,
      default: "",
      trim: true,
    },
    donorEmail: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
    donatedAt: {
      type: Date,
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

donationRequestSchema.index({ status: 1, createdAt: -1 });
donationRequestSchema.index({ requester: 1, createdAt: -1 });

module.exports = mongoose.model("DonationRequest", donationRequestSchema);
