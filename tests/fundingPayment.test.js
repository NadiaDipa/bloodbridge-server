process.env.NODE_ENV = "test";
process.env.CLIENT_URL = "https://client.example.test";

const { afterEach, describe, test } = require("node:test");
const assert = require("node:assert/strict");

const sslcommerz = require("../utils/sslcommerz");

let validateImpl = async () => {
  throw new Error("validatePaymentTransaction stub not configured");
};
const validateCalls = [];
sslcommerz.validatePaymentTransaction = async (valId) => {
  validateCalls.push(valId);
  return validateImpl(valId);
};

const Funding = require("../models/Funding");
const {
  getFundingStatus,
  verifyAndFinalizePayment,
  handleSuccess,
  handleFail,
  handleCancel,
  handleIpn,
} = require("../controllers/fundingController");

const originalFindOne = Funding.findOne;
const originalFindOneAndUpdate = Funding.findOneAndUpdate;

afterEach(() => {
  Funding.findOne = originalFindOne;
  Funding.findOneAndUpdate = originalFindOneAndUpdate;
  validateCalls.length = 0;
});

const OWNER_ID = "64b000000000000000000010";
const OTHER_ID = "64b000000000000000000011";
const FUNDING_ID = "64b000000000000000000012";

const makeFunding = (overrides = {}) => {
  const funding = {
    _id: FUNDING_ID,
    user: OWNER_ID,
    transactionId: "BB-TEST-1",
    amount: 500,
    currency: "BDT",
    status: "initiated",
    donorName: "Test Donor",
    valId: null,
    bankTranId: null,
    cardType: null,
    paidAt: null,
    gatewayResponse: null,
    saveCalls: 0,
    async save() {
      this.saveCalls += 1;
      return this;
    },
    toObject() {
      return {
        _id: this._id,
        user: this.user,
        transactionId: this.transactionId,
        amount: this.amount,
        currency: this.currency,
        status: this.status,
        donorName: this.donorName,
        paidAt: this.paidAt,
      };
    },
    ...overrides,
  };
  return funding;
};

const stubFindOneSequence = (results) => {
  const calls = [];
  Funding.findOne = async (filter) => {
    calls.push(filter);
    const next = results[calls.length - 1];
    return typeof next === "function" ? next(filter) : next;
  };
  return calls;
};

const stubFinalize = (result) => {
  const calls = [];
  Funding.findOneAndUpdate = async (filter, update, options) => {
    calls.push({ filter, update, options });
    return result;
  };
  return calls;
};

