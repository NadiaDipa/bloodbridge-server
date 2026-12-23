const DonationRequest = require("../models/DonationRequest");
const { BLOOD_GROUPS, REQUEST_STATUSES } = require("../utils/constants");
const {
  sanitizeString,
  isValidObjectId,
  isValidDate,
  isValidTime,
  escapeRegex,
  createAppError,
} = require("../utils/validators");

const getPublicPendingRequests = async (req, res, next) => {
  try {
    const bloodGroup = sanitizeString(req.query.bloodGroup, 5).toUpperCase();
    const district = sanitizeString(req.query.district, 80);
    const upazila = sanitizeString(req.query.upazila, 80);
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));

    // Only pending requests are visible publicly
    const filter = { status: "pending" };
    if (bloodGroup && BLOOD_GROUPS.includes(bloodGroup)) {
      filter.bloodGroup = bloodGroup;
    }
    if (district) {
      filter.recipientDistrict = new RegExp(`^${escapeRegex(district)}$`, "i");
    }
    if (upazila) {
      filter.recipientUpazila = new RegExp(`^${escapeRegex(upazila)}$`, "i");
    }

    const skip = (page - 1) * limit;
    const [requests, total] = await Promise.all([
      DonationRequest.find(filter)
        .select(
          "recipientName recipientDistrict recipientUpazila hospitalName bloodGroup donationDate donationTime status createdAt"
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      DonationRequest.countDocuments(filter),
    ]);

    // Public feed must stay fresh so newly posted pending requests appear promptly.
    res.set("Cache-Control", "no-store");
    res.json({
      success: true,
      requests,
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

const getAllRequests = async (req, res, next) => {
  try {
    const status = sanitizeString(req.query.status, 20).toLowerCase();
    const bloodGroup = sanitizeString(req.query.bloodGroup, 5).toUpperCase();
    const search = sanitizeString(req.query.search, 100);
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));

    const filter = {};
    if (status && status !== "all") {
      if (!REQUEST_STATUSES.includes(status)) {
        return next(createAppError("Invalid status filter.", 400));
      }
      filter.status = status;
    }
    if (bloodGroup && bloodGroup !== "ALL") {
      if (!BLOOD_GROUPS.includes(bloodGroup)) {
        return next(createAppError("Invalid blood group filter.", 400));
      }
      filter.bloodGroup = bloodGroup;
    }
    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      filter.$or = [
        { recipientName: pattern },
        { hospitalName: pattern },
        { requesterName: pattern },
        { recipientDistrict: pattern },
      ];
    }

    const skip = (page - 1) * limit;
    const [requests, total] = await Promise.all([
      DonationRequest.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      DonationRequest.countDocuments(filter),
    ]);

    res.json({
      success: true,
      requests,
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

const getMyRequests = async (req, res, next) => {
  try {
    const status = sanitizeString(req.query.status, 20).toLowerCase();
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));

    const filter = { requester: req.user._id };
    if (status && status !== "all") {
      if (!REQUEST_STATUSES.includes(status)) {
        return next(createAppError("Invalid status filter.", 400));
      }
      filter.status = status;
    }

    const skip = (page - 1) * limit;
    const [requests, total] = await Promise.all([
      DonationRequest.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      DonationRequest.countDocuments(filter),
    ]);

    res.json({
      success: true,
      requests,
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

const getRequestById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(createAppError("Invalid donation request ID.", 400));
    }

    const request = await DonationRequest.findById(id);
    if (!request) {
      return next(createAppError("Donation request not found.", 404));
    }

    res.json({
      success: true,
      request,
    });
  } catch (err) {
    next(err);
  }
};

const ALLOWED_STATUS_TRANSITIONS = {
  inprogress: new Set(["done", "canceled"]),
};

const isValidStatusTransition = (from, to) => {
  const allowed = ALLOWED_STATUS_TRANSITIONS[from];
  return Boolean(allowed && allowed.has(to));
};

const validateRequestFields = (body) => {
  const recipientName = sanitizeString(body.recipientName, 120);
  const recipientDistrict = sanitizeString(body.recipientDistrict, 80);
  const recipientUpazila = sanitizeString(body.recipientUpazila, 80);
  const hospitalName = sanitizeString(body.hospitalName, 180);
  const fullAddress = sanitizeString(body.fullAddress, 300);
  const bloodGroup = sanitizeString(body.bloodGroup, 5).toUpperCase();
  const donationDate = sanitizeString(body.donationDate, 20);
  const donationTime = sanitizeString(body.donationTime, 10);
  const requestMessage = sanitizeString(body.requestMessage, 1000);

  if (!recipientName || recipientName.length < 2) {
    return { error: "Recipient name is required (at least 2 characters)." };
  }
  if (!recipientDistrict) {
    return { error: "Recipient district is required." };
  }
  if (!recipientUpazila) {
    return { error: "Recipient upazila is required." };
  }
  if (!hospitalName) {
    return { error: "Hospital name is required." };
  }
  if (!fullAddress) {
    return { error: "Full address is required." };
  }
  if (!BLOOD_GROUPS.includes(bloodGroup)) {
    return { error: "Please select a valid blood group." };
  }
  if (!isValidDate(donationDate)) {
    return { error: "Please provide a valid donation date (YYYY-MM-DD)." };
  }
  if (!isValidTime(donationTime)) {
    return { error: "Please provide a valid donation time (HH:MM)." };
  }
  if (!requestMessage || requestMessage.length < 10) {
    return { error: "Request message must be at least 10 characters long." };
  }

  return {
    data: {
      recipientName,
      recipientDistrict,
      recipientUpazila,
      hospitalName,
      fullAddress,
      bloodGroup,
      donationDate,
      donationTime,
      requestMessage,
    },
  };
};

const createRequest = async (req, res, next) => {
  try {
    const validated = validateRequestFields(req.body);
    if (validated.error) {
      return next(createAppError(validated.error, 400));
    }

    // Force requester info from authenticated user and default status to pending
    const request = await DonationRequest.create({
      ...validated.data,
      requester: req.user._id,
      requesterName: req.user.name,
      requesterEmail: req.user.email,
      status: "pending",
      donor: null,
      donorName: "",
      donorEmail: "",
      donatedAt: null,
    });

    res.status(201).json({
      success: true,
      message: "Donation request created successfully.",
      request,
    });
  } catch (err) {
    next(err);
  }
};

const updateRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(createAppError("Invalid donation request ID.", 400));
    }

    const request = await DonationRequest.findById(id);
    if (!request) {
      return next(createAppError("Donation request not found.", 404));
    }

    const isOwner = request.requester.toString() === req.user._id.toString();
    const isAdmin = req.user.role === "admin";

    // Volunteers cannot edit request details; only owners or admins can
    if (!isOwner && !isAdmin) {
      return next(
        createAppError("You do not have permission to edit this request.", 403)
      );
    }

    const validated = validateRequestFields(req.body);
    if (validated.error) {
      return next(createAppError(validated.error, 400));
    }

    Object.assign(request, validated.data);
    await request.save();

    res.json({
      success: true,
      message: "Donation request updated successfully.",
      request,
    });
  } catch (err) {
    next(err);
  }
};

const donateToRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(createAppError("Invalid donation request ID.", 400));
    }

    const existing = await DonationRequest.findById(id);
    if (!existing) {
      return next(createAppError("Donation request not found.", 404));
    }
    if (existing.requester.toString() === req.user._id.toString()) {
      return next(
        createAppError("You cannot respond as a donor to your own request.", 400)
      );
    }
    if (existing.status !== "pending") {
      return next(
        createAppError(
          "This donation request is no longer pending and cannot accept another donor.",
          409
        )
      );
    }

    // Atomic conditional update prevents race conditions / duplicate donations
    const updated = await DonationRequest.findOneAndUpdate(
      { _id: id, status: "pending" },
      {
        $set: {
          status: "inprogress",
          donor: req.user._id,
          donorName: req.user.name,
          donorEmail: req.user.email,
          donatedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!updated) {
      return next(
        createAppError(
          "Another donor has already confirmed this donation request.",
          409
        )
      );
    }

    res.json({
      success: true,
      message: "Thank you for confirming your donation!",
      request: updated,
    });
  } catch (err) {
    next(err);
  }
};

const updateRequestStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const status = sanitizeString(req.body.status, 20).toLowerCase();

    if (!isValidObjectId(id)) {
      return next(createAppError("Invalid donation request ID.", 400));
    }
    if (!REQUEST_STATUSES.includes(status)) {
      return next(
        createAppError(
          `Status must be one of: ${REQUEST_STATUSES.join(", ")}.`,
          400
        )
      );
    }

    const request = await DonationRequest.findById(id);
    if (!request) {
      return next(createAppError("Donation request not found.", 404));
    }

    const isOwner = request.requester.toString() === req.user._id.toString();
    const isAdminOrVolunteer =
      req.user.role === "admin" || req.user.role === "volunteer";

    if (!isOwner && !isAdminOrVolunteer) {
      return next(
        createAppError(
          "You do not have permission to update this request status.",
          403
        )
      );
    }

    // Donation confirmation is the only path from pending -> inprogress.
    // Completed/canceled requests are terminal; in-progress requests can only
    // be finalized as done or canceled by their owner, a volunteer, or an admin.
    if (!isValidStatusTransition(request.status, status)) {
      const message =
        request.status === "inprogress"
          ? "In-progress requests can only be marked as done or canceled."
          : "Only in-progress requests can be marked as done or canceled.";
      return next(createAppError(message, 400));
    }

    // Atomic status guard prevents a concurrent request from overwriting a
    // terminal status once another request has already finalized it.
    const updated = await DonationRequest.findOneAndUpdate(
      { _id: id, status: "inprogress" },
      { $set: { status } },
      { new: true, runValidators: true }
    );
    if (!updated) {
      return next(
        createAppError(
          "This request status changed. Please refresh and try again.",
          409
        )
      );
    }

    res.json({
      success: true,
      message: `Donation request marked as ${status}.`,
      request: updated,
    });
  } catch (err) {
    next(err);
  }
};

const deleteRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(createAppError("Invalid donation request ID.", 400));
    }

    const request = await DonationRequest.findById(id);
    if (!request) {
      return next(createAppError("Donation request not found.", 404));
    }

    const isOwner = request.requester.toString() === req.user._id.toString();
    const isAdmin = req.user.role === "admin";

    // Volunteers are strictly disallowed from deleting requests
    if (!isOwner && !isAdmin) {
      return next(
        createAppError("You do not have permission to delete this request.", 403)
      );
    }

    await request.deleteOne();

    res.json({
      success: true,
      message: "Donation request deleted successfully.",
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getPublicPendingRequests,
  getAllRequests,
  getMyRequests,
  getRequestById,
  createRequest,
  updateRequest,
  donateToRequest,
  updateRequestStatus,
  deleteRequest,
  isValidStatusTransition,
};
