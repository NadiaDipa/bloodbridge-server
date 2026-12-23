const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const envPath = path.resolve(__dirname, "../config/env.js");

const loadEnv = (overrides = {}) => {
  const script = `const env = require(${JSON.stringify(
    envPath
  )}); console.log(JSON.stringify({ serverUrl: env.serverUrl, clientUrls: env.clientUrls, primaryClientUrl: env.primaryClientUrl, model: env.gemini.model }));`;
  const output = execFileSync(process.execPath, ["-e", script], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: "",
      SERVER_URL: "",
      VERCEL_PROJECT_PRODUCTION_URL: "",
      VERCEL_URL: "",
      CLIENT_URL: "",
      GEMINI_MODEL: "",
      ...overrides,
    },
    encoding: "utf8",
  });
  return JSON.parse(output.trim());
};

describe("serverUrl resolution", () => {
  test("prefers an explicit SERVER_URL and trims trailing slashes", () => {
    const result = loadEnv({
      SERVER_URL: "https://api.example.test/",
      VERCEL_PROJECT_PRODUCTION_URL: "bloodbridge-server.vercel.app",
      VERCEL_URL: "preview.vercel.app",
    });
    assert.equal(result.serverUrl, "https://api.example.test");
  });

  test("falls back to VERCEL_PROJECT_PRODUCTION_URL when SERVER_URL is missing", () => {
    const result = loadEnv({
      VERCEL_PROJECT_PRODUCTION_URL: "bloodbridge-server-gamma.vercel.app",
      VERCEL_URL: "preview-123.vercel.app",
    });
    assert.equal(result.serverUrl, "https://bloodbridge-server-gamma.vercel.app");
  });

  test("falls back to VERCEL_URL when the production URL is not provided", () => {
    const result = loadEnv({ VERCEL_URL: "preview-123.vercel.app" });
    assert.equal(result.serverUrl, "https://preview-123.vercel.app");
  });

  test("does not double-prefix a Vercel URL that already includes a scheme", () => {
    const result = loadEnv({ VERCEL_URL: "https://preview.example.test/" });
    assert.equal(result.serverUrl, "https://preview.example.test");
  });

  test("keeps the localhost fallback outside Vercel and respects PORT", () => {
    assert.equal(loadEnv({}).serverUrl, "http://localhost:5000");
    assert.equal(loadEnv({ PORT: "5055" }).serverUrl, "http://localhost:5055");
  });
});

describe("CLIENT_URL parsing", () => {
  test("splits comma-separated origins, trims trailing slashes, and picks the first as primary", () => {
    const result = loadEnv({
      CLIENT_URL: "https://app.example.test/, https://www.example.test/",
    });
    assert.deepEqual(result.clientUrls, [
      "https://app.example.test",
      "https://www.example.test",
    ]);
    assert.equal(result.primaryClientUrl, "https://app.example.test");
  });
});