describe("verifyAndFinalizePayment", () => {
  test("rejects missing callback parameters before touching the database", async () => {
    const findCalls = stubFindOneSequence([]);
    const updateCalls = stubFinalize(null);

    const result = await verifyAndFinalizePayment({ tran_id: "BB-TEST-1" });

    assert.deepEqual(result, {
      ok: false,
      reason: "missing_params",
      tranId: "BB-TEST-1",
    });
    assert.equal(findCalls.length, 0);
    assert.equal(updateCalls.length, 0);
    assert.equal(validateCalls.length, 0);
  });

  test("returns transaction_not_found for unknown transactions", async () => {
    stubFindOneSequence([null]);
    const updateCalls = stubFinalize(null);

    const result = await verifyAndFinalizePayment({
      tran_id: "BB-MISSING",
      val_id: "VAL-1",
    });

    assert.deepEqual(result, {
      ok: false,
      reason: "transaction_not_found",
      tranId: "BB-MISSING",
    });
    assert.equal(updateCalls.length, 0);
  });

  test("treats already verified transactions as an idempotent success", async () => {
    const funding = makeFunding({ status: "verified" });
    const findCalls = stubFindOneSequence([funding]);
    const updateCalls = stubFinalize(null);

    const result = await verifyAndFinalizePayment({
      tran_id: "BB-TEST-1",
      val_id: "VAL-1",
    });

    assert.deepEqual(result, {
      ok: true,
      alreadyVerified: true,
      tranId: "BB-TEST-1",
    });
    assert.equal(findCalls.length, 1);
    assert.equal(funding.saveCalls, 0);
    assert.equal(updateCalls.length, 0);
    assert.equal(validateCalls.length, 0);
  });

  test("rejects a validation id already reused by another transaction", async () => {
    const funding = makeFunding();
    const findCalls = stubFindOneSequence([
      funding,
      { _id: "64b000000000000000000099", valId: "VAL-DUP" },
    ]);
    const updateCalls = stubFinalize(null);

    const result = await verifyAndFinalizePayment({
      tran_id: "BB-TEST-1",
      val_id: "VAL-DUP",
    });

    assert.deepEqual(result, {
      ok: false,
      reason: "duplicate_validation_id",
      tranId: "BB-TEST-1",
    });
    assert.deepEqual(findCalls[1], {
      valId: "VAL-DUP",
      _id: { $ne: FUNDING_ID },
    });
    assert.equal(updateCalls.length, 0);
    assert.equal(validateCalls.length, 0);
  });

  test("marks the funding failed when gateway verification mismatches", async () => {
    const cases = [
      {
        label: "invalid gateway status",
        validation: { status: "INVALID", amount: 500, tran_id: "BB-TEST-1" },
      },
      {
        label: "amount mismatch",
        validation: { status: "VALID", amount: 499, tran_id: "BB-TEST-1" },
      },
      {
        label: "transaction id mismatch",
        validation: { status: "VALID", amount: 500, tran_id: "BB-OTHER" },
      },
    ];

    for (const { label, validation } of cases) {
      validateCalls.length = 0;
      const funding = makeFunding();
      stubFindOneSequence([funding, null]);
      const updateCalls = stubFinalize(null);
      validateImpl = async () => validation;

      const result = await verifyAndFinalizePayment({
        tran_id: "BB-TEST-1",
        val_id: "VAL-1",
      });

      assert.deepEqual(
        result,
        { ok: false, reason: "verification_failed", tranId: "BB-TEST-1" },
        label
      );
      assert.equal(funding.status, "failed", label);
      assert.equal(funding.saveCalls, 1, label);
      assert.equal(funding.gatewayResponse, validation, label);
      assert.equal(updateCalls.length, 0, label);
    }
  });

  test("finalizes a valid transaction atomically with gateway metadata", async () => {
    const funding = makeFunding();
    stubFindOneSequence([funding, null]);
    const validation = {
      status: "VALID",
      amount: "500.00",
      tran_id: "BB-TEST-1",
      bank_tran_id: "BANK-123",
      card_type: "BKASH-BKash",
    };
    validateImpl = async () => validation;
    const finalized = { ...funding, status: "verified", valId: "VAL-1" };
    const updateCalls = stubFinalize(finalized);

    const result = await verifyAndFinalizePayment({
      tran_id: "BB-TEST-1",
      val_id: "VAL-1",
    });

    assert.deepEqual(result, { ok: true, tranId: "BB-TEST-1" });
    assert.deepEqual(validateCalls, ["VAL-1"]);
    assert.equal(updateCalls.length, 1);
    assert.deepEqual(updateCalls[0].filter, {
      _id: FUNDING_ID,
      status: { $ne: "verified" },
    });
    const set = updateCalls[0].update.$set;
    assert.equal(set.status, "verified");
    assert.equal(set.valId, "VAL-1");
    assert.equal(set.bankTranId, "BANK-123");
    assert.equal(set.cardType, "BKASH-BKash");
    assert.ok(set.paidAt instanceof Date);
    assert.equal(set.gatewayResponse, validation);
    assert.deepEqual(updateCalls[0].options, { new: true });
  });

  test("reports failure when the atomic finalize loses a race", async () => {
    const funding = makeFunding();
    stubFindOneSequence([funding, null]);
    validateImpl = async () => ({
      status: "VALID",
      amount: 500,
      tran_id: "BB-TEST-1",
    });
    stubFinalize(null);

    const result = await verifyAndFinalizePayment({
      tran_id: "BB-TEST-1",
      val_id: "VAL-2",
    });

    assert.deepEqual(result, { ok: false, tranId: "BB-TEST-1" });
  });
});

