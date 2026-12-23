const { afterEach, describe, test } = require("node:test");
const assert = require("node:assert/strict");

const DonationRequest = require("../models/DonationRequest");
const { requireActive } = require("../middleware/auth");
const {
  isValidStatusTransition,
  updateRequestStatus,
  donateToRequest,
} = require("../controllers/donationRequestController");

const originalFindById = DonationRequest.findById;
const originalFindOneAndUpdate = DonationRequest.findOneAndUpdate;

afterEach(() => {
  DonationRequest.findById = originalFindById;
  DonationRequest.findOneAndUpdate = originalFindOneAndUpdate;
});

const REQUEST_ID = "64b000000000000000000001";
const OWNER_ID = "64b000000000000000000002";
const OTHER_ID = "64b000000000000000000003";

const callController = async (controller, req) => {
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
  await controller(req, res, next);
  return { nextError, responseBody, statusCode: res.statusCode };
};

const runUpdateStatus = async ({ request, user, status, updated, updateCalls = [] }) => {
  DonationRequest.findById = async (id) => {
    assert.equal(id, REQUEST_ID);
    return request;
  };
  DonationRequest.findOneAndUpdate = async (filter, update, options) => {
    updateCalls.push({ filter, update, options });
    return typeof updated === "function" ? updated() : updated;
  };
  const outcome = await callController(updateRequestStatus, {
    params: { id: REQUEST_ID },
    body: { status },
    user,
  });
  return { ...outcome, updateCalls };
};

const runDonate = async ({ request, user, updated, calls = [] }) => {
  DonationRequest.findById = async (id) => {
    assert.equal(id, REQUEST_ID);
    return request;
  };
  DonationRequest.findOneAndUpdate = async (filter, update, options) => {
    calls.push({ filter, update, options });
    return typeof updated === "function" ? updated() : updated;
  };
  const outcome = await callController(donateToRequest, {
    params: { id: REQUEST_ID },
    body: {},
    user,
  });
  return { ...outcome, calls };
};

