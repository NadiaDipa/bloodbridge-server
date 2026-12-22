const env = require("../config/env");

const SYSTEM_INSTRUCTION = `You are BloodBridge Assistant, a helpful, empathetic educational assistant for a blood donation platform in Bangladesh.
Your scope is strictly general educational information about:
- General blood donation eligibility guidelines
- Preparation before donating blood
- What happens during the donation process
- Basic aftercare and recovery tips
- General facts about blood groups and compatibility

Safety rules you MUST follow:
1. Provide general educational information only.
2. NEVER diagnose medical conditions or interpret lab results.
3. NEVER make individual medical eligibility decisions for a specific user (e.g., do not clear someone who mentions a specific illness, medication, surgery, or pregnancy).
4. Always encourage users to consult a qualified healthcare professional or the blood bank physician for personal medical advice.
5. Keep answers concise, warm, clear, and well-structured using short paragraphs or bullet points.`;

const askBloodDonationAI = async (userMessage, history = []) => {
  if (!env.gemini.apiKey) {
    return {
      configured: false,
      reply:
        "The AI Blood Donation Assistant is currently unavailable because no AI API key is configured on the server. Please consult a qualified healthcare professional or your local blood bank for blood donation questions.",
    };
  }

  const contents = [];
  if (Array.isArray(history)) {
    for (const item of history.slice(-6)) {
      if (!item || typeof item.text !== "string") continue;
      const role = item.role === "assistant" ? "model" : "user";
      contents.push({
        role,
        parts: [{ text: item.text.slice(0, 1000) }],
      });
    }
  }
  contents.push({
    role: "user",
    parts: [{ text: userMessage }],
  });

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.gemini.model
  )}:generateContent`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": env.gemini.apiKey,
    },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
      contents,
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 500,
      },
    }),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      data?.error?.message || "AI service is temporarily unavailable."
    );
  }

  const reply =
    data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("\n")
      .trim() ||
    "I could not generate a response right now. Please try rephrasing your question or consult a healthcare professional.";

  return {
    configured: true,
    reply,
  };
};

module.exports = {
  askBloodDonationAI,
};
