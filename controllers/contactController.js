const ContactMessage = require("../models/ContactMessage");
const {
  sanitizeString,
  isValidEmail,
  isValidPhone,
  createAppError,
} = require("../utils/validators");

const submitContactMessage = async (req, res, next) => {
  try {
    const name = sanitizeString(req.body.name, 120);
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const phone = sanitizeString(req.body.phone, 25);
    const subject = sanitizeString(req.body.subject, 160);
    const message = sanitizeString(req.body.message, 2000);

    if (!name || name.length < 2) {
      return next(createAppError("Please enter your name.", 400));
    }
    if (!isValidEmail(email)) {
      return next(createAppError("Please enter a valid email address.", 400));
    }
    if (!isValidPhone(phone)) {
      return next(createAppError("Please enter a valid phone number.", 400));
    }
    if (!subject || subject.length < 3) {
      return next(createAppError("Please enter a subject.", 400));
    }
    if (!message || message.length < 10) {
      return next(
        createAppError("Message must be at least 10 characters long.", 400)
      );
    }

    const entry = await ContactMessage.create({
      name,
      email,
      phone,
      subject,
      message,
    });

    res.status(201).json({
      success: true,
      message: "Thank you for contacting BloodBridge. We will respond soon.",
      contactMessage: {
        _id: entry._id,
        createdAt: entry.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

const getContactMessages = async (_req, res, next) => {
  try {
    const messages = await ContactMessage.find()
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({
      success: true,
      messages,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  submitContactMessage,
  getContactMessages,
};
