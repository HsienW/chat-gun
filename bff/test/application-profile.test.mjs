import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import { test } from "node:test";

import { createServer } from "../dist/server.js";

// stream-chat-answer-text Task 6.5 (design D12 disconnect recovery): the BFF reports the
// deployment profile so the frontend can choose its recovery mode without guessing.

function config() {
  return {
    port: 0,
    langGraphApiUrl: new URL("http://127.0.0.1:9"),
    metricsBackendUrl: new URL("http://127.0.0.1:9"),
    frontendDist: ".",
    allowedOrigins: [],
    requireAuth: true,
    apiKeys: new Set(["trusted-key"]),
    apiKeyPrincipals: new Map(),
    legacyHeaderMode: true,
    maxBodyBytes: 1024 * 1024,
    upstreamTimeoutMs: 1_000,
    idempotencyTtlMs: 300_000,
    rateLimitWindowMs: 60_000,
    rateLimitMaxRequests: 1_000,
    redisRateLimitUri: undefined,
    rateLimitUserMaxRequests: 1_000,
    rateLimitUserWindowMs: 60_000,
    rateLimitIpMaxRequests: 1_000,
    rateLimitIpWindowMs: 60_000,
    imageUploadMaxFiles: 6,
    imageUploadMaxBytes: 5 * 1024 * 1024,
    imageUploadMaxPixels: 24_000_000,
    imageUploadAllowedExtensions: new Set([".png"]),
    imageUploadAllowedMimeTypes: new Set(["image/png"]),
    imageUploadS3BucketUrl: "",
  };
}

async function withServer(dependencies, run, overrides = {}) {
  const server = createServer({ ...config(), ...overrides }, dependencies);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address === "object");
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

test("reports the full profile when no application profile is composed, without auth and uncached", async () => {
  await withServer({}, async (url) => {
    const response = await fetch(`${url}/api/application-profile`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { schemaVersion: "1", profile: "full" });
  });
});

test("reports the demo profile from the composed dependencies", async () => {
  await withServer({ applicationProfile: "demo" }, async (url) => {
    const response = await fetch(`${url}/api/application-profile`);
    assert.deepEqual(await response.json(), { schemaVersion: "1", profile: "demo" });
  });
});

test("answers HEAD without a body and rejects other methods", async () => {
  await withServer({}, async (url) => {
    const head = await fetch(`${url}/api/application-profile`, { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), "");

    const post = await fetch(`${url}/api/application-profile`, { method: "POST" });
    assert.equal(post.status, 405);
    await post.arrayBuffer();
  });
});

const profile = {
  schemaVersion: "1",
  assistants: {
    chatbot: { model: "a" },
    deep_researcher: { model: "b" },
    shopping_assistant: { model: "c" },
  },
};

async function withModelServer(handler, run, overrides = {}) {
  const upstream = http.createServer(handler);
  upstream.listen(0, "127.0.0.1");
  await once(upstream, "listening");
  const langGraphApiUrl = new URL("http://127.0.0.1:" + upstream.address().port + "/base");
  let admissions = 0;
  try {
    await withServer({
      applicationProfile: "demo",
      admissionPolicy: { check() { admissions++; return { kind: "allow" }; } },
    }, url => run(url + "/api/model-profile"), { langGraphApiUrl, ...overrides });
    assert.equal(admissions, 0);
  } finally {
    upstream.closeAllConnections();
    await new Promise(resolve => upstream.close(resolve));
  }
}

test("model profile forwards only the request ID, projects known fields, and uses request limits only", async () => {
  const calls = [];
  await withModelServer((req, res) => {
    calls.push([req.method, req.url, req.headers["x-request-id"], req.headers.cookie]);
    res.end(JSON.stringify({
      ...profile, extra: "private", assistants: {
        ...profile.assistants, chatbot: { model: "a", extra: "private" }, other: { model: "hidden" },
      },
    }));
  }, async url => {
    const headers = new Headers([["x-request-id", "profile-test"], ["cookie", "client=fixture"]]);
    const response = await fetch(url, { headers });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), profile);
    const head = await fetch(url, { headers, method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), "");
    assert.equal((await fetch(url, { method: "POST" })).status, 405);
    const limited = await fetch(url);
    assert.equal(limited.status, 429);
    assert.ok((await limited.json()).retryAfter > 0);
    assert.deepEqual(calls, Array(2).fill(["GET", "/base/internal/model-profile", "profile-test", undefined]));
  }, { rateLimitMaxRequests: 3 });
});

async function checkFailure(url, code, status = 502) {
  const response = await fetch(url);
  assert.equal(response.status, status);
  const body = await response.json();
  assert.equal(body.error.code, code);
  assert.equal(body.error.source, "bff");
  assert.equal(body.error.stage, "model_profile");
  assert.ok(body.error.message);
  assert.ok(body.error.requestId);
  assert.equal(body.error.requestId, response.headers.get("x-request-id"));
  assert.doesNotMatch(JSON.stringify(body), /private|127\.0\.0\.1|http:|stack/i);
}

test("model profile rejects upstream errors, connections and redirects without disclosure", async () => {
  const calls = [];
  await withModelServer((req, res) => {
    calls.push(req.url);
    if (calls.length === 1) return res.destroy();
    if (calls.length === 2) res.writeHead(302, { location: "/private" });
    else res.writeHead(503);
    res.end("private");
  }, async url => {
    for (let i = 0; i < 3; i++) await checkFailure(url, "model_profile_unavailable");
    const head = await fetch(url, { method: "HEAD" });
    assert.equal(head.status, 502);
    assert.equal(await head.text(), "");
    assert.deepEqual(calls, Array(4).fill("/base/internal/model-profile"));
  });
});

test("model profile validates JSON, version, all assistants and model IDs", async () => {
  const cases = [
    "private", "x".repeat(65537), JSON.stringify({ ...profile, schemaVersion: "2" }),
    JSON.stringify({ ...profile, assistants: { chatbot: profile.assistants.chatbot } }),
    ...["", "  ", 3, "a\nb", "x".repeat(129)].map(model => JSON.stringify({
      ...profile, assistants: { ...profile.assistants, shopping_assistant: { model } },
    })),
  ];
  await withModelServer((_req, res) => res.end(cases.shift()), async url => {
    while (cases.length) await checkFailure(url, "model_profile_invalid");
  });
});

for (const cancel of [true, false]) {
  test("model profile aborts a pending upstream body on " + (cancel ? "disconnect" : "timeout"), { timeout: 10000 }, async () => {
    const started = Promise.withResolvers();
    const closed = Promise.withResolvers();
    await withModelServer((_req, res) => {
      res.on("close", () => closed.resolve(res.writableEnded));
      res.write("{");
      started.resolve();
    }, async url => {
      if (cancel) {
        const controller = new AbortController();
        const pending = fetch(url, { signal: controller.signal });
        await started.promise;
        controller.abort();
        await assert.rejects(pending, { name: "AbortError" });
      } else {
        await checkFailure(url, "model_profile_timeout", 504);
      }
      assert.equal(await closed.promise, false);
    }, { upstreamTimeoutMs: cancel ? 3000 : 500 });
  });
}
