const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const USER_ROLES = ["donor", "volunteer", "admin"];

const USER_STATUSES = ["active", "blocked"];

const REQUEST_STATUSES = ["pending", "inprogress", "done", "canceled"];

const CONTENT_CATEGORIES = ["announcement", "featured", "notice", "info"];

const CONTENT_STATUSES = ["draft", "published"];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const PHONE_REGEX = /^[+0-9()\-\s]{7,20}$/;

const ACCOUNT_BLOCKED_CODE = "ACCOUNT_BLOCKED";
const ACCOUNT_BLOCKED_MESSAGE =
  "Your account has been blocked. Please contact the administrator.";

module.exports = {
  BLOOD_GROUPS,
  USER_ROLES,
  USER_STATUSES,
  REQUEST_STATUSES,
  CONTENT_CATEGORIES,
  CONTENT_STATUSES,
  EMAIL_REGEX,
  DATE_REGEX,
  TIME_REGEX,
  PHONE_REGEX,
  ACCOUNT_BLOCKED_CODE,
  ACCOUNT_BLOCKED_MESSAGE,
};
