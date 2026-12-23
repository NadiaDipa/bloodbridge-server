const crypto = require("crypto");
const env = require("../config/env");
const Funding = require("../models/Funding");
const {
  isSSLCommerzConfigured,
  createPaymentSession,
  validatePaymentTransaction,
} = require("../utils/sslcommerz");
const { sanitizeString, createAppError } = require("../utils/validators");

const buildRedirectUrl = (status, tranId = "", reason = "") => {
  const url = new URL("/funding", env.primaryClientUrl);
  url.searchParams.set("payment", status);
  if (tranId) url.searchParams.set("tran_id", tranId);
  if (reason) url.searchParams.set("reason", reason);
  return url.toString();
};

const verifyAndFinalizePayment = async (payload) => {
  const tranId = sanitizeString(payload.tran_id, 120);
  const valId = sanitizeString(payload.val_id, 160);

  if (!tranId || !valId) {
    return { ok: false, reason: "missing_params", tranId };
  }

  const funding = await Funding.findOne({ transactionId: tranId });
  if (!funding) {
    return { ok: false, reason: "transaction_not_found", tranId };
  }

  // Idempotent guard: already verified
  if (funding.status === "verified") {
    return { ok: true, alreadyVerified: true, tranId };
  }

  // Prevent reusing the same val_id for another transaction
  const duplicateValId = await Funding.findOne({
    valId,
    _id: { $ne: funding._id },
  });
  if (duplicateValId) {
    return { ok: false, reason: "duplicate_validation_id", tranId };
  }

  const validation = await validatePaymentTransaction(valId);
  const validStatus =
    validation.status === "VALID" || validation.status === "VALIDATED";
  const amountMatches =
    Math.abs(Number(validation.amount) - Number(funding.amount)) < 0.01;
  const tranMatches = validation.tran_id === funding.transactionId;

  if (!validStatus || !amountMatches || !tranMatches) {
    funding.status = "failed";
    funding.gatewayResponse = validation;
    await funding.save();
    return { ok: false, reason: "verification_failed", tranId };
  }

  const finalized = await Funding.findOneAndUpdate(
    { _id: funding._id, status: { $ne: "verified" } },
    {
      $set: {
        status: "verified",
        valId,
        bankTranId: sanitizeString(validation.bank_tran_id, 120),
        cardType: sanitizeString(validation.card_type, 80),
        paidAt: new Date(),
        gatewayResponse: validation,
      },
    },
    { new: true }
  );

  return { ok: Boolean(finalized), tranId };
};

const getFundings = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = { status: "verified" };
    const [fundings, total, totalAgg] = await Promise.all([
      Funding.find(filter)
        .select("donorName amount currency transactionId cardType note paidAt createdAt")
        .sort({ paidAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Funding.countDocuments(filter),
      Funding.aggregate([
        { $match: filter },
        { $group: { _id: null, totalAmount: { $sum: "$amount" } } },
      ]),
    ]);

    const totalAmount = totalAgg[0]?.totalAmount || 0;

    res.json({
      success: true,
      fundings,
      totalAmount,
      gatewayConfigured: isSSLCommerzConfigured(),
      sandboxMode: !env.sslcommerz.isLive,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
};

const initiateFunding = async (req, res, next) => {
  try {
    const rawAmount = Number(req.body.amount);
    const note = sanitizeString(req.body.note, 300);

    if (!Number.isFinite(rawAmount) || rawAmount < 10 || rawAmount > 500000) {
      return next(
        createAppError("Funding amount must be between 10 and 500,000 BDT.", 400)
      );
    }

    const amount = Math.round(rawAmount * 100) / 100;
    const transactionId = `BB-${Date.now()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    const funding = await Funding.create({
      user: req.user._id,
      donorName: req.user.name,
      donorEmail: req.user.email,
      amount,
      currency: "BDT",
      transactionId,
      status: "initiated",
      note,
    });

    const callbackBase = `${env.serverUrl}/api/fundings/sslcommerz`;
    let session;
    try {
      session = await createPaymentSession({
        transactionId,
        amount,
        currency: "BDT",
        donorName: req.user.name,
        donorEmail: req.user.email,
        donorPhone: req.user.phone || "01700000000",
        district: req.user.district || "Dhaka",
        successUrl: `${callbackBase}/success`,
        failUrl: `${callbackBase}/fail`,
        cancelUrl: `${callbackBase}/cancel`,
        ipnUrl: `${callbackBase}/ipn`,
      });
    } catch (err) {
      funding.status = "failed";
      await funding.save().catch(() => {});
      return next(err);
    }

    res.status(201).json({
      success: true,
      message: "Payment session created.",
      transactionId,
      gatewayUrl: session.gatewayUrl,
    });
  } catch (err) {
    next(err);
  }
};

const handleSuccess = async (req, res) => {
  try {
    const payload = { ...req.query, ...req.body };
    const result = await verifyAndFinalizePayment(payload);
    if (!result.ok) {
      return res.redirect(
        303,
        buildRedirectUrl("failed", result.tranId, result.reason)
      );
    }
    return res.redirect(303, buildRedirectUrl("success", result.tranId));
  } catch (err) {
    console.error("Payment success callback error:", err.message);
    return res.redirect(303, buildRedirectUrl("failed", "", "server_error"));
  }
};

const handleFail = async (req, res) => {
  try {
    const payload = { ...req.query, ...req.body };
    const tranId = sanitizeString(payload.tran_id, 120);
    if (tranId) {
      await Funding.findOneAndUpdate(
        { transactionId: tranId, status: "initiated" },
        { $set: { status: "failed" } }
      );
    }
    return res.redirect(303, buildRedirectUrl("failed", tranId));
  } catch {
    return res.redirect(303, buildRedirectUrl("failed"));
  }
};

const handleCancel = async (req, res) => {
  try {
    const payload = { ...req.query, ...req.body };
    const tranId = sanitizeString(payload.tran_id, 120);
    if (tranId) {
      await Funding.findOneAndUpdate(
        { transactionId: tranId, status: "initiated" },
        { $set: { status: "canceled" } }
      );
    }
    return res.redirect(303, buildRedirectUrl("canceled", tranId));
  } catch {
    return res.redirect(303, buildRedirectUrl("canceled"));
  }
};

const handleIpn = async (req, res) => {
  try {
    const payload = { ...req.query, ...req.body };
    const result = await verifyAndFinalizePayment(payload);
    return res.status(result.ok ? 200 : 400).json({
      success: result.ok,
      transactionId: result.tranId || "",
    });
  } catch (err) {
    console.error("IPN verification error:", err.message);
    return res.status(500).json({ success: false });
  }
};

const getFundingStatus = async (req, res, next) => {
  try {
    const tranId = sanitizeString(req.params.transactionId, 120);
    const funding = await Funding.findOne({ transactionId: tranId }).select(
      "user transactionId amount currency status paidAt donorName"
    );
    if (!funding) {
      return next(createAppError("Transaction not found.", 404));
    }

    const isOwner =
      funding.user &&
      funding.user.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== "admin") {
      return next(createAppError("Transaction not found.", 404));
    }

    const fundingData =
      typeof funding.toObject === "function" ? funding.toObject() : { ...funding };
    delete fundingData.user;

    res.json({
      success: true,
      funding: fundingData,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getFundings,
  initiateFunding,
  handleSuccess,
  handleFail,
  handleCancel,
  handleIpn,
  getFundingStatus,
  verifyAndFinalizePayment,
};
