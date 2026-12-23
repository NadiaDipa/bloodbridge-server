const { afterEach, describe, test } = require("node:test");
const assert = require("node:assert/strict");

const env = require("../config/env");
const {
  askBloodDonationAI,
  SYSTEM_INSTRUCTION,
  detectUserLanguage,
  isShortFollowUp,
  resolveConversationLanguage,
  normalizeReply,
  replyMatchesLanguage,
} = require("../utils/chatbot");

const originalApiKey = env.gemini.apiKey;
const originalModel = env.gemini.model;
const originalFetch = global.fetch;

afterEach(() => {
  env.gemini.apiKey = originalApiKey;
  env.gemini.model = originalModel;
  global.fetch = originalFetch;
});

const geminiResponse = (text) => ({
  ok: true,
  async json() {
    return { candidates: [{ content: { parts: [{ text }] } }] };
  },
});

describe("chatbot language detection", () => {
  test("detects Bengali script, Banglish, English, and unknown Latin input", () => {
    assert.equal(detectUserLanguage("আমি রক্ত দিতে চাই"), "bengali");
    assert.equal(detectUserLanguage("ami rokto dite chai"), "banglish");
    assert.equal(detectUserLanguage("Can I donate blood?"), "english");
    assert.equal(detectUserLanguage("hmm"), "latin");
  });

  test("validates reply script against the detected language", () => {
    assert.equal(replyMatchesLanguage("হ্যাঁ, অবশ্যই।", "bengali"), true);
    assert.equal(replyMatchesLanguage("Haan, apni ki jante chaccho?", "bengali"), false);

    assert.equal(replyMatchesLanguage("Haan, apni ki jante chaccho?", "banglish"), true);
    assert.equal(replyMatchesLanguage("হ্যাঁ আপনি জানতে পারেন", "banglish"), false);
    assert.equal(replyMatchesLanguage("Yes, you can ask.", "banglish"), false);

    assert.equal(replyMatchesLanguage("Yes, you can ask.", "english"), true);
    assert.equal(replyMatchesLanguage("Haan, apni jante paren.", "english"), false);
    assert.equal(replyMatchesLanguage("হ্যাঁ", "english"), false);

    assert.equal(replyMatchesLanguage("Okay", "latin"), true);
    assert.equal(replyMatchesLanguage("ঠিক আছে", "latin"), false);
  });
});

describe("chatbot conversation language resolution", () => {
  test("detects the starting language for Bengali, English, and Banglish questions", () => {
    assert.equal(resolveConversationLanguage("রক্ত দিতে কী কী লাগে?"), "bengali");
    assert.equal(
      resolveConversationLanguage("What should I do before donating blood?"),
      "english"
    );
    assert.equal(
      resolveConversationLanguage("rokto dite ki ki lage?"),
      "banglish"
    );
  });

  test("inherits the ongoing conversation language for short follow-ups", () => {
    assert.equal(isShortFollowUp("haan"), true);
    assert.equal(isShortFollowUp("why?"), true);
    assert.equal(isShortFollowUp("tell me more"), true);
    assert.equal(isShortFollowUp("kivabe?"), false);

    assert.equal(
      detectUserLanguage("haan", [
        { role: "user", text: "আমি রক্ত দিতে চাই" },
        { role: "assistant", text: "চমৎকার! আপনার রক্তের গ্রুপ কী?" },
      ]),
      "bengali"
    );
    assert.equal(
      resolveConversationLanguage("haan", [
        { role: "user", text: "ami rokto dite chai" },
        { role: "assistant", text: "Onek bhalo! Apnar blood group ki?" },
      ]),
      "banglish"
    );
    assert.equal(
      resolveConversationLanguage("why?", [
        { role: "user", text: "Can I donate blood?" },
        { role: "assistant", text: "You may be able to after screening." },
      ]),
      "english"
    );
    assert.equal(
      resolveConversationLanguage("hmm", [
        { role: "user", text: "রক্ত দেওয়ার নিয়ম কী?" },
        { role: "assistant", text: "সাধারণ নিয়মগুলো হলো..." },
      ]),
      "bengali"
    );
  });

  test("honors a clear language switch in a new full message", () => {
    const bengaliHistory = [
      { role: "user", text: "আমি রক্ত দিতে চাই" },
      { role: "assistant", text: "আপনার রক্তের গ্রুপ কী?" },
    ];
    const banglishHistory = [
      { role: "user", text: "ami rokto dite chai" },
      { role: "assistant", text: "Apnar blood group ki?" },
    ];

    assert.equal(
      resolveConversationLanguage("Can I donate blood?", bengaliHistory),
      "english"
    );
    assert.equal(
      resolveConversationLanguage("রক্ত দিতে কী কী লাগে?", banglishHistory),
      "bengali"
    );
    assert.equal(
      resolveConversationLanguage("rokto dite ki ki lage?", [
        { role: "user", text: "Can I donate blood?" },
      ]),
      "banglish"
    );
  });
});

