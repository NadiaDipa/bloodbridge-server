const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const parseOrigins = (raw) => {
  if (!raw) return ["http://localhost:3000"];
  return raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
};

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  mongodbUri: process.env.MONGODB_URI || process.env.MongoDB_URI || "",
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  clientUrls: parseOrigins(process.env.CLIENT_URL || "http://localhost:3000"),
  primaryClientUrl: parseOrigins(process.env.CLIENT_URL || "http://localhost:3000")[0],
  serverUrl: (process.env.SERVER_URL || `http://localhost:${Number(process.env.PORT) || 5000}`).replace(/\/+$/, ""),
  imgbbApiKey: process.env.IMGBB_API_KEY || "",
  sslcommerz: {
    storeId: process.env.SSLCOMMERZ_STORE_ID || "",
    storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD || "",
    isLive: String(process.env.SSLCOMMERZ_IS_LIVE).toLowerCase() === "true",
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || "",
    model: process.env.GEMINI_MODEL || "gemini-2.0-flash",
  },
};

module.exports = env;