describe("payment callback handlers", () => {
  const makeRes = () => ({
    redirects: [],
    jsonBody: undefined,
    statusCode: 200,
    redirect(status, url) {
      this.redirects.push({ status, url });
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.jsonBody = body;
      return this;
    },
  });

  test("handleSuccess redirects to the frontend with a safe failure reason", async () => {
    stubFindOneSequence([]);
    const res = makeRes();

    await handleSuccess({ query: { tran_id: "BB-TEST-1" }, body: {} }, res);

    assert.equal(res.redirects.length, 1);
    assert.equal(res.redirects[0].status, 303);
    const url = new URL(res.redirects[0].url);
    assert.equal(url.origin, "https://client.example.test");
    assert.equal(url.pathname, "/funding");
    assert.equal(url.searchParams.get("payment"), "failed");
    assert.equal(url.searchParams.get("tran_id"), "BB-TEST-1");
    assert.equal(url.searchParams.get("reason"), "missing_params");
  });

  test("handleSuccess redirects with success for a verified transaction", async () => {
    const funding = makeFunding();
    stubFindOneSequence([funding, null]);
    validateImpl = async () => ({
      status: "VALID",
      amount: 500,
      tran_id: "BB-TEST-1",
      bank_tran_id: "BANK-1",
      card_type: "CARD",
    });
    stubFinalize({ ...funding, status: "verified" });
    const res = makeRes();

    await handleSuccess(
      { query: {}, body: { tran_id: "BB-TEST-1", val_id: "VAL-9" } },
      res
    );

    const url = new URL(res.redirects[0].url);
    assert.equal(url.searchParams.get("payment"), "success");
    assert.equal(url.searchParams.get("tran_id"), "BB-TEST-1");
    assert.equal(url.searchParams.get("reason"), null);
  });

  test("handleFail and handleCancel redirect without touching DB when tran_id is absent", async () => {
    let findOneAndUpdateCalled = false;
    Funding.findOneAndUpdate = async () => {
      findOneAndUpdateCalled = true;
      return null;
    };

    const failRes = makeRes();
    await handleFail({ query: {}, body: {} }, failRes);
    assert.equal(failRes.redirects[0].status, 303);
    assert.equal(
      new URL(failRes.redirects[0].url).searchParams.get("payment"),
      "failed"
    );

    const cancelRes = makeRes();
    await handleCancel({ query: {}, body: {} }, cancelRes);
    assert.equal(cancelRes.redirects[0].status, 303);
    assert.equal(
      new URL(cancelRes.redirects[0].url).searchParams.get("payment"),
      "canceled"
    );

    assert.equal(findOneAndUpdateCalled, false);
  });

  test("handleIpn returns 200 for verified callbacks and 400 for failed ones", async () => {
    const funding = makeFunding();
    stubFindOneSequence([funding, null]);
    validateImpl = async () => ({
      status: "VALID",
      amount: 500,
      tran_id: "BB-TEST-1",
    });
    stubFinalize({ ...funding, status: "verified" });
    const okRes = makeRes();
    await handleIpn(
      { query: {}, body: { tran_id: "BB-TEST-1", val_id: "VAL-1" } },
      okRes
    );
    assert.equal(okRes.statusCode, 200);
    assert.deepEqual(okRes.jsonBody, {
      success: true,
      transactionId: "BB-TEST-1",
    });

    stubFindOneSequence([]);
    const badRes = makeRes();
    await handleIpn({ query: {}, body: { tran_id: "BB-TEST-1" } }, badRes);
    assert.equal(badRes.statusCode, 400);
    assert.deepEqual(badRes.jsonBody, {
      success: false,
      transactionId: "BB-TEST-1",
    });
  });
});

describe("getFundingStatus ownership", () => {
  const runStatus = async ({ funding, user, transactionId = "BB-TEST-1" }) => {
    const calls = [];
    Funding.findOne = (filter) => {
      calls.push(filter);
      return {
        select(fields) {
          calls.push({ select: fields });
          return Promise.resolve(funding);
        },
      };
    };

    let nextError;
    let responseBody;
    const res = {
      json(body) {
        responseBody = body;
        return this;
      },
    };
    const next = (err) => {
      nextError = err;
    };

    await getFundingStatus(
      { params: { transactionId }, user },
      res,
      next
    );
    return { nextError, responseBody, calls };
  };

  test("lets the owning donor read their transaction without exposing user field", async () => {
    const funding = makeFunding();
    const { nextError, responseBody, calls } = await runStatus({
      funding,
      user: { _id: OWNER_ID, role: "donor" },
    });

    assert.equal(nextError, undefined);
    assert.equal(responseBody.success, true);
    assert.equal(responseBody.funding.transactionId, "BB-TEST-1");
    assert.equal("user" in responseBody.funding, false);
    assert.ok(
      calls.some((call) => call.select && call.select.includes("user")),
      "user field must be selected for the ownership check"
    );
    assert.equal(validateCalls.length, 0);
  });

  test("lets an admin read any transaction", async () => {
    const funding = makeFunding();
    const { nextError, responseBody } = await runStatus({
      funding,
      user: { _id: OTHER_ID, role: "admin" },
    });

    assert.equal(nextError, undefined);
    assert.equal(responseBody.success, true);
    assert.equal(responseBody.funding.transactionId, "BB-TEST-1");
  });

  test("hides another donor's transaction with 404", async () => {
    const funding = makeFunding();
    const { nextError, responseBody } = await runStatus({
      funding,
      user: { _id: OTHER_ID, role: "donor" },
    });

    assert.equal(responseBody, undefined);
    assert.equal(nextError.statusCode, 404);
    assert.equal(nextError.message, "Transaction not found.");
  });

  test("returns 404 for unknown transactions", async () => {
    const { nextError } = await runStatus({
      funding: null,
      user: { _id: OWNER_ID, role: "donor" },
    });

    assert.equal(nextError.statusCode, 404);
    assert.equal(nextError.message, "Transaction not found.");
  });
});
