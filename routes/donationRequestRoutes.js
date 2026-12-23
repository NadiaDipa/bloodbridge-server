const express = require("express");
const {
  getPublicPendingRequests,
  getAllRequests,
  getMyRequests,
  getRequestById,
  createRequest,
  updateRequest,
  donateToRequest,
  updateRequestStatus,
  deleteRequest,
} = require("../controllers/donationRequestController");
const { protect, requireActive, authorize } = require("../middleware/auth");

const router = express.Router();

// Public pending donation requests
router.get("/public", getPublicPendingRequests);

// Logged-in user's own requests
router.get("/my-requests", protect, getMyRequests);

// Admin & Volunteer: view all requests
router.get("/", protect, authorize("admin", "volunteer"), getAllRequests);

// Authenticated: view single request details
router.get("/:id", protect, getRequestById);

// Active authenticated user: create request
router.post("/", protect, requireActive, createRequest);

// Active authenticated user: confirm donation (atomic pending -> inprogress)
router.post("/:id/donate", protect, requireActive, donateToRequest);

// Owner or Admin or Volunteer (active accounts): only inprogress -> done/canceled
router.patch("/:id/status", protect, requireActive, updateRequestStatus);

// Active Owner or Admin only: edit full request details (volunteer forbidden)
router.patch("/:id", protect, requireActive, updateRequest);

// Active Owner or Admin only: delete request (volunteer forbidden)
router.delete("/:id", protect, requireActive, deleteRequest);

module.exports = router;
