const { afterEach, describe, test } = require("node:test");
const assert = require("node:assert/strict");

const User = require("../models/User");
const { searchDonors } = require("../controllers/userController");

const originalFind = User.find;

const createQueryStub = ({ result = [], error = null } = {}) => {
  const calls = [];
  const query = {
    select(fields) {
      calls.push(["select", fields]);
      return query;
    },
    sort(order) {
      calls.push(["sort", order]);
      return query;
    },
    limit(value) {
      calls.push(["limit", value]);
      return query;
    },
    then(resolve, reject) {
      if (error) {
        return Promise.reject(error).then(resolve, reject);
      }
      return Promise.resolve(result).then(resolve, reject);
    },
  };

  return { query, calls };
};

const runSearch = async (query, queryStub) => {
  let capturedFilter;
  User.find = (filter) => {
    capturedFilter = filter;
    return queryStub.query;
  };

  let responseBody;
  let nextError;
  const res = {
    json(body) {
      responseBody = body;
      return this;
    },
  };
  const next = (err) => {
    nextError = err;
  };

  await searchDonors({ query }, res, next);
  return { capturedFilter, responseBody, nextError, calls: queryStub.calls };
};

afterEach(() => {
  User.find = originalFind;
});

describe("searchDonors", () => {
  test("applies the reported active donor filters and returns the directory shape", async () => {
    const donor = {
      _id: "64b000000000000000000001",
      name: "Test Donor",
      email: "donor@example.com",
      avatar: "",
      bloodGroup: "A-",
      district: "Barishal",
      upazila: "Babuganj",
      phone: "+8801700000000",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    };
    const queryStub = createQueryStub({ result: [donor] });

    const { capturedFilter, responseBody, nextError, calls } = await runSearch(
      {
        bloodGroup: "A-",
        district: "Barishal",
        upazila: "Babuganj",
      },
      queryStub
    );

    assert.equal(nextError, undefined);
    assert.equal(capturedFilter.status, "active");
    assert.equal(capturedFilter.bloodGroup, "A-");
    assert.match(donor.district, capturedFilter.district);
    assert.match(donor.upazila, capturedFilter.upazila);

    assert.deepEqual(calls, [
      [
        "select",
        "name email phone avatar bloodGroup district upazila createdAt",
      ],
      ["sort", { name: 1 }],
      ["limit", 100],
    ]);
    assert.deepEqual(responseBody, {
      success: true,
      donors: [donor],
      count: 1,
    });
  });

  test("normalizes incoming filter values and matches location case-insensitively", async () => {
    const queryStub = createQueryStub();

    const { capturedFilter } = await runSearch(
      {
        bloodGroup: "  a- ",
        district: "  barIShal ",
        upazila: "  BABUGANJ ",
      },
      queryStub
    );

    assert.equal(capturedFilter.status, "active");
    assert.equal(capturedFilter.bloodGroup, "A-");
    assert.equal(capturedFilter.district.source, "^barIShal$");
    assert.equal(capturedFilter.district.flags, "i");
    assert.equal(capturedFilter.upazila.source, "^BABUGANJ$");
    assert.equal(capturedFilter.upazila.flags, "i");
    assert.equal(capturedFilter.district.test("Barishal"), true);
    assert.equal(capturedFilter.upazila.test("Babuganj"), true);
  });

  test("escapes regex characters in district and upazila filters", async () => {
    const queryStub = createQueryStub();

    const { capturedFilter } = await runSearch(
      {
        district: "Barishal (Kotwali)",
        upazila: "Cox's Bazar",
      },
      queryStub
    );

    assert.equal(capturedFilter.district.test("Barishal (Kotwali)"), true);
    assert.equal(capturedFilter.upazila.test("Cox's Bazar"), true);
  });

  test("only applies active status and requested filters so active donors are not excluded", async () => {
    const queryStub = createQueryStub();

    const { capturedFilter } = await runSearch({ bloodGroup: "A-" }, queryStub);

    assert.deepEqual(capturedFilter, {
      status: "active",
      bloodGroup: "A-",
    });
  });

  test("returns an empty list without querying when no filter is provided", async () => {
    const queryStub = createQueryStub();

    const { capturedFilter, responseBody, nextError, calls } = await runSearch(
      {},
      queryStub
    );

    assert.equal(capturedFilter, undefined);
    assert.deepEqual(calls, []);
    assert.equal(nextError, undefined);
    assert.deepEqual(responseBody, {
      success: true,
      donors: [],
      count: 0,
    });
  });

  test("rejects an invalid blood group before querying", async () => {
    const queryStub = createQueryStub();

    const { capturedFilter, nextError, calls } = await runSearch(
      { bloodGroup: "Z+" },
      queryStub
    );

    assert.equal(capturedFilter, undefined);
    assert.deepEqual(calls, []);
    assert.equal(nextError.statusCode, 400);
    assert.equal(nextError.message, "Invalid blood group filter.");
  });

  test("forwards database errors to the error handler", async () => {
    const failure = new Error("database unavailable");
    const queryStub = createQueryStub({ error: failure });

    const { nextError } = await runSearch({ district: "Barishal" }, queryStub);

    assert.equal(nextError, failure);
  });
});
