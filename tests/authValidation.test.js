const { afterEach, describe, test } = require("node:test");
const assert = require("node:assert/strict");

const User = require("../models/User");
const { register } = require("../controllers/authController");

const originalFindOne = User.findOne;

afterEach(() => {
  User.findOne = originalFindOne;
});

const validBody = {
  name: "Test Donor",
  email: "donor@example.com",
  password: "secret123",
  confirmPassword: "secret123",
  bloodGroup: "A+",
  district: "Dhaka",
  upazila: "Dhanmondi",
  avatar: "",
  phone: "",
};

const runRegister = async (overrides = {}, existing = null) => {
  let findOneCalls = 0;
  User.findOne = async () => {
    findOneCalls += 1;
    return existing;
  };

  let nextError;
  let responseBody;
  const res = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
  };
  const next = (err) => {
    nextError = err;
  };

  await register({ body: { ...validBody, ...overrides } }, res, next);
  return { nextError, responseBody, statusCode: res.statusCode, findOneCalls };
};

describe("register confirmation validation", () => {
  test("requires confirmPassword to be present", async () => {
    const { nextError, findOneCalls } = await runRegister({ confirmPassword: "" });

    assert.equal(findOneCalls, 0);
    assert.equal(nextError.statusCode, 400);
    assert.equal(nextError.message, "Please confirm your password.");
  });

  test("rejects mismatched passwords before querying the database", async () => {
    const { nextError, findOneCalls } = await runRegister({
      confirmPassword: "different123",
    });

    assert.equal(findOneCalls, 0);
    assert.equal(nextError.statusCode, 400);
    assert.equal(nextError.message, "Passwords do not match.");
  });

  test("still validates password length before confirmation checks", async () => {
    const { nextError, findOneCalls } = await runRegister({
      password: "123",
      confirmPassword: "123",
    });

    assert.equal(findOneCalls, 0);
    assert.equal(nextError.statusCode, 400);
    assert.equal(nextError.message, "Password must be at least 6 characters long.");
  });

  test("rejects duplicate emails with 409 before creating a user", async () => {
    const { nextError, findOneCalls } = await runRegister(
      {},
      { email: validBody.email }
    );

    assert.equal(findOneCalls, 1);
    assert.equal(nextError.statusCode, 409);
    assert.equal(
      nextError.message,
      "An account with this email already exists."
    );
  });
});
