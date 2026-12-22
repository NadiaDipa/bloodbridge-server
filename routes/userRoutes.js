const express = require("express");
const {
  searchDonors,
  updateProfile,
  getAllUsers,
  updateUserStatus,
  updateUserRole,
} = require("../controllers/userController");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

// Public donor search (active donors only, requires search criteria)
router.get("/search", searchDonors);

// Authenticated user self-profile update (email/role/status non-editable)
router.patch("/me", protect, updateProfile);

// Admin-only user management
router.get("/", protect, authorize("admin"), getAllUsers);
router.patch("/:id/status", protect, authorize("admin"), updateUserStatus);
router.patch("/:id/role", protect, authorize("admin"), updateUserRole);

module.exports = router;
