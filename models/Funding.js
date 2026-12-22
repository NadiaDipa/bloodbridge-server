const mongoose = require("mongoose");

const fundingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    donorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    donorEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [10, "Minimum funding amount is 10 BDT"],
      max: [500000, "Maximum funding amount is 500,000 BDT"],
    },
    currency: {
      type: String,
      default: "BDT",
      trim: true,
    },
    transactionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    valId: {
      type: String,
      default: null,
      trim: true,
    },
    bankTranId: {
      type: String,
      default: "",
      trim: true,
    },
    cardType: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["initiated", "verified", "failed", "canceled"],
      default: "initiated",
      index: true,
    },
    note: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    gatewayResponse: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.gatewayResponse;
        delete ret.__v;
        return ret;
      },
    },
  }
);

fundingSchema.index(
  { valId: 1 },
  { unique: true, sparse: true, partialFilterExpression: { valId: { $type: "string" } } }
);
fundingSchema.index({ status: 1, paidAt: -1 });

module.exports = mongoose.model("Funding", fundingSchema);
