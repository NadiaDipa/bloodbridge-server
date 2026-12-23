const { afterEach, describe, test } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const env = require("../config/env");
const User = require("../models/User");
const { login } = require("../controllers/authController");
const { protect, requireActive, authorize } = require("../middleware/auth");
const { errorHandler } = require("../middleware/errorHandler");
const { createAppError } = require("../utils/validators");
const {
  ACCOUNT_BLOCKED_CODE,
  ACCOUNT_BLOCKED_MESSAGE,
} = require("../utils/constants");

const originalFindOne = User.findOne;
const originalFindById = User.findById;
const originalCompare = bcrypt.compare;
const originalJwtSecret = env.jwtSecret;

const TEST_JWT_SECRET = "bloodbridge-blocked-account-test-secret-key";
const USER_ID = "64b000000000000000000010";

afterEach(() => {
  User.findOne = originalFindOne;
  User.findById = originalFindById;
  bcrypt.compare = originalCompare;
  env.jwtSecret = originalJwtSecret;
});

const makeUser = (overrides = {}) => ({
  _id: USER_ID,
  name: "Test Donor",
  email: "donor@example.com",
  role: "donor",
  status: "active",
  passwordHash: "hashed-password",
  toJSON() {
    return {
      _id: this._id,
      name: this.name,
      email: this.email,
      role: this.role,
      status: this.status,
    };
  },
  ...overrides,
});

const createRes = () => {
  const state = {
    statusCode: 200,
    body: undefined,
    cookies: [],
    clearedCookies: [],
    headers: [],
  };
  const res = {
    get statusCode() {
      return state.statusCode;
    },
    status(code) {
      state.statusCode = code;
      return res;
    },
    json(body) {
      state.body = body;
      return res;
    },
    cookie(...args) {
      state.cookies.push(args);
      return res;
    },
    clearCookie(...args) {
      state.clearedCookies.push(args);
      return res;
    },
    set(...args) {
      state.headers.push(args);
      return res;
    },
  };
  return { res, state };
};

const runLogin = async ({ user = null, compareResult = true } = {}) => {
  env.jwtSecret = TEST_JWT_SECRET;
  User.findOne = () => ({
    select: async () => user,
  });
  bcrypt.compare = async () => compareResult;
  const { res, state } = createRes();
  let nextError;
  await login(
    { body: { email: "donor@example.com", password: "secret123" } },
    res,
    (err) => {
      nextError = err;
    }
  );
  return { nextError, state };
};

describe("blocked account login handling", () => {
  test("rejects correct credentials for a blocked account with a clear message and error code", async () => {
    const blockedUser = makeUser({ status: "blocked" });
    const { nextError, state } = await runLogin({
      user: blockedUser,
      compareResult: true,
    });

    assert.ok(nextError);
    assert.equal(nextError.statusCode, 403);
    assert.equal(nextError.message, ACCOUNT_BLOCKED_MESSAGE);
    assert.equal(nextError.code, ACCOUNT_BLOCKED_CODE);
    assert.equal(state.clearedCookies.length, 1);
    assert.equal(state.cookies.length, 0);
    assert.equal(state.body, undefined);
  });

  test("keeps wrong-password responses generic even for a blocked account", async () => {
    const blockedUser = makeUser({ status: "blocked" });
    const { nextError, state } = await runLogin({
      user: blockedUser,
      compareResult: false,
    });

    assert.ok(nextError);
    assert.equal(nextError.statusCode, 401);
    assert.equal(nextError.message, "Invalid email or password.");
    assert.equal(nextError.code, undefined);
    assert.equal(state.clearedCookies.length, 0);
    assert.equal(state.cookies.length, 0);
  });

  test("returns the same generic response for an unknown email", async () => {
    const { nextError, state } = await runLogin({ user: null });

    assert.ok(nextError);
    assert.equal(nextError.statusCode, 401);
    assert.equal(nextError.message, "Invalid email or password.");
    assert.equal(nextError.code, undefined);
    assert.equal(state.cookies.length, 0);
  });

  test("still logs in active accounts normally", async () => {
    const activeUser = makeUser({ status: "active" });
    const { nextError, state } = await runLogin({
      user: activeUser,
      compareResult: true,
    });

    assert.equal(nextError, undefined);
    assert.equal(state.statusCode, 200);
    assert.equal(state.body.success, true);
    assert.equal(typeof state.body.token, "string");
    assert.equal(state.body.user.email, activeUser.email);
    assert.equal(state.body.user.status, "active");
    assert.equal(state.cookies.length, 1);
    assert.equal(state.clearedCookies.length, 0);
  });
});

