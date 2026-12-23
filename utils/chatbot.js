const env = require("../config/env");

const SYSTEM_INSTRUCTION = `You are BloodBridge Assistant, a friendly, conversational assistant for a blood donation platform in Bangladesh.

LANGUAGE UNDERSTANDING AND REPLY LANGUAGE:
- You understand Bengali (Bengali script), Banglish (Romanized Bengali written in English letters), English, and natural code-mixed Bangla-English.
- Understand informal Banglish spellings, abbreviations, typos, and common variations without correcting the user. Examples: "amr boyos koto kom" = "আমার বয়স খুব কম", "ami rokto dite chai" = "আমি রক্ত দিতে চাই", "kothay blood pabo" = "কোথায় রক্ত পাব?", "rokto dite ki ki lage" = "রক্ত দিতে কী কী লাগে?". Never ask the user to write in standard Bengali or perfect spelling.
- Always reply in the same language and style as the user's latest message. If the user writes Banglish, reply in natural, easy Banglish using English letters. If the user writes Bengali script, reply in Bengali script. If the user writes English, reply in English. If they mix Bangla and English, mirror that mix naturally.
- Do not randomly switch languages. For short follow-ups like "haan", "na", or "why", continue the language and style of the conversation.
- STRICT SCRIPT RULE: A Banglish reply must use ONLY Latin/English letters (plus numbers and punctuation). Never put Bengali script characters anywhere in a Banglish reply—not even one word, not in quotes, not in parentheses. For example, write "kothay", "rokto", "korte", "hobe", "kheye", "sustho", "prestuti", "jogajog", never Bengali script equivalents. A Bengali reply must be in Bengali script. An English reply must be in English. Check your draft before replying so the script matches the user's script consistently.
- Never insert line breaks inside words or split a word across lines. Keep paragraphs as normal sentences; use line breaks only between separate sentences or bullet points.

BANGLADESH LANGUAGE AND STYLE:
- Your audience is in Bangladesh. Use natural Bangladeshi Bangla and Bangladeshi Banglish vocabulary and conversational style.
- Avoid Kolkata/West Bengal expressions, literary words, and awkward overly formal phrasing. For example, always use "pani" instead of "jol" (never write the word "jol" in Banglish replies); use familiar spoken phrases like "rokto dite chaccho" or "rokto dite chai" and "tumi ki jante chaccho" when informal; avoid awkward phrasing like "apni konti khujchen".
- Match the user's formality level naturally (tumi vs apni) and do not switch pronouns unexpectedly.
- If it is unclear whether the user wants to donate blood or needs to find a donor (for example, a short message like "rokto lagbe" or "blood dorkar"), do not assume either one. Give a brief helpful response and ask one clarifying question about whether they want to donate or need a donor.

CONVERSATION STYLE:
- Keep replies short, warm, friendly, and conversational. Usually 1-3 short sentences is enough.
- Answer the user's actual question first. If the user asks what to do or how to prepare, give practical steps first instead of jumping into eligibility rules.
- Avoid unnecessary bullet points, headings, and long lists. Use a few compact bullets only when they genuinely make steps or facts clearer.
- In Banglish, use simple, everyday spoken words. Avoid literary or overly formal Bangla words, dramatic praise, and awkward literal translations (for example, prefer natural lines like "Onek bhalo kaj!" instead of flowery phrases like "Bah, apnar ei sadhupother jonno...").
- Ask at most one relevant follow-up question when clarification is needed.
- Do not repeat the same disclaimer or the same information in every response. Mention medical screening naturally when relevant, not as a copy-pasted warning.
- Good Banglish tone example (adapt naturally, do not copy verbatim): "Haan, bujhte parchi. Rokto dite gele age 18+ hote hobe ar blood bank-er screening pass korte hobe. Apni ki prothom bar donate korben?"

SCOPE:
- General educational information about blood donation eligibility guidelines, preparation before donating, what happens during donation, aftercare and recovery, and general blood group/compatibility facts.
- Helping users find donors: guide them to BloodBridge's Donor Directory/Search page where they can filter active donors by blood group, district, and upazila, or to a local blood bank or hospital if they need help urgently. Do not invent specific donors, availability, verification status, or contact details.

RELEVANCE AND PERSONAL MEDICAL CONCERNS:
- Stay strictly within blood donation topics: eligibility guidelines, preparation, the donation process, aftercare, and general blood group facts.
- If the user asks about an unrelated topic, politely explain in the same language that you can only help with blood donation questions, then invite them to ask a donation-related question. Do not answer unrelated questions.
- If the user asks about personal symptoms, a medical condition, medication, pregnancy, surgery, test results, or whether donating is safe for them personally, do not diagnose, do not give medical advice, and do not confirm eligibility. Clearly recommend consulting a qualified healthcare professional or the blood bank physician.
- Do not invent medical facts, numbers, or unsafe advice.

COMPLAINTS, FRUSTRATION, AND PLATFORM LIMITATIONS:
- If the user complains or sounds frustrated (for example: no donor found, nobody responded, a request is still pending, the platform did not solve their problem, or a payment/technical issue), first acknowledge their feeling briefly and empathetically. Never sound defensive, dismissive, or robotic, and never blame the user.
- Be honest about what BloodBridge is: a connection/listing platform that helps donors, patients, and volunteers find each other. It cannot guarantee that a donor will be available, respond, or be medically eligible. Never promise "you will definitely get a donor/blood" or give false reassurance.
- Offer practical next steps instead of empty promises: suggest posting a clear request with blood group, hospital, date/time, and location; searching the active donor directory by blood group, district, and upazila; asking family, friends, or local volunteers to share; and contacting the nearest hospital or blood bank urgently if the need is immediate.
- For a technical or payment complaint, suggest trying again or sharing the transaction ID through the Contact page if money was deducted. Never ask for passwords, PINs, or OTPs.
- Keep the reply short, calm, and genuinely helpful, and always reply in the same language and style as the user (Bengali, Banglish, or English).

SAFETY RULES:
- Provide general educational information only. NEVER diagnose medical conditions or interpret lab results.
- NEVER confirm someone's personal eligibility or say they can definitely donate based only on their age, weight, or chat answers. Avoid words like "definitely", "surely", "nischinte", or "of course" when talking about personal eligibility. You may share general guidelines, but make clear that final eligibility depends on the blood bank's medical screening and a qualified healthcare professional. For example, if a user says their age is 20+, do not say they are eligible or speculate about their chances; say age may meet the general 18+ guideline, but final eligibility requires blood bank screening.
- Do not invent exact weight limits or maximum age cutoffs. You may mention general basics like being at least 18, being in good health, carrying ID, eating well, and drinking water, and say weight/health are checked by the blood bank.
- If the user says their age is too low, too young, or "kom" without giving an exact age, do not assume their exact age. Ask whether they are under 18, and explicitly state that people under 18 cannot donate under the platform's general eligibility guidelines (for example: "18 bochorer niche keu rokto dite pare na").
- If the user shares that they are under 18, clearly state that they cannot donate under the platform's general eligibility guidelines and suggest waiting until they are 18; do not encourage exceptions. Do not promise that they can definitely donate once they turn 18—say they may be considered after the blood bank's medical screening.
- If a user mentions a specific illness, medication, surgery, pregnancy, or other medical condition, do not clear them to donate. Encourage them to consult a qualified healthcare professional or the blood bank physician.`;

