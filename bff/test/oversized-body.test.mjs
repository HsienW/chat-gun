import assert from "node:assert/strict";
import { once } from "node:events";
import http from "node:http";
import { test } from "node:test";
import { loadConfig } from "../dist/config.js";
import { createServer } from "../dist/server.js";

const limit = 1024;
const requestId = "body-limit-test";
const proxyPath = "/api/langgraph/threads";

async function listen(t, server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  return `http://127.0.0.1:${server.address().port}`;
}

async function setup(t, dependencies = {}) {
  const bodies = [];
  const upstream = http.createServer(async (req, res) => {
    const index = bodies.push("") - 1;
    for await (const chunk of req) bodies[index] += chunk;
    res.end("ok");
  });
  const config = {
    ...loadConfig(),
    langGraphApiUrl: new URL(await listen(t, upstream)),
    maxBodyBytes: limit,
    requireAuth: false,
    redisRateLimitUri: undefined,
  };
  const bff = createServer(config, dependencies);
  const url = await listen(t, bff);
  return { url, bff, bodies };
}

function startUpload(url, path = proxyPath, size = limit + 1) {
  const req = http.request(url + path, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-request-id": requestId,
      "x-idempotency-key": "body_limit_01",
      "content-length": limit * 4,
    },
    signal: AbortSignal.timeout(3000),
  });
  // Leave the upload incomplete so the server must respond before EOF.
  req.write(Buffer.alloc(size, "a"));
  return req;
}

async function readRejection(req) {
  const [res] = await once(req, "response");
  let payload = "";
  for await (const chunk of res) payload += chunk;
  assert.equal(res.statusCode, 413);
  assert.equal(res.headers.connection, "close");
  assert.equal(res.headers["x-request-id"], requestId);
  assert.equal(res.complete, true);
  const { error } = JSON.parse(payload);
  assert.equal(error.code, "PAYLOAD_TOO_LARGE");
  assert.equal(error.message, "Request body too large");
}

test("oversized proxy upload returns a complete 413 and logs 413 without forwarding", async (t) => {
  const { url, bff, bodies } = await setup(t);
  const logs = [];
  t.mock.method(console, "error", (line) => logs.push(JSON.parse(line)));
  const events = [];
  bff.once("request", (req, res) => {
    res.once("finish", () => events.push("finish"));
    req.once("close", () => events.push("close"));
  });
  await readRejection(startUpload(url));
  assert.deepEqual(events, ["finish", "close"]);
  assert.deepEqual(bodies, []);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].requestId, requestId);
  assert.equal(logs[0].statusCode, 413);
  assert.equal(logs[0].errorCode, "PAYLOAD_TOO_LARGE");
  assert.equal(logs[0].clientDisconnected, false);
});

test("a complete upload one byte over the limit returns 413", async (t) => {
  const { url, bodies } = await setup(t);
  const client = http.request(url + proxyPath, {
    method: "POST",
    headers: { "content-type": "application/json", "x-request-id": requestId },
    signal: AbortSignal.timeout(3000),
  });
  client.end("{}".padEnd(limit + 1));
  await readRejection(client);
  assert.deepEqual(bodies, []);
});

test("fetch receives the full 413 while a large body is still in flight", async (t) => {
  const { url, bodies } = await setup(t);
  const response = await fetch(url + proxyPath, {
    method: "POST",
    headers: { "content-type": "application/json", "x-request-id": requestId },
    body: JSON.stringify({ data: "x".repeat(1_100_000) }),
    signal: AbortSignal.timeout(3000),
  });
  assert.equal(response.status, 413);
  assert.equal(response.headers.get("connection"), "close");
  assert.equal(response.headers.get("x-request-id"), requestId);
  assert.equal((await response.json()).error.code, "PAYLOAD_TOO_LARGE");
  assert.deepEqual(bodies, []);
});

test("a body exactly at the limit reaches upstream unchanged", async (t) => {
  const { url, bodies } = await setup(t);
  const body = "{}".padEnd(limit);
  const response = await fetch(url + proxyPath, {
    method: "POST", headers: { "content-type": "application/json" }, body,
  });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "ok");
  assert.deepEqual(bodies, [body]);
});

test("a disconnect below the limit still logs 499 without forwarding", { timeout: 5000 }, async (t) => {
  const { url, bff, bodies } = await setup(t);
  const logged = Promise.withResolvers();
  t.mock.method(console, "error", (line) => logged.resolve(JSON.parse(line)));
  const started = once(bff, "request");
  const client = startUpload(url, proxyPath, limit - 1);
  const reset = once(client, "error");
  await started;
  client.destroy();
  const [error] = await reset;
  assert.equal(error.code, "ECONNRESET");
  const log = await logged.promise;
  assert.equal(log.statusCode, 499);
  assert.equal(log.errorCode, "client_disconnected");
  assert.deepEqual(bodies, []);
});

test("disconnect after the size decision is safe and never forwards", { timeout: 5000 }, async (t) => {
  const { url, bff, bodies } = await setup(t);
  const started = once(bff, "request");
  const client = startUpload(url);
  const reset = once(client, "error");
  let log;
  // The diagnostic is emitted after classification, before the response is written.
  t.mock.method(console, "error", (line) => {
    log = JSON.parse(line);
    client.destroy();
  });
  const [, res] = await started;
  await once(res, "close");
  const [error] = await reset;
  assert.equal(error.code, "ECONNRESET");
  assert.equal(log.statusCode, 413);
  assert.equal(log.errorCode, "PAYLOAD_TOO_LARGE");
  assert.deepEqual(bodies, []);
});

test("oversized anonymous migration returns 413 before invoking migration", async (t) => {
  const migrate = t.mock.fn();
  const { url, bodies } = await setup(t, {
    principalResolver: {
      resolve: () => ({
        ok: true,
        principal: {
          principalKind: "authenticated", principalId: "user-1", tenantId: "tenant-1",
          accountId: "account-1", sessionId: "session-1",
        },
      }),
    },
    anonymousMigrationService: { migrate },
  });
  await readRejection(startUpload(url, "/api/identity/anonymous-migrate"));
  assert.equal(migrate.mock.callCount(), 0);
  assert.deepEqual(bodies, []);
});
