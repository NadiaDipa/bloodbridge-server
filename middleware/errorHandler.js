const env = require("../config/env");

const notFound = (req, res, _next) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";

  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || {})[0] || "field";
    message =
      field === "email"
        ? "An account with this email already exists."
        : `Duplicate value for ${field}.`;
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((item) => item.message)
      .join(". ");
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid identifier provided.";
  } else if (err.name === "MulterError") {
    statusCode = 400;
    message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Image must be 5 MB or smaller."
        : err.message;
  }

  if (statusCode >= 500) {
    console.error("Server error:", err.message);
  }

  const payload = {
    success: false,
    message,
  };

  if (typeof err.code === "string" && err.statusCode) {
    payload.code = err.code;
  }

  if (err.details) {
    payload.details = err.details;
  }

  if (env.nodeEnv === "development" && statusCode >= 500) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
};

module.exports = {
  notFound,
  errorHandler,
};