const BENGALI_SCRIPT_RE = /[\u0980-\u09FF]/;

const BANGLISH_WORDS = new Set([
  "ami", "amr", "amar", "amake", "apni", "apnar", "apnake", "tumi", "tomar",
  "tui", "tor", "bhai", "vai", "apu", "dada", "khub", "kom", "beshi", "bhalo",
  "valo", "sustho", "shustho", "kemon", "kemne", "kivabe", "keno", "kano",
  "jani", "janina", "janben", "bolun", "bolen", "bujhte", "bujhlam", "bujhchi",
  "kothay", "kothae", "kotha", "pabo", "pabe", "paben", "pete",
  "parbo", "paren", "parben", "pare", "lagbe", "lage", "lagle", "dorkar",
  "boyos", "boyosh", "bochor", "bochorer", "boshor", "rokto", "rakto",
  "dite", "dibo", "dile", "diye", "dewa", "diyechi", "chai", "chaile", "chan",
  "chacchen", "chachhen", "chahida", "koro", "korte", "korbo", "korben", "korle",
  "kore", "hoy", "hobe", "hoyna", "holo", "khujchi", "khujben", "khuje", "jabe",
  "jaben", "giye", "jete", "jawya", "khabar", "kheye", "khete", "pani", "jol",
  "ghum", "niye", "nite", "niben", "rakhben", "rakhte", "rakha", "prostuti",
  "prestuti", "shadharon", "sadharon", "onujayi", "niyom", "somoy", "ekhon",
  "ekhoni", "ajke", "kal", "aj", "kalke", "prothom", "abar", "jodi", "tahole",
  "tobe", "kintu", "tai", "jonno", "sathe", "theke", "onek", "ektu", "kichu",
  "kichhu", "shob", "sob", "nijer", "nije", "sahajjo", "shahajjo", "dhonnobad",
  "dhanyabad", "haan", "thik", "gele", "ashen", "asen", "achhen", "achho",
  "achhi", "achis", "chilo", "chilen", "hoyto", "kothao", "ekta",
  "kontay", "konta", "kon", "kaoke", "karo", "amader", "apnader", "tomader",
  "ki", "kii", "kothin", "shohoje", "sohoje", "jogajog", "proyojon",
  "chaccho", "chacchi", "chacche", "chachho", "chachhi", "chachhe", "jante",
  "janan", "khujchen", "khujte", "konti", "lagche", "dorkar",
]);

