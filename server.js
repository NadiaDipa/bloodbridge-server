const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const morgan = require("morgan");
const { rateLimit } = require("express-rate-limit");

const env = require("./config/env");
const connectDB = require("./config/db");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const donationRequestRoutes = require("./routes/donationRequestRoutes");
const fundingRoutes = require("./routes/fundingRoutes");
const contentRoutes = require("./routes/contentRoutes");
const contactRoutes = require("./routes/contactRoutes");
const statsRoutes = require("./routes/statsRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const chatbotRoutes = require("./routes/chatbotRoutes");

const app = express();

// Trust reverse proxies in production (Render/Railway/Vercel/Nginx)
app.set("trust proxy", 1);

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

const SSLCOMMERZ_CALLBACK_PATHS = new Set([
  "/api/fundings/sslcommerz/success",
  "/api/fundings/sslcommerz/fail",
  "/api/fundings/sslcommerz/cancel",
  "/api/fundings/sslcommerz/ipn",
]);

const isSslCommerzCallbackOrigin = (origin) => {
  if (origin === undefined || origin === "null") return true;
  const normalized = origin.replace(/\/+$/, "").toLowerCase();
  return (
    normalized === "https://sslcommerz.com" ||
    normalized.endsWith(".sslcommerz.com")
  );
};

// CORS configured for allowed frontend origins
const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Allow server-to-server requests, payment callbacks, and health checks without Origin
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/+$/, "");
    if (env.clientUrls.includes(normalized)) {
      return callback(null, true);
    }
    // Allow SSLCommerz sandbox/live form POST callbacks
    if (
      normalized.endsWith(".sslcommerz.com") ||
      normalized === "https://sslcommerz.com"
    ) {
      return callback(null, true);
    }
    return callback(new Error(`CORS policy blocked origin: ${origin}`));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
});

// SSLCommerz browser callbacks can arrive as top-level form navigations with
// Origin: null (and IPN arrives server-to-server without Origin). Let only those
// exact callback routes skip CORS so no wildcard/null ACAO header is emitted;
// payment authenticity is still enforced by server-side transaction validation.
app.use((req, res, next) => {
  const normalizedPath = (req.path || "")
    .replace(/\/+$/, "")
    .toLowerCase();
  const requestOrigin = req.get("origin");

  if (
    SSLCOMMERZ_CALLBACK_PATHS.has(normalizedPath) &&
    isSslCommerzCallbackOrigin(requestOrigin)
  ) {
    return next();
  }

  return corsMiddleware(req, res, next);
});

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 400,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests from this IP. Please try again later.",
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts. Please try again in 15 minutes.",
  },
});

const chatLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many chatbot requests. Please wait a few minutes.",
  },
});

// Request logging (never log secrets or bodies)
if (env.nodeEnv !== "test") {
  app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));
}

// Body parsers (JSON and URL-encoded for SSLCommerz POST callbacks)
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));
app.use(cookieParser());

app.use("/api", apiLimiter);

// Health check
app.get("/", (_req, res) => {
  res.json({
    success: true,
    name: "BloodBridge API",
    tagline: "Connecting donors, saving lives.",
    status: "ok",
  });
});

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    status: "healthy",
    timestamp: new Date().toISOString(),
    environment: env.nodeEnv,
  });
});

// Chatbot does not require MongoDB, so mount it before DB connection middleware
app.use("/api/chatbot", chatLimiter, chatbotRoutes);

// Ensure DB connection before database-backed API routes (helps serverless & cold starts)
app.use("/api", async (_req, _res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

// API Routes
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/donation-requests", donationRequestRoutes);
app.use("/api/fundings", fundingRoutes);
app.use("/api/content", contentRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/upload", uploadRoutes);

// 404 and centralized error handling
app.use(notFound);
app.use(errorHandler);

// Start server when run directly
if (require.main === module) {
  connectDB()
    .then(() => {
      app.listen(env.port, () => {
        console.log(
          `BloodBridge API server listening on port ${env.port} (${env.nodeEnv})`
        );
      });
    })
    .catch((err) => {
      console.error("Failed to start server:", err.message);
      process.exit(1);
    });
}

module.exports = app;
