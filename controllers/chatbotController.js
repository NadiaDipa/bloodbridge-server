const { askBloodDonationAI } = require("../utils/chatbot");
const { sanitizeString, createAppError } = require("../utils/validators");

const sendChatMessage = async (req, res, next) => {
  try {
    const message = sanitizeString(req.body.message, 800);
    const history = Array.isArray(req.body.history) ? req.body.history : [];

    if (!message || message.length < 2) {
      return next(createAppError("Please enter a question to ask.", 400));
    }

    const result = await askBloodDonationAI(message, history);

    res.json({
      success: true,
      configured: result.configured,
      reply: result.reply,
    });
  } catch (err) {
    console.error("Chatbot error:", err.message);
    res.status(503).json({
      success: false,
      configured: false,
      message:
        "The AI assistant is temporarily unavailable. Please try again later or consult a qualified healthcare professional.",
    });
  }
};

module.exports = {
  sendChatMessage,
};
