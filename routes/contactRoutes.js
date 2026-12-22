const express = require("express");
const {
  submitContactMessage,
  getContactMessages,
} = require("../controllers/contactController");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

router.post("/", submitContactMessage);
router.get("/", protect, authorize("admin"), getContactMessages);

module.exports = router;
