const env = require("../config/env");
const { createAppError } = require("./validators");

const getGatewayBaseUrl = () => {
  return env.sslcommerz.isLive
    ? "https://securepay.sslcommerz.com"
    : "https://sandbox.sslcommerz.com";
};

const isSSLCommerzConfigured = () => {
  return Boolean(env.sslcommerz.storeId && env.sslcommerz.storePassword);
};

const createPaymentSession = async ({
  transactionId,
  amount,
  currency = "BDT",
  donorName,
  donorEmail,
  donorPhone = "01700000000",
  district = "Dhaka",
  successUrl,
  failUrl,
  cancelUrl,
  ipnUrl,
}) => {
  if (!isSSLCommerzConfigured()) {
    throw createAppError(
      "Payment gateway is not configured. Set SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD in backend environment variables.",
      503
    );
  }

  const baseUrl = getGatewayBaseUrl();
  const payload = new URLSearchParams({
    store_id: env.sslcommerz.storeId,
    store_passwd: env.sslcommerz.storePassword,
    total_amount: String(Number(amount).toFixed(2)),
    currency,
    tran_id: transactionId,
    success_url: successUrl,
    fail_url: failUrl,
    cancel_url: cancelUrl,
    ipn_url: ipnUrl,
    shipping_method: "NO",
    product_name: "BloodBridge Platform Funding",
    product_category: "Donation",
    product_profile: "non-physical-goods",
    cus_name: donorName || "BloodBridge Supporter",
    cus_email: donorEmail || "supporter@bloodbridge.local",
    cus_add1: district || "Dhaka",
    cus_city: district || "Dhaka",
    cus_postcode: "1200",
    cus_country: "Bangladesh",
    cus_phone: donorPhone || "01700000000",
  });

  const response = await fetch(`${baseUrl}/gwprocess/v4/api.php`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: payload.toString(),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok || !data || data.status !== "SUCCESS" || !data.GatewayPageURL) {
    throw createAppError(
      data?.failedreason || "Unable to initiate SSLCommerz payment session.",
      502
    );
  }

  return {
    gatewayUrl: data.GatewayPageURL,
    sessionKey: data.sessionkey || "",
  };
};

const validatePaymentTransaction = async (valId) => {
  if (!isSSLCommerzConfigured()) {
    throw createAppError("Payment gateway credentials are missing.", 503);
  }
  if (!valId) {
    throw createAppError("Missing payment validation ID.", 400);
  }

  const baseUrl = getGatewayBaseUrl();
  const query = new URLSearchParams({
    val_id: valId,
    store_id: env.sslcommerz.storeId,
    store_passwd: env.sslcommerz.storePassword,
    format: "json",
  });

  const response = await fetch(
    `${baseUrl}/validator/api/validationserverAPI.php?${query.toString()}`,
    { method: "GET" }
  );

  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw createAppError("Could not verify transaction with SSLCommerz.", 502);
  }

  return data;
};

module.exports = {
  isSSLCommerzConfigured,
  createPaymentSession,
  validatePaymentTransaction,
};
