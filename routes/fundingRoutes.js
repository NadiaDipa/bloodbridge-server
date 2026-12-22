const express = require("express");
const {
  getFundings,
  initiateFunding,
  handleSuccess,
  handleFail,
  handleCancel,
  handleIpn,
  getFundingStatus,
} = require("../controllers/fundingController");
const { protect, requireActive } = require("../middleware/auth");

const router = express.Router();

// Public / authenticated funding history (verified only)
router.get("/", getFundings);
router.get("/status/:transactionId", protect, getFundingStatus);

// Authenticated active users can initiate SSLCommerz sandbox funding
router.post("/initiate", protect, requireActive, initiateFunding);

// SSLCommerz callbacks (POST/GET)
router.post("/sslcommerz/success", handleSuccess);
router.get("/sslcommerz/success", handleSuccess);
router.post("/sslcommerz/fail", handleFail);
router.get("/sslcommerz/fail", handleFail);
router.post("/sslcommerz/cancel", handleCancel);
router.get("/sslcommerz/cancel", handleCancel);
router.post("/sslcommerz/ipn", handleIpn);

module.exports = router;
