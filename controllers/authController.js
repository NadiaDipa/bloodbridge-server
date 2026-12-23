const bcrypt = require("bcryptjs");
const User = require("../models/User");
const {
  BLOOD_GROUPS,
  ACCOUNT_BLOCKED_CODE,
  ACCOUNT_BLOCKED_MESSAGE,
} = require("../utils/constants");
const { signToken, setAuthCookie, clearAuthCookie } = require("../utils/jwt");
const {
  sanitizeString,
  isValidEmail,
  isValidPhone,
  isValidUrl,
  createAppError,
} = require("../utils/validators");

const register = async (req, res, next) => {
  try {
    const name = sanitizeString(req.body.name, 100);
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const confirmPassword =
      typeof req.body.confirmPassword === "string" ? req.body.confirmPassword : "";
    const bloodGroup = sanitizeString(req.body.bloodGroup, 5).toUpperCase();
    const district = sanitizeString(req.body.district, 80);
    const upazila = sanitizeString(req.body.upazila, 80);
    const avatar = sanitizeString(req.body.avatar, 500);
    const phone = sanitizeString(req.body.phone, 20);

    if (!name || name.length < 2) {
      return next(createAppError("Name must be at least 2 characters long.", 400));
    }
    if (!isValidEmail(email)) {
      return next(createAppError("Please provide a valid email address.", 400));
    }
    if (!BLOOD_GROUPS.includes(bloodGroup)) {
      return next(createAppError("Please select a valid blood group.", 400));
    }
    if (!district) {
      return next(createAppError("District is required.", 400));
    }
    if (!upazila) {
      return next(createAppError("Upazila is required.", 400));
    }
    if (password.length < 6) {
      return next(
        createAppError("Password must be at least 6 characters long.", 400)
      );
    }
    if (!confirmPassword) {
      return next(createAppError("Please confirm your password.", 400));
    }
    if (password !== confirmPassword) {
      return next(createAppError("Passwords do not match.", 400));
    }
    if (!isValidPhone(phone)) {
      return next(createAppError("Please provide a valid phone number.", 400));
    }
    if (!isValidUrl(avatar)) {
      return next(createAppError("Avatar must be a valid image URL.", 400));
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return next(createAppError("An account with this email already exists.", 409));
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Explicitly assign donor role and active status regardless of request body
    const user = await User.create({
      name,
      email,
      passwordHash,
      avatar,
      bloodGroup,
      district,
      upazila,
      phone,
      role: "donor",
      status: "active",
    });

    const token = signToken(user);
    setAuthCookie(res, token);

    res.status(201).json({
      success: true,
      message: "Account created successfully.",
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!isValidEmail(email) || !password) {
      return next(createAppError("Email and password are required.", 400));
    }

    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      return next(createAppError("Invalid email or password.", 401));
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return next(createAppError("Invalid email or password.", 401));
    }

    // Only reveal blocked status after the password is verified so wrong
    // passwords and unknown emails keep the same generic response.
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

    const token = signToken(user);
    setAuthCookie(res, token);

    res.json({
      success: true,
      message: "Logged in successfully.",
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

const logout = (_req, res) => {
  clearAuthCookie(res);
  res.json({
    success: true,
    message: "Logged out successfully.",
  });
};

const getMe = (req, res) => {
  res.json({
    success: true,
    user: req.user.toJSON(),
  });
};

module.exports = {
  register,
  login,
  logout,
  getMe,
};
