const User = require("../models/User");
const { COOKIE_NAME, verifyToken, clearAuthCookie } = require("../utils/jwt");
const {
  ACCOUNT_BLOCKED_CODE,
  ACCOUNT_BLOCKED_MESSAGE,
} = require("../utils/constants");
const { createAppError } = require("../utils/validators");

const extractToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  if (req.cookies && req.cookies[COOKIE_NAME]) {
    return req.cookies[COOKIE_NAME];
  }
  return null;
};

const protect = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(createAppError("Authentication required. Please log in.", 401));
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      return next(createAppError("Invalid or expired session. Please log in again.", 401));
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      return next(createAppError("Account no longer exists.", 401));
    }

    if (user.status === "blocked") {
      clearAuthCookie(res);
      return next(
        createAppError(
          ACCOUNT_BLOCKED_MESSAGE,
          403,
          undefined,
          ACCOUNT_BLOCKED_CODE
        )
      );
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

const requireActive = (req, _res, next) => {
  if (!req.user) {
    return next(createAppError("Authentication required.", 401));
  }
  if (req.user.status === "blocked") {
    return next(
      createAppError(
        ACCOUNT_BLOCKED_MESSAGE,
        403,
        undefined,
        ACCOUNT_BLOCKED_CODE
      )
    );
  }
  next();
};

const authorize = (...allowedRoles) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(createAppError("Authentication required.", 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        createAppError("You do not have permission to perform this action.", 403)
      );
    }
    next();
  };
};

module.exports = {
  protect,
  requireActive,
  authorize,
  extractToken,
};
