const { afterEach, describe, test } = require("node:test");
const assert = require("node:assert/strict");

const DonationRequest = require("../models/DonationRequest");
const {
  getPublicPendingRequests,
} = require("../controllers/donationRequestController");

const originalFind = DonationRequest.find;
const originalCountDocuments = DonationRequest.countDocuments;

afterEach(() => {
  DonationRequest.find = originalFind;
  DonationRequest.countDocuments = originalCountDocuments;
});

const createRes = () => {
  const state = {
    statusCode: 200,
    body: undefined,
    headers: [],
  };
  const res = {
    status(code) {
      state.statusCode = code;
      return res;
    },
    set(...args) {
      state.headers.push(args);
      return res;
    },
    json(body) {
      state.body = body;
      return res;
    },
  };
  return { res, state };
};

const runPublicRequests = async ({
  query = {},
  requests = [{ _id: "req-1", status: "pending" }],
  total = requests.length,
} = {}) => {
  const findCalls = [];
  const countCalls = [];

  DonationRequest.find = (filter) => {
    const record = { filter, select: null, sort: null, skip: null, limit: null };
    findCalls.push(record);
    const chain = {
      select(fields) {
        record.select = fields;
        return chain;
      },
      sort(sort) {
        record.sort = sort;
        return chain;
      },
      skip(skip) {
        record.skip = skip;
        return chain;
      },
      limit(limit) {
        record.limit = limit;
        return chain;
      },
      then(resolve, reject) {
        return Promise.resolve(requests).then(resolve, reject);
      },
    };
    return chain;
  };
  DonationRequest.countDocuments = async (filter) => {
    countCalls.push(filter);
    return total;
  };

  const { res, state } = createRes();
  let nextError;
  await getPublicPendingRequests({ query }, res, (err) => {
    nextError = err;
  });
  return { nextError, state, findCalls, countCalls };
};

describe("public pending donation requests", () => {
  test("queries only pending requests, latest first, with the requested limit", async () => {
    const { nextError, state, findCalls, countCalls } =
      await runPublicRequests({ query: { limit: "3" }, total: 5 });

    assert.equal(nextError, undefined);
    assert.equal(findCalls.length, 1);
    assert.deepEqual(findCalls[0].filter, { status: "pending" });
    assert.match(findCalls[0].select, /status/);
    assert.doesNotMatch(findCalls[0].select, /requesterEmail/);
    assert.deepEqual(findCalls[0].sort, { createdAt: -1 });
    assert.equal(findCalls[0].skip, 0);
    assert.equal(findCalls[0].limit, 3);
    assert.deepEqual(countCalls, [{ status: "pending" }]);

    const cacheHeader = state.headers.find(([name]) => name === "Cache-Control");
    assert.deepEqual(cacheHeader, ["Cache-Control", "no-store"]);
    assert.equal(state.body.success, true);
    assert.equal(state.body.requests.length, 1);
    assert.deepEqual(state.body.pagination, {
      page: 1,
      limit: 3,
      total: 5,
      totalPages: 2,
    });
  });

  test("keeps the pending-only filter when public filters are applied", async () => {
    const { nextError, findCalls, countCalls } = await runPublicRequests({
      query: {
        bloodGroup: "a+",
        district: "Dhaka",
        upazila: "Dhanmondi",
        page: "2",
        limit: "10",
      },
      total: 12,
    });

    assert.equal(nextError, undefined);
    const [record] = findCalls;
    assert.equal(record.filter.status, "pending");
    assert.equal(record.filter.bloodGroup, "A+");
    assert.equal(record.filter.recipientDistrict.source, "^Dhaka$");
    assert.equal(record.filter.recipientDistrict.flags, "i");
    assert.equal(record.filter.recipientUpazila.source, "^Dhanmondi$");
    assert.equal(record.sort.createdAt, -1);
    assert.equal(record.skip, 10);
    assert.equal(record.limit, 10);
    assert.deepEqual(countCalls, [record.filter]);
  });

  test("clamps limit to the supported public range", async () => {
    const tooLarge = await runPublicRequests({ query: { limit: "500" } });
    assert.equal(tooLarge.findCalls[0].limit, 50);

    const invalid = await runPublicRequests({ query: { limit: "abc" } });
    assert.equal(invalid.findCalls[0].limit, 12);

    const tooSmall = await runPublicRequests({ query: { limit: "-5" } });
    assert.equal(tooSmall.findCalls[0].limit, 1);
  });

  test("returns an empty pending feed cleanly when no pending requests exist", async () => {
    const { nextError, state, findCalls } = await runPublicRequests({
      requests: [],
      total: 0,
    });

    assert.equal(nextError, undefined);
    assert.deepEqual(findCalls[0].filter, { status: "pending" });
    assert.deepEqual(state.body.requests, []);
    assert.deepEqual(state.body.pagination, {
      page: 1,
      limit: 12,
      total: 0,
      totalPages: 1,
    });
  });
});
