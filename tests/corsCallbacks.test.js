process.env.NODE_ENV = "test";
process.env.CLIENT_URL = "https://client.example.test";
process.env.SERVER_URL = "https://api.example.test";

const { after, before, describe, test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

// Prevent the app from connecting to any real database during these tests.
const dbPath = require.resolve("../config/db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: async () => {},
};

const app = require("../server");

let server;
let baseUrl;

before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

describe("CORS and SSLCommerz callback handling", () => {
  test("allows preflight requests from configured frontend origins", async () => {
    const res = await fetch(`${baseUrl}/api/donation-requests/public`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://client.example.test",
        "Access-Control-Request-Method": "GET",
      },
    });

    assert.equal(res.status, 204);
    assert.equal(
      res.headers.get("access-control-allow-origin"),
      "https://client.example.test"
    );
  });

  test("blocks disallowed origins with no wildcard CORS header", async () => {
    const res = await fetch(`${baseUrl}/api/donation-requests/public`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://evil.example",
        "Access-Control-Request-Method": "GET",
      },
    });

    assert.equal(res.status, 500);
    assert.equal(res.headers.get("access-control-allow-origin"), null);
    const body = await res.json();
    assert.match(body.message, /CORS policy blocked origin: https:\/\/evil\.example/);
  });

  test("lets SSLCommerz success callbacks with Origin: null reach the route", async () => {
    const res = await fetch(`${baseUrl}/api/fundings/sslcommerz/success`, {
      method: "POST",
      redirect: "manual",
      headers: {
        Origin: "null",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "tran_id=BB-TEST-1",
    });

    assert.equal(res.status, 303);
    assert.equal(res.headers.get("access-control-allow-origin"), null);
    const location = new URL(res.headers.get("location"));
    assert.equal(location.origin, "https://client.example.test");
    assert.equal(location.pathname, "/funding");
    assert.equal(location.searchParams.get("payment"), "failed");
    assert.equal(location.searchParams.get("tran_id"), "BB-TEST-1");
    assert.equal(location.searchParams.get("reason"), "missing_params");
  });

  test("lets fail, cancel, and IPN callbacks with Origin: null reach their routes", async () => {
    for (const [action, expectedPayment] of [
      ["fail", "failed"],
      ["cancel", "canceled"],
    ]) {
      const res = await fetch(`${baseUrl}/api/fundings/sslcommerz/${action}`, {
        method: "POST",
        redirect: "manual",
        headers: {
          Origin: "null",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "",
      });

      assert.equal(res.status, 303, action);
      assert.equal(res.headers.get("access-control-allow-origin"), null, action);
      const location = new URL(res.headers.get("location"));
      assert.equal(location.searchParams.get("payment"), expectedPayment, action);
    }

    const ipnRes = await fetch(`${baseUrl}/api/fundings/sslcommerz/ipn`, {
      method: "POST",
      redirect: "manual",
      headers: {
        Origin: "null",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "tran_id=BB-TEST-1",
    });
    assert.equal(ipnRes.status, 400);
    assert.equal(ipnRes.headers.get("access-control-allow-origin"), null);
    const body = await ipnRes.json();
    assert.deepEqual(body, { success: false, transactionId: "BB-TEST-1" });
  });

  test("lets SSLCommerz gateway origins reach callback routes", async () => {
    const res = await fetch(`${baseUrl}/api/fundings/sslcommerz/success`, {
      method: "POST",
      redirect: "manual",
      headers: {
        Origin: "https://sandbox.sslcommerz.com",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "tran_id=BB-TEST-1",
    });

    assert.equal(res.status, 303);
    assert.equal(res.headers.get("location").includes("payment=failed"), true);
  });

  test("still blocks disallowed non-null origins on callback routes", async () => {
    const res = await fetch(`${baseUrl}/api/fundings/sslcommerz/success`, {
      method: "POST",
      redirect: "manual",
      headers: {
        Origin: "https://evil.example",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "tran_id=BB-TEST-1",
    });

    assert.equal(res.status, 500);
    const body = await res.json();
    assert.match(body.message, /CORS policy blocked origin/);
  });

  test("does not allow Origin: null on non-callback routes", async () => {
    const res = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: "null" },
    });

    assert.equal(res.status, 500);
    const body = await res.json();
    assert.match(body.message, /CORS policy blocked origin: null/);
  });

  test("does not exempt paths that only look like callback routes", async () => {
    const res = await fetch(
      `${baseUrl}/api/fundings/sslcommerz/success/extra`,
      {
        method: "POST",
        redirect: "manual",
        headers: {
          Origin: "null",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "tran_id=BB-TEST-1",
      }
    );

    assert.equal(res.status, 500);
    const body = await res.json();
    assert.match(body.message, /CORS policy blocked origin: null/);
  });
});
