const User = require("../models/User");
const { BLOOD_GROUPS, USER_ROLES, USER_STATUSES } = require("../utils/constants");
const {
  sanitizeString,
  isValidObjectId,
  isValidPhone,
  isValidUrl,
  escapeRegex,
  createAppError,
} = require("../utils/validators");

const searchDonors = async (req, res, next) => {
  try {
    const bloodGroup = sanitizeString(req.query.bloodGroup, 5).toUpperCase();
    const district = sanitizeString(req.query.district, 80);
    const upazila = sanitizeString(req.query.upazila, 80);

    // Require at least one search filter so donors aren't exposed before search
    if (!bloodGroup && !district && !upazila) {
      return res.json({
        success: true,
        donors: [],
        count: 0,
      });
    }

    // Only active users are searchable; blocked users are never returned
    const filter = { status: "active" };

    if (bloodGroup) {
      if (!BLOOD_GROUPS.includes(bloodGroup)) {
        return next(createAppError("Invalid blood group filter.", 400));
      }
      filter.bloodGroup = bloodGroup;
    }

    if (district) {
      filter.district = new RegExp(`^${escapeRegex(district)}$`, "i");
    }

    if (upazila) {
      filter.upazila = new RegExp(`^${escapeRegex(upazila)}$`, "i");
    }

    const donors = await User.find(filter)
      .select("name email phone avatar bloodGroup district upazila createdAt")
      .sort({ name: 1 })
      .limit(100);

    res.json({
      success: true,
      donors,
      count: donors.length,
    });
  } catch (err) {
    next(err);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const name = sanitizeString(req.body.name, 100);
    const bloodGroup = sanitizeString(req.body.bloodGroup, 5).toUpperCase();
    const district = sanitizeString(req.body.district, 80);
    const upazila = sanitizeString(req.body.upazila, 80);
    const avatar =
      typeof req.body.avatar === "string"
        ? sanitizeString(req.body.avatar, 500)
        : req.user.avatar;
    const phone =
      typeof req.body.phone === "string"
        ? sanitizeString(req.body.phone, 20)
        : req.user.phone;

    if (!name || name.length < 2) {
      return next(createAppError("Name must be at least 2 characters long.", 400));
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
    if (!isValidPhone(phone)) {
      return next(createAppError("Please provide a valid phone number.", 400));
    }
    if (!isValidUrl(avatar)) {
      return next(createAppError("Avatar must be a valid URL.", 400));
    }

    // Email, role, and status are intentionally never updated here
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: { name, bloodGroup, district, upazila, avatar, phone },
      },
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: "Profile updated successfully.",
      user: updatedUser.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

const getAllUsers = async (req, res, next) => {
  try {
    const status = sanitizeString(req.query.status, 20).toLowerCase();
    const role = sanitizeString(req.query.role, 20).toLowerCase();
    const search = sanitizeString(req.query.search, 100);
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));

    const filter = {};
    if (status && status !== "all") {
      if (!USER_STATUSES.includes(status)) {
        return next(createAppError("Invalid status filter.", 400));
      }
      filter.status = status;
    }
    if (role && role !== "all") {
      if (!USER_ROLES.includes(role)) {
        return next(createAppError("Invalid role filter.", 400));
      }
      filter.role = role;
    }
    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ name: pattern }, { email: pattern }];
    }

    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    res.json({
      success: true,
      users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
};

const updateUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const status = sanitizeString(req.body.status, 20).toLowerCase();

    if (!isValidObjectId(id)) {
      return next(createAppError("Invalid user ID.", 400));
    }
    if (!USER_STATUSES.includes(status)) {
      return next(createAppError("Status must be 'active' or 'blocked'.", 400));
    }
    if (id === req.user._id.toString() && status === "blocked") {
      return next(createAppError("You cannot block your own admin account.", 400));
    }

    const user = await User.findByIdAndUpdate(
      id,
      { $set: { status } },
      { new: true, runValidators: true }
    );
    if (!user) {
      return next(createAppError("User not found.", 404));
    }

    res.json({
      success: true,
      message: `User ${status === "blocked" ? "blocked" : "activated"} successfully.`,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

const updateUserRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const role = sanitizeString(req.body.role, 20).toLowerCase();

    if (!isValidObjectId(id)) {
      return next(createAppError("Invalid user ID.", 400));
    }
    if (!USER_ROLES.includes(role)) {
      return next(
        createAppError("Role must be 'donor', 'volunteer', or 'admin'.", 400)
      );
    }
    if (id === req.user._id.toString() && role !== "admin") {
      return next(
        createAppError("You cannot remove your own admin privileges.", 400)
      );
    }

    const user = await User.findByIdAndUpdate(
      id,
      { $set: { role } },
      { new: true, runValidators: true }
    );
    if (!user) {
      return next(createAppError("User not found.", 404));
    }

    res.json({
      success: true,
      message: `User role updated to ${role}.`,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  searchDonors,
  updateProfile,
  getAllUsers,
  updateUserStatus,
  updateUserRole,
};
