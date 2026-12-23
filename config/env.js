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

const port = Number(process.env.PORT) || 5000;
const nodeEnv = process.env.NODE_ENV || "development";
const defaultClientUrls =
  nodeEnv === "production"
    ? "http://localhost:3000"
    : "http://localhost:3000,http://127.0.0.1:3000";

const vercelHost =
  process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || "";
const vercelBaseUrl = vercelHost
  ? /^https?:\/\//i.test(vercelHost)
    ? vercelHost
    : `https://${vercelHost}`
  : "";
const serverUrl = (
  process.env.SERVER_URL ||
  vercelBaseUrl ||
  `http://localhost:${port}`
).replace(/\/+$/, "");

const env = {
  port,
  nodeEnv,
  mongodbUri: process.env.MONGODB_URI || process.env.MongoDB_URI || "",
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  clientUrls: parseOrigins(process.env.CLIENT_URL || defaultClientUrls),
  primaryClientUrl: parseOrigins(process.env.CLIENT_URL || defaultClientUrls)[0],
  serverUrl,
  imgbbApiKey: process.env.IMGBB_API_KEY || "",
  sslcommerz: {
    storeId: process.env.SSLCOMMERZ_STORE_ID || "",
    storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD || "",
    isLive: String(process.env.SSLCOMMERZ_IS_LIVE).toLowerCase() === "true",
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || "",
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  },
};

module.exports = env;