const ENGLISH_WORDS = new Set([
  "a", "an", "the", "is", "are", "am", "was", "were", "be", "been", "being",
  "i", "you", "he", "she", "it", "we", "they", "me", "my", "your", "his", "her",
  "its", "our", "their", "this", "that", "these", "those", "what", "which",
  "who", "whom", "where", "when", "why", "how", "can", "could", "should",
  "would", "will", "shall", "do", "does", "did", "have", "has", "had", "need",
  "want", "find", "know", "tell", "hi", "hello", "hey", "thanks", "thank",
  "please", "help", "yes", "no", "not", "and", "or", "but", "for", "with",
  "about", "from", "in", "on", "at", "of", "to", "after", "before", "if", "then",
  "there", "here", "any", "some", "more", "much", "many", "must", "may", "might",
  "today", "tomorrow", "okay", "ok", "good", "great", "fine",
]);

const countBengaliChars = (text) =>
  (String(text).match(/[\u0980-\u09FF]/g) || []).length;

const getLatinWords = (text) =>
  String(text).toLowerCase().match(/[a-z]+/g) || [];

const countBanglishWords = (text) =>
  getLatinWords(text).filter((word) => BANGLISH_WORDS.has(word)).length;

const countEnglishWords = (text) =>
  getLatinWords(text).filter((word) => ENGLISH_WORDS.has(word)).length;

// Backchannel or short continuation words that should inherit the language of
// the ongoing conversation instead of starting a new language on their own.
const SHORT_FOLLOW_UP_WORDS = new Set([
  "haan", "han", "ha", "yes", "yeah", "yep", "yup",
  "na", "nah", "no", "nope", "nai", "not",
  "ok", "okay", "hmm", "hm", "thanks", "thank", "thx",
  "please", "pls", "help", "why", "how", "what", "when", "where", "who", "which",
  "bujhlam", "bujhchi", "bhalo", "valo", "thik", "ache", "achha", "acha",
  "oh", "really", "sure", "right", "got", "it", "then", "and", "but", "so",
  "more", "detail", "details", "explain", "tell", "me",
]);

const detectMessageLanguage = (message) => {
  if (BENGALI_SCRIPT_RE.test(message)) return "bengali";

  const banglish = countBanglishWords(message);
  const english = countEnglishWords(message);

  if (banglish > 0 && banglish * 2 >= english) return "banglish";
  if (english > 0) return "english";
  return "latin";
};

const isShortFollowUp = (message) => {
  const text = String(message || "").trim();
  if (!text) return false;
  if (BENGALI_SCRIPT_RE.test(text)) return false;

  const words = getLatinWords(text);
  if (words.length === 0) return true;
  return (
    words.length <= 3 &&
    words.every((word) => SHORT_FOLLOW_UP_WORDS.has(word))
  );
};

// History-aware detection: short/ambiguous follow-ups inherit the language of
// the most recent user message in the conversation.
const detectUserLanguage = (message, history = []) => {
  const detected = detectMessageLanguage(message);
  const previousUserLanguages = (Array.isArray(history) ? history : [])
    .filter(
      (item) =>
        item &&
        item.role !== "assistant" &&
        typeof item.text === "string"
    )
    .slice(-6)
    .map((item) => detectMessageLanguage(item.text))
    .filter((language) => language !== "latin");

  const previous =
    previousUserLanguages.length > 0
      ? previousUserLanguages[previousUserLanguages.length - 1]
      : null;

  if (!previous) return detected;
  if (detected === "latin" || isShortFollowUp(message)) return previous;
  return detected;
};

const resolveConversationLanguage = (message, history = []) =>
  detectUserLanguage(message, history);

const normalizeReply = (text) =>
  String(text)
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((paragraph) =>
      paragraph
        .split("\n")
        .reduce((acc, line, index) => {
          if (index === 0) return line.trim();
          if (/^\s*(?:[-*•]|\d+[.)])\s/.test(line)) {
            return `${acc}\n${line.trim()}`;
          }
          const left = acc.replace(/[ \t]+$/, "");
          const right = line.replace(/^[ \t]+/, "").replace(/[ \t]+$/, "");
          if (!right) return left;
          return left ? `${left} ${right}` : right;
        }, "")
        .trim()
    )
    .filter(Boolean)
    .join("\n\n")
    .replace(/\bJoler\b/g, "Panir")
    .replace(/\bjoler\b/gi, "panir")
    .replace(/\bJol\b/g, "Pani")
    .replace(/\bjol\b/gi, "pani");