describe("donation request status rules", () => {
  test("isValidStatusTransition only allows inprogress -> done or canceled", () => {
    assert.equal(isValidStatusTransition("inprogress", "done"), true);
    assert.equal(isValidStatusTransition("inprogress", "canceled"), true);

    for (const [from, to] of [
      ["pending", "inprogress"],
      ["pending", "done"],
      ["pending", "canceled"],
      ["inprogress", "pending"],
      ["inprogress", "inprogress"],
      ["inprogress", "unknown"],
      ["done", "pending"],
      ["done", "inprogress"],
      ["done", "canceled"],
      ["canceled", "pending"],
      ["canceled", "inprogress"],
      ["canceled", "done"],
      [undefined, "done"],
    ]) {
      assert.equal(
        isValidStatusTransition(from, to),
        false,
        `expected ${from} -> ${to} to be rejected`
      );
    }
  });

  test("owner can finalize an in-progress request as done using an atomic guard", async () => {
    const request = { _id: REQUEST_ID, requester: OWNER_ID, status: "inprogress" };
    const updated = { ...request, status: "done" };

    const { nextError, responseBody, updateCalls } = await runUpdateStatus({
      request,
      user: { _id: OWNER_ID, role: "donor" },
      status: "done",
      updated,
    });

    assert.equal(nextError, undefined);
    assert.equal(responseBody.success, true);
    assert.equal(responseBody.request.status, "done");
    assert.deepEqual(updateCalls, [
      {
        filter: { _id: REQUEST_ID, status: "inprogress" },
        update: { $set: { status: "done" } },
        options: { new: true, runValidators: true },
      },
    ]);
  });

  test("owner can cancel an in-progress request", async () => {
    const request = { _id: REQUEST_ID, requester: OWNER_ID, status: "inprogress" };
    const updated = { ...request, status: "canceled" };

    const { nextError, responseBody } = await runUpdateStatus({
      request,
      user: { _id: OWNER_ID, role: "donor" },
      status: "canceled",
      updated,
    });

    assert.equal(nextError, undefined);
    assert.equal(responseBody.request.status, "canceled");
  });

  test("volunteer and admin can finalize another user's in-progress request", async () => {
    for (const role of ["volunteer", "admin"]) {
      const request = { _id: REQUEST_ID, requester: OWNER_ID, status: "inprogress" };
      const updated = { ...request, status: "done" };

      const { nextError, responseBody } = await runUpdateStatus({
        request,
        user: { _id: OTHER_ID, role },
        status: "done",
        updated,
      });

      assert.equal(nextError, undefined, `${role} should be allowed`);
      assert.equal(responseBody.request.status, "done");
    }
  });

  test("unrelated donor cannot update status", async () => {
    const request = { _id: REQUEST_ID, requester: OWNER_ID, status: "inprogress" };

    const { nextError, updateCalls } = await runUpdateStatus({
      request,
      user: { _id: OTHER_ID, role: "donor" },
      status: "done",
      updated: request,
    });

    assert.equal(updateCalls.length, 0);
    assert.equal(nextError.statusCode, 403);
    assert.equal(
      nextError.message,
      "You do not have permission to update this request status."
    );
  });

  test("pending requests cannot be marked done or canceled directly", async () => {
    for (const status of ["done", "canceled"]) {
      const request = { _id: REQUEST_ID, requester: OWNER_ID, status: "pending" };

      const { nextError, updateCalls } = await runUpdateStatus({
        request,
        user: { _id: OWNER_ID, role: "donor" },
        status,
        updated: request,
      });

      assert.equal(updateCalls.length, 0);
      assert.equal(nextError.statusCode, 400);
      assert.equal(
        nextError.message,
        "Only in-progress requests can be marked as done or canceled."
      );
    }
  });

  test("terminal requests cannot be changed again, even by an admin", async () => {
    for (const [current, status] of [
      ["done", "canceled"],
      ["done", "pending"],
      ["canceled", "done"],
      ["canceled", "pending"],
    ]) {
      const request = { _id: REQUEST_ID, requester: OWNER_ID, status: current };

      const { nextError, updateCalls } = await runUpdateStatus({
        request,
        user: { _id: OTHER_ID, role: "admin" },
        status,
        updated: request,
      });

      assert.equal(updateCalls.length, 0);
      assert.equal(nextError.statusCode, 400);
      assert.equal(
        nextError.message,
        "Only in-progress requests can be marked as done or canceled."
      );
    }
  });

  test("in-progress requests cannot be reset to pending or left in progress", async () => {
    for (const status of ["pending", "inprogress"]) {
      const request = { _id: REQUEST_ID, requester: OWNER_ID, status: "inprogress" };

      const { nextError, updateCalls } = await runUpdateStatus({
        request,
        user: { _id: OWNER_ID, role: "admin" },
        status,
        updated: request,
      });

      assert.equal(updateCalls.length, 0);
      assert.equal(nextError.statusCode, 400);
      assert.equal(
        nextError.message,
        "In-progress requests can only be marked as done or canceled."
      );
    }
  });

  test("returns 409 when another request finalized the status concurrently", async () => {
    const request = { _id: REQUEST_ID, requester: OWNER_ID, status: "inprogress" };

    const { nextError, updateCalls } = await runUpdateStatus({
      request,
      user: { _id: OWNER_ID, role: "donor" },
      status: "done",
      updated: null,
    });

    assert.equal(updateCalls.length, 1);
    assert.equal(nextError.statusCode, 409);
    assert.equal(
      nextError.message,
      "This request status changed. Please refresh and try again."
    );
  });

  test("rejects invalid status values and request IDs before querying", async () => {
    let queried = false;
    DonationRequest.findById = async () => {
      queried = true;
      return null;
    };

    const invalidStatus = await callController(updateRequestStatus, {
      params: { id: REQUEST_ID },
      body: { status: "bogus" },
      user: { _id: OWNER_ID, role: "admin" },
    });
    assert.equal(queried, false);
    assert.equal(invalidStatus.nextError.statusCode, 400);
    assert.match(invalidStatus.nextError.message, /Status must be one of/);

    const invalidId = await callController(updateRequestStatus, {
      params: { id: "not-an-id" },
      body: { status: "done" },
      user: { _id: OWNER_ID, role: "admin" },
    });
    assert.equal(invalidId.nextError.statusCode, 400);
    assert.equal(invalidId.nextError.message, "Invalid donation request ID.");
  });

  test("returns 404 when the request does not exist", async () => {
    const { nextError, updateCalls } = await runUpdateStatus({
      request: null,
      user: { _id: OWNER_ID, role: "admin" },
      status: "done",
      updated: null,
    });

    assert.equal(updateCalls.length, 0);
    assert.equal(nextError.statusCode, 404);
    assert.equal(nextError.message, "Donation request not found.");
  });
});

