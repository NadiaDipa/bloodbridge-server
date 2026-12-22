const jwt = require("jsonwebtoken");
const env = require("../config/env");

const COOKIE_NAME = "bloodbridge_token";

const getJwtSecret = () => {
  if (!env.jwtSecret) {
    throw new Error("JWT_SECRET is not configured in environment variables.");
  }
  return env.jwtSecret;
};

const signToken = (user) => {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    {
      expiresIn: env.jwtExpiresIn,
      issuer: "bloodbridge",
    }
  );
};

const verifyToken = (token) => {
  return jwt.verify(token, getJwtSecret(), {
    issuer: "bloodbridge",
  });
};

const setAuthCookie = (res, token) => {
  const isProd = env.nodeEnv === "production";
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
};

const clearAuthCookie = (res) => {
  const isProd = env.nodeEnv === "production";
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
  });
};

module.exports = {
  COOKIE_NAME,
  signToken,
  verifyToken,
  setAuthCookie,
  clearAuthCookie,
};