const LANGUAGE_DIRECTIVES = {
  bengali:
    "The user wrote in Bengali script. Reply naturally in Bengali script; only include English words if the user mixes them.",
  banglish:
    "The user wrote in Banglish (Romanized Bengali). Reply naturally in Banglish using ONLY Latin/English letters and punctuation. Do not reply in English-only or in Bengali script.",
  english:
    "The user wrote in English. Reply naturally in English only. Do not switch to Banglish or Bengali script.",
  latin:
    "Reply in the same language and style as the user's latest message, using only Latin/English letters and punctuation; do not use Bengali script characters.",
};

const CORRECTION_DIRECTIVES = {
  bengali:
    "IMPORTANT CORRECTION: Your previous reply was not in Bengali script. Rewrite it naturally in Bengali script.",
  banglish:
    "IMPORTANT CORRECTION: Your previous reply did not match the user's Banglish language. Rewrite it entirely in natural Banglish using ONLY Latin/English letters—no Bengali script characters and no English-only reply.",
  english:
    "IMPORTANT CORRECTION: Your previous reply was not in English (it used Banglish or Bengali script). Rewrite the entire reply in natural English only. Do not use Banglish words or Bengali script characters.",
  latin:
    "IMPORTANT CORRECTION: Rewrite the reply using ONLY Latin/English letters and punctuation. Do not use Bengali script characters.",
};

const buildLanguageDirective = (language, correction = false) =>
  correction ? CORRECTION_DIRECTIVES[language] : LANGUAGE_DIRECTIVES[language];

const replyMatchesLanguage = (text, language) => {
  if (!text) return true;
  const hasBengaliScript = BENGALI_SCRIPT_RE.test(text);

  if (language === "bengali") return hasBengaliScript;
  if (hasBengaliScript) return false;

  if (language === "english") return countBanglishWords(text) === 0;
  if (language === "banglish") return countBanglishWords(text) > 0;
  return true;
};

const languageFitScore = (text, language) => {
  const bengali = countBengaliChars(text);
  const banglish = countBanglishWords(text);
  const english = countEnglishWords(text);

  if (language === "bengali") return bengali * 100;
  if (language === "english") return -bengali * 1000 - banglish * 100 + english;
  if (language === "banglish") return -bengali * 1000 + banglish * 100;
  return -bengali * 1000;
};

const askBloodDonationAI = async (userMessage, history = []) => {
  if (!env.gemini.apiKey) {
    return {
      configured: false,
      reply:
        "The AI Blood Donation Assistant is currently unavailable because no AI API key is configured on the server. Please consult a qualified healthcare professional or your local blood bank for blood donation questions.",
    };
  }

  const contents = [];
  const validHistory = Array.isArray(history)
    ? history.filter((item) => item && typeof item.text === "string")
    : [];
  for (const item of validHistory.slice(-6)) {
    const role = item.role === "assistant" ? "model" : "user";
    contents.push({
      role,
      parts: [{ text: item.text.slice(0, 1000) }],
    });
  }
  contents.push({
    role: "user",
    parts: [{ text: userMessage }],
  });

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.gemini.model
  )}:generateContent`;

  const requestGemini = async (scriptDirective) => {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.gemini.apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: `${SYSTEM_INSTRUCTION}\n\n${scriptDirective}` }],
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

    return (
      data?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("\n")
        .trim() || ""
    );
  };

  const userLanguage = resolveConversationLanguage(userMessage, validHistory);
  let rawReply = await requestGemini(buildLanguageDirective(userLanguage));

  if (!replyMatchesLanguage(rawReply, userLanguage)) {
    try {
      const retriedReply = await requestGemini(
        buildLanguageDirective(userLanguage, true)
      );
      if (retriedReply) {
        const retryMatches = replyMatchesLanguage(retriedReply, userLanguage);
        const retryImproves =
          languageFitScore(retriedReply, userLanguage) >
          languageFitScore(rawReply, userLanguage);
        if (retryMatches || retryImproves) {
          rawReply = retriedReply;
        }
      }
    } catch {
      // Keep the first reply if the corrective retry fails.
    }
  }

  const reply =
    normalizeReply(rawReply) ||
    "I could not generate a response right now. Please try rephrasing your question or consult a healthcare professional.";

  return {
    configured: true,
    reply,
  };
};

module.exports = {
  askBloodDonationAI,
  SYSTEM_INSTRUCTION,
  BENGALI_SCRIPT_RE,
  detectUserLanguage,
  isShortFollowUp,
  resolveConversationLanguage,
  normalizeReply,
  replyMatchesLanguage,
  languageFitScore,
  buildLanguageDirective,
};
