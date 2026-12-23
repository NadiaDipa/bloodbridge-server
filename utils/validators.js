const mongoose = require("mongoose");
const {
  EMAIL_REGEX,
  DATE_REGEX,
  TIME_REGEX,
  PHONE_REGEX,
} = require("./constants");

const sanitizeString = (value, maxLength = 200) => {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
};

const isValidObjectId = (id) => {
  return typeof id === "string" && mongoose.Types.ObjectId.isValid(id);
};

const isValidEmail = (email) => {
  return typeof email === "string" && EMAIL_REGEX.test(email.trim());
};

const isValidDate = (date) => {
  if (typeof date !== "string" || !DATE_REGEX.test(date.trim())) return false;
  const parsed = new Date(`${date.trim()}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime());
};

const isValidTime = (time) => {
  return typeof time === "string" && TIME_REGEX.test(time.trim());
};

const isValidPhone = (phone) => {
  if (!phone) return true;
  return typeof phone === "string" && PHONE_REGEX.test(phone.trim());
};

const isValidUrl = (url) => {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
};

const escapeRegex = (str) => {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const createAppError = (
  message,
  statusCode = 400,
  details = undefined,
  code = undefined
) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (details) err.details = details;
  if (code) err.code = code;
  return err;
};

module.exports = {
  sanitizeString,
  isValidObjectId,
  isValidEmail,
  isValidDate,
  isValidTime,
  isValidPhone,
  isValidUrl,
  escapeRegex,
  createAppError,
};
