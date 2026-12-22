const express = require("express");
const {
  getDashboardStats,
  getPublicHighlights,
} = require("../controllers/statsController");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

router.get("/public", getPublicHighlights);
router.get("/dashboard", protect, authorize("admin", "volunteer"), getDashboardStats);

module.exports = router;