describe("normalizeReply", () => {
  test("joins wrapped lines with spaces instead of concatenating words", () => {
    assert.equal(normalizeReply("hello\nworld"), "hello world");
    assert.equal(
      normalizeReply("first line\nsecond line\n\nthird paragraph"),
      "first line second line\n\nthird paragraph"
    );
  });

  test("keeps bullet lines and strips empty lines", () => {
    assert.equal(
      normalizeReply("Steps:\n- Eat well\n- Drink water\n\n\n  \nDone"),
      "Steps:\n- Eat well\n- Drink water\n\nDone"
    );
  });

  test("replaces Bengali-regional jol wording with pani", () => {
    assert.equal(
      normalizeReply("Drink jol and joler benefits. Jol is good."),
      "Drink pani and panir benefits. Pani is good."
    );
  });
});

describe("system instruction", () => {
  test("includes empathetic complaint handling and honest platform limits", () => {
    assert.match(SYSTEM_INSTRUCTION, /COMPLAINTS, FRUSTRATION, AND PLATFORM LIMITATIONS/);
    assert.match(SYSTEM_INSTRUCTION, /acknowledge their feeling briefly and empathetically/i);
    assert.match(SYSTEM_INSTRUCTION, /Never sound defensive, dismissive, or robotic/i);
    assert.match(SYSTEM_INSTRUCTION, /connection\/listing platform/i);
    assert.match(SYSTEM_INSTRUCTION, /cannot guarantee that a donor will be available/i);
    assert.match(SYSTEM_INSTRUCTION, /Never promise/i);
    assert.match(SYSTEM_INSTRUCTION, /transaction ID/i);
    assert.match(SYSTEM_INSTRUCTION, /Never ask for passwords, PINs, or OTPs/i);
    assert.match(SYSTEM_INSTRUCTION, /Bengali, Banglish, or English/);
  });

  test("retains safety and language rules", () => {
    assert.match(SYSTEM_INSTRUCTION, /NEVER diagnose medical conditions/i);
    assert.match(SYSTEM_INSTRUCTION, /STRICT SCRIPT RULE/i);
    assert.match(SYSTEM_INSTRUCTION, /under 18/i);
    assert.match(SYSTEM_INSTRUCTION, /Do not invent specific donors/i);
  });

  test("keeps answers focused on blood donation and defers personal medical concerns", () => {
    assert.match(SYSTEM_INSTRUCTION, /RELEVANCE AND PERSONAL MEDICAL CONCERNS/);
    assert.match(SYSTEM_INSTRUCTION, /Stay strictly within blood donation topics/i);
    assert.match(SYSTEM_INSTRUCTION, /unrelated topic/i);
    assert.match(SYSTEM_INSTRUCTION, /do not diagnose, do not give medical advice/i);
    assert.match(SYSTEM_INSTRUCTION, /qualified healthcare professional or the blood bank physician/i);
    assert.match(SYSTEM_INSTRUCTION, /Do not invent medical facts, numbers, or unsafe advice/i);
    assert.match(SYSTEM_INSTRUCTION, /eligibility guidelines, preparation, the donation process, aftercare/i);
  });
});