describe("donateToRequest", () => {
  const donor = {
    _id: OTHER_ID,
    role: "donor",
    name: "Test Donor",
    email: "donor@example.com",
  };

  test("atomically moves a pending request to inprogress for a non-owner donor", async () => {
    const request = { _id: REQUEST_ID, requester: OWNER_ID, status: "pending" };
    const updated = { ...request, status: "inprogress", donorName: donor.name };

    const { nextError, responseBody, calls } = await runDonate({
      request,
      user: donor,
      updated,
    });

    assert.equal(nextError, undefined);
    assert.equal(responseBody.success, true);
    assert.equal(responseBody.request, updated);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].filter, { _id: REQUEST_ID, status: "pending" });
    assert.equal(calls[0].update.$set.status, "inprogress");
    assert.equal(calls[0].update.$set.donor, donor._id);
    assert.equal(calls[0].update.$set.donorName, donor.name);
    assert.equal(calls[0].update.$set.donorEmail, donor.email);
    assert.ok(calls[0].update.$set.donatedAt instanceof Date);
    assert.deepEqual(calls[0].options, { new: true });
  });

  test("prevents a requester from donating to their own request", async () => {
    const request = { _id: REQUEST_ID, requester: OWNER_ID, status: "pending" };

    const { nextError, calls } = await runDonate({
      request,
      user: { ...donor, _id: OWNER_ID },
      updated: request,
    });

    assert.equal(calls.length, 0);
    assert.equal(nextError.statusCode, 400);
    assert.equal(
      nextError.message,
      "You cannot respond as a donor to your own request."
    );
  });

  test("rejects non-pending requests without another atomic update", async () => {
    for (const status of ["inprogress", "done", "canceled"]) {
      const request = { _id: REQUEST_ID, requester: OWNER_ID, status };

      const { nextError, calls } = await runDonate({
        request,
        user: donor,
        updated: request,
      });

      assert.equal(calls.length, 0);
      assert.equal(nextError.statusCode, 409);
      assert.equal(
        nextError.message,
        "This donation request is no longer pending and cannot accept another donor."
      );
    }
  });

  test("returns 409 when a concurrent donor already claimed the request", async () => {
    const request = { _id: REQUEST_ID, requester: OWNER_ID, status: "pending" };

    const { nextError, calls } = await runDonate({
      request,
      user: donor,
      updated: null,
    });

    assert.equal(calls.length, 1);
    assert.equal(nextError.statusCode, 409);
    assert.equal(
      nextError.message,
      "Another donor has already confirmed this donation request."
    );
  });

  test("returns 404 for missing requests and 400 for invalid IDs", async () => {
    const missing = await runDonate({ request: null, user: donor, updated: null });
    assert.equal(missing.calls.length, 0);
    assert.equal(missing.nextError.statusCode, 404);
    assert.equal(missing.nextError.message, "Donation request not found.");

    let queried = false;
    DonationRequest.findById = async () => {
      queried = true;
      return null;
    };
    const invalid = await callController(donateToRequest, {
      params: { id: "bad-id" },
      body: {},
      user: donor,
    });
    assert.equal(queried, false);
    assert.equal(invalid.nextError.statusCode, 400);
    assert.equal(invalid.nextError.message, "Invalid donation request ID.");
  });
});

describe("requireActive middleware", () => {
  const run = (req) => {
    let nextArgs = null;
    requireActive(req, {}, (...args) => {
      nextArgs = args;
    });
    return nextArgs;
  };

  test("allows active users and skips blocked users", () => {
    const activeArgs = run({ user: { status: "active" } });
    assert.deepEqual(activeArgs, []);

    const blockedArgs = run({ user: { status: "blocked" } });
    assert.equal(blockedArgs.length, 1);
    assert.equal(blockedArgs[0].statusCode, 403);
    assert.match(blockedArgs[0].message, /blocked/i);
  });

  test("requires an authenticated user", () => {
    const args = run({});
    assert.equal(args.length, 1);
    assert.equal(args[0].statusCode, 401);
    assert.equal(args[0].message, "Authentication required.");
  });
});
