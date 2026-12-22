const express = require("express");
const { sendChatMessage } = require("../controllers/chatbotController");

const router = express.Router();

router.post("/", sendChatMessage);

module.exports = router;