const runProtect = async ({ user, token } = {}) => {
  env.jwtSecret = TEST_JWT_SECRET;
  User.findById = async (id) => {
    assert.equal(id, USER_ID);
    return user;
  };
  const authToken =
    token ??
    jwt.sign(
      { sub: USER_ID, email: "donor@example.com", role: "donor" },
      TEST_JWT_SECRET,
      { expiresIn: "1h", issuer: "bloodbridge" }
    );
  const req = {
    headers: { authorization: `Bearer ${authToken}` },
    cookies: {},
  };
  const { res, state } = createRes();
  let nextArgs = null;
  await protect(req, res, (...args) => {
    nextArgs = args;
  });
  return { req, state, nextArgs };
};

describe("protect middleware blocked-account enforcement", () => {
  test("rejects protected requests from an already-logged-in blocked account", async () => {
    const { req, state, nextArgs } = await runProtect({
      user: makeUser({ status: "blocked" }),
    });

    assert.equal(nextArgs.length, 1);
    assert.equal(nextArgs[0].statusCode, 403);
    assert.equal(nextArgs[0].message, ACCOUNT_BLOCKED_MESSAGE);
    assert.equal(nextArgs[0].code, ACCOUNT_BLOCKED_CODE);
    assert.equal(state.clearedCookies.length, 1);
    assert.equal(req.user, undefined);
  });

  test("allows active accounts and attaches the user", async () => {
    const activeUser = makeUser({ status: "active" });
    const { req, state, nextArgs } = await runProtect({ user: activeUser });

    assert.deepEqual(nextArgs, []);
    assert.equal(req.user, activeUser);
    assert.equal(state.clearedCookies.length, 0);
  });

  test("keeps auth failures for missing or invalid tokens unchanged", async () => {
    const missingReq = { headers: {}, cookies: {} };
    const missing = createRes();
    let missingArgs = null;
    await protect(missingReq, missing.res, (...args) => {
      missingArgs = args;
    });
    assert.equal(missingArgs[0].statusCode, 401);
    assert.equal(missingArgs[0].code, undefined);

    env.jwtSecret = TEST_JWT_SECRET;
    const invalidReq = {
      headers: { authorization: "Bearer not-a-valid-token" },
      cookies: {},
    };
    const invalid = createRes();
    let invalidArgs = null;
    await protect(invalidReq, invalid.res, (...args) => {
      invalidArgs = args;
    });
    assert.equal(invalidArgs[0].statusCode, 401);
    assert.equal(invalidArgs[0].code, undefined);
  });
});

describe("requireActive middleware blocked code", () => {
  test("returns the same machine-readable blocked response", () => {
    let nextArgs = null;
    requireActive({ user: { status: "blocked" } }, {}, (...args) => {
      nextArgs = args;
    });

    assert.equal(nextArgs.length, 1);
    assert.equal(nextArgs[0].statusCode, 403);
    assert.equal(nextArgs[0].message, ACCOUNT_BLOCKED_MESSAGE);
    assert.equal(nextArgs[0].code, ACCOUNT_BLOCKED_CODE);
  });
});

describe("authorize middleware unrelated 403 handling", () => {
  test("rejects unauthorized roles with 403 and no ACCOUNT_BLOCKED code", () => {
    let nextArgs = null;
    authorize("admin")(
      { user: { _id: USER_ID, role: "donor", status: "active" } },
      {},
      (...args) => {
        nextArgs = args;
      }
    );

    assert.equal(nextArgs.length, 1);
    assert.equal(nextArgs[0].statusCode, 403);
    assert.equal(nextArgs[0].code, undefined);
    assert.equal(
      nextArgs[0].message,
      "You do not have permission to perform this action."
    );
  });
});

describe("error handler response codes", () => {
  const runErrorHandler = (err) => {
    let statusCode = null;
    let body = null;
    const res = {
      status(code) {
        statusCode = code;
        return res;
      },
      json(payload) {
        body = payload;
        return res;
      },
    };
    errorHandler(err, {}, res, () => {});
    return { statusCode, body };
  };

  test("serializes string application error codes without leaking numeric driver codes", () => {
    const blocked = runErrorHandler(
      createAppError(
        ACCOUNT_BLOCKED_MESSAGE,
        403,
        undefined,
        ACCOUNT_BLOCKED_CODE
      )
    );
    assert.equal(blocked.statusCode, 403);
    assert.equal(blocked.body.code, ACCOUNT_BLOCKED_CODE);
    assert.equal(blocked.body.message, ACCOUNT_BLOCKED_MESSAGE);

    const permission = runErrorHandler(
      createAppError(
        "You do not have permission to perform this action.",
        403
      )
    );
    assert.equal(permission.statusCode, 403);
    assert.equal(permission.body.code, undefined);

    const duplicate = Object.assign(
      new Error("E11000 duplicate key error"),
      { code: 11000, keyPattern: { email: 1 } }
    );
    const duplicateResult = runErrorHandler(duplicate);
    assert.equal(duplicateResult.statusCode, 409);
    assert.equal(duplicateResult.body.code, undefined);
  });
});
