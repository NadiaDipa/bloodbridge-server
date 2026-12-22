const express = require("express");
const {
  getPublishedContent,
  getAllContentAdmin,
  createContent,
  updateContent,
  deleteContent,
} = require("../controllers/contentController");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

// Public published homepage content
router.get("/public", getPublishedContent);

// Admin-only content management
router.get("/", protect, authorize("admin"), getAllContentAdmin);
router.post("/", protect, authorize("admin"), createContent);
router.patch("/:id", protect, authorize("admin"), updateContent);
router.delete("/:id", protect, authorize("admin"), deleteContent);

module.exports = router;