describe("askBloodDonationAI", () => {
  test("fails gracefully when no Gemini API key is configured", async () => {
    env.gemini.apiKey = "";
    let fetchCalled = false;
    global.fetch = async () => {
      fetchCalled = true;
      throw new Error("fetch should not be called");
    };

    const result = await askBloodDonationAI("ami rokto dite chai");

    assert.equal(result.configured, false);
    assert.match(result.reply, /currently unavailable/i);
    assert.equal(fetchCalled, false);
  });

  test("retries once with a correction directive when the reply uses the wrong language", async () => {
    env.gemini.apiKey = "test-key";
    env.gemini.model = "test-model";
    const requests = [];
    const replies = [
      "হ্যাঁ, আপনি রক্ত দিতে পারবেন।",
      "Haan, apni ki prothom bar donate korben?",
    ];
    global.fetch = async (url, options) => {
      requests.push({ url, body: JSON.parse(options.body), headers: options.headers });
      return geminiResponse(replies[requests.length - 1]);
    };

    const result = await askBloodDonationAI("ami rokto dite chai");

    assert.equal(result.configured, true);
    assert.equal(result.reply, "Haan, apni ki prothom bar donate korben?");
    assert.equal(requests.length, 2);
    assert.match(requests[0].url, /\/models\/test-model:generateContent$/);
    assert.equal(requests[0].headers["x-goog-api-key"], "test-key");

    const firstSystemPrompt = requests[0].body.system_instruction.parts[0].text;
    const retrySystemPrompt = requests[1].body.system_instruction.parts[0].text;
    assert.match(firstSystemPrompt, /The user wrote in Banglish/);
    assert.match(retrySystemPrompt, /IMPORTANT CORRECTION/);
    assert.match(retrySystemPrompt, /ONLY Latin\/English letters/);

    const lastContent = requests[0].body.contents.at(-1);
    assert.equal(lastContent.role, "user");
    assert.equal(lastContent.parts[0].text, "ami rokto dite chai");
  });

  test("answers Bengali questions in Bengali with the Bengali directive", async () => {
    env.gemini.apiKey = "test-key";
    const requests = [];
    const bengaliReply =
      "হ্যাঁ, সাধারণত সুস্থ প্রাপ্তবয়স্করা রক্ত দিতে পারেন। বিস্তারিত যোগ্যতা জানতে রক্ত ব্যাংকের চিকিৎসকের পরামর্শ নিন।";
    global.fetch = async (_url, options) => {
      requests.push(JSON.parse(options.body));
      return geminiResponse(bengaliReply);
    };

    const result = await askBloodDonationAI("রক্ত দিতে কী কী লাগে?");

    assert.equal(result.configured, true);
    assert.equal(result.reply, bengaliReply);
    assert.equal(requests.length, 1);
    assert.match(
      requests[0].system_instruction.parts[0].text,
      /The user wrote in Bengali script\. Reply naturally in Bengali script/
    );
    assert.equal(
      requests[0].contents.at(-1).parts[0].text,
      "রক্ত দিতে কী কী লাগে?"
    );
  });

  test("answers English questions in English with the English directive", async () => {
    env.gemini.apiKey = "test-key";
    const requests = [];
    const englishReply =
      "Most healthy adults can donate blood after a simple screening. Please consult a qualified healthcare professional for personal medical concerns.";
    global.fetch = async (_url, options) => {
      requests.push(JSON.parse(options.body));
      return geminiResponse(englishReply);
    };

    const result = await askBloodDonationAI(
      "What should I do before donating blood?"
    );

    assert.equal(result.configured, true);
    assert.equal(result.reply, englishReply);
    assert.equal(requests.length, 1);
    assert.match(
      requests[0].system_instruction.parts[0].text,
      /The user wrote in English\. Reply naturally in English only/
    );
  });

  test("answers Banglish questions naturally in Banglish with the Banglish directive", async () => {
    env.gemini.apiKey = "test-key";
    const requests = [];
    const banglishReply =
      "Haan, apni generally rokto dite paren jodi sustho thaken. Personal medical concern thakle qualified doctor-er sathe kotha bolun.";
    global.fetch = async (_url, options) => {
      requests.push(JSON.parse(options.body));
      return geminiResponse(banglishReply);
    };

    const result = await askBloodDonationAI("rokto dite ki ki lage?");

    assert.equal(result.configured, true);
    assert.equal(result.reply, banglishReply);
    assert.equal(requests.length, 1);
    const prompt = requests[0].system_instruction.parts[0].text;
    assert.match(prompt, /The user wrote in Banglish/);
    assert.match(prompt, /ONLY Latin\/English letters/);
  });

  test("keeps the conversation language for a Bengali follow-up and preserves history", async () => {
    env.gemini.apiKey = "test-key";
    const requests = [];
    const bengaliReply = "হ্যাঁ, আপনার রক্তের গ্রুপ কী?";
    global.fetch = async (_url, options) => {
      requests.push(JSON.parse(options.body));
      return geminiResponse(bengaliReply);
    };

    const history = [
      { role: "user", text: "আমি রক্ত দিতে চাই" },
      { role: "assistant", text: "চমৎকার! আপনি কি প্রথমবার রক্ত দিচ্ছেন?" },
    ];
    const result = await askBloodDonationAI("haan", history);

    assert.equal(result.reply, bengaliReply);
    assert.equal(requests.length, 1);
    assert.match(
      requests[0].system_instruction.parts[0].text,
      /The user wrote in Bengali script\. Reply naturally in Bengali script/
    );
    assert.doesNotMatch(
      requests[0].system_instruction.parts[0].text,
      /The user wrote in Banglish/
    );
    assert.deepEqual(
      requests[0].contents.map((item) => item.parts[0].text),
      [
        "আমি রক্ত দিতে চাই",
        "চমৎকার! আপনি কি প্রথমবার রক্ত দিচ্ছেন?",
        "haan",
      ]
    );
  });

  test("keeps the conversation language for a Banglish follow-up", async () => {
    env.gemini.apiKey = "test-key";
    const requests = [];
    const banglishReply = "Haan, apnar blood group ki?";
    global.fetch = async (_url, options) => {
      requests.push(JSON.parse(options.body));
      return geminiResponse(banglishReply);
    };

    const history = [
      { role: "user", text: "ami rokto dite chai" },
      { role: "assistant", text: "Onek bhalo! Apnar blood group ki?" },
    ];
    const result = await askBloodDonationAI("haan", history);

    assert.equal(result.reply, banglishReply);
    assert.equal(requests.length, 1);
    assert.match(
      requests[0].system_instruction.parts[0].text,
      /The user wrote in Banglish/
    );
  });

  test("keeps the first reply when the corrective retry fails", async () => {
    env.gemini.apiKey = "test-key";
    let calls = 0;
    global.fetch = async () => {
      calls += 1;
      if (calls === 1) return geminiResponse("Sure, you can donate.");
      throw new Error("network unavailable");
    };

    const result = await askBloodDonationAI("ami rokto dite chai");

    assert.equal(result.configured, true);
    assert.equal(result.reply, "Sure, you can donate.");
    assert.equal(calls, 2);
  });

  test("does not retry when a matching-language reply is returned", async () => {
    env.gemini.apiKey = "test-key";
    let calls = 0;
    global.fetch = async () => {
      calls += 1;
      return geminiResponse(
        "Most healthy adults can donate blood after a simple screening."
      );
    };

    const result = await askBloodDonationAI("Can I donate blood?");

    assert.equal(result.configured, true);
    assert.equal(
      result.reply,
      "Most healthy adults can donate blood after a simple screening."
    );
    assert.equal(calls, 1);
  });

  test("limits history to the last six valid entries and maps assistant messages to model", async () => {
    env.gemini.apiKey = "test-key";
    let sentBody;
    global.fetch = async (_url, options) => {
      sentBody = JSON.parse(options.body);
      return geminiResponse("Yes, that is fine.");
    };

    const history = [
      { role: "user", text: "old-1" },
      { role: "assistant", text: "old-2" },
      { role: "user", text: "keep-3" },
      { role: "assistant", text: "keep-4" },
      { role: "user", text: "keep-5" },
      { role: "assistant", text: "keep-6" },
      { role: "user", text: "keep-7" },
      { role: "assistant", text: "keep-8" },
      { role: "assistant", text: 123 },
      null,
      { role: "user", text: "keep-9" },
      { role: "assistant", text: "keep-10" },
    ];

    await askBloodDonationAI("Can I donate blood?", history);

    assert.equal(sentBody.contents.length, 7);
    assert.deepEqual(
      sentBody.contents.map((item) => item.parts[0].text),
      [
        "keep-5",
        "keep-6",
        "keep-7",
        "keep-8",
        "keep-9",
        "keep-10",
        "Can I donate blood?",
      ]
    );
    assert.equal(sentBody.contents[1].role, "model");
    assert.equal(sentBody.contents[5].role, "model");
    assert.equal(sentBody.contents.at(-1).role, "user");
  });

  test("surfaces Gemini API error messages", async () => {
    env.gemini.apiKey = "test-key";
    global.fetch = async () => ({
      ok: false,
      async json() {
        return { error: { message: "quota exceeded" } };
      },
    });

    await assert.rejects(
      () => askBloodDonationAI("Can I donate blood?"),
      /quota exceeded/
    );
  });
});
