/**
 * Mission 13: Gemini client — key handling, timeouts, retries, error codes.
 * fetch is stubbed; no network calls.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GeminiError, generateJsonText } from "@/lib/poker/gemini/client";

const KEY = "test-key-not-real-123";

interface Call {
  url: string;
  init: RequestInit;
}

function stubFetch(responses: Array<(init: RequestInit) => Promise<Response> | Response>) {
  const calls: Call[] = [];
  let i = 0;
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    const next = responses[Math.min(i, responses.length - 1)];
    i += 1;
    return next(init ?? {});
  }) as typeof fetch;
  return { impl, calls };
}

function okText(text: string, extra: Record<string, unknown> = {}) {
  return () =>
    new Response(
      JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }], ...extra }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
}

function status(code: number, body = "{}") {
  return () => new Response(body, { status: code });
}

const noSleep = async () => {};

function base(fetchImpl: typeof fetch, overrides: Record<string, unknown> = {}) {
  return {
    apiKey: KEY,
    model: "gemini-2.5-flash",
    prompt: "p",
    responseSchema: { type: "OBJECT" },
    timeoutMs: 1000,
    fetchImpl,
    sleep: noSleep,
    random: () => 0,
    ...overrides,
  };
}

async function rejectsWith(promise: Promise<unknown>, code: string) {
  await assert.rejects(promise, (error: unknown) => {
    assert.ok(error instanceof GeminiError);
    assert.equal(error.code, code);
    return true;
  });
}

describe("Gemini client", () => {
  it("returns the candidate text and sends the key only in a header", async () => {
    const { impl, calls } = stubFetch([okText('{"a":1}')]);
    const text = await generateJsonText(base(impl));
    assert.equal(text, '{"a":1}');
    assert.equal(calls.length, 1);
    assert.ok(!calls[0].url.includes(KEY), "key must not appear in the URL");
    assert.ok(!calls[0].url.includes("key="), "no key query parameter");
    const headers = calls[0].init.headers as Record<string, string>;
    assert.equal(headers["x-goog-api-key"], KEY);
    assert.ok(calls[0].url.endsWith("/models/gemini-2.5-flash:generateContent"));
    const body = JSON.parse(String(calls[0].init.body));
    assert.equal(body.generationConfig.responseMimeType, "application/json");
    assert.deepEqual(body.generationConfig.responseSchema, { type: "OBJECT" });
  });

  it("times out with code timeout and does not retry", async () => {
    const { impl, calls } = stubFetch([
      (init) =>
        new Promise<Response>((_, reject) => {
          init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    ]);
    await rejectsWith(generateJsonText(base(impl, { timeoutMs: 20 })), "timeout");
    assert.equal(calls.length, 1);
  });

  it("retries once after 429 and succeeds", async () => {
    const { impl, calls } = stubFetch([status(429), okText('{"ok":true}')]);
    assert.equal(await generateJsonText(base(impl)), '{"ok":true}');
    assert.equal(calls.length, 2);
  });

  it("gives up with rate_limited after the retry budget", async () => {
    const { impl, calls } = stubFetch([status(429)]);
    await rejectsWith(generateJsonText(base(impl)), "rate_limited");
    assert.equal(calls.length, 2);
  });

  it("retries 5xx and network errors", async () => {
    const network = stubFetch([
      () => Promise.reject(new TypeError("fetch failed")),
      okText("{}"),
    ]);
    assert.equal(await generateJsonText(base(network.impl)), "{}");
    const upstream = stubFetch([status(503)]);
    await rejectsWith(generateJsonText(base(upstream.impl)), "upstream_error");
    assert.equal(upstream.calls.length, 2);
  });

  it("does not retry 401/403 or an invalid key 400", async () => {
    for (const code of [401, 403]) {
      const { impl, calls } = stubFetch([status(code)]);
      await rejectsWith(generateJsonText(base(impl)), "upstream_auth");
      assert.equal(calls.length, 1);
    }
    const bad = stubFetch([status(400, '{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}')]);
    await rejectsWith(generateJsonText(base(bad.impl)), "upstream_auth");
    assert.equal(bad.calls.length, 1);
    const other = stubFetch([status(400)]);
    await rejectsWith(generateJsonText(base(other.impl)), "upstream_error");
    assert.equal(other.calls.length, 1);
  });

  it("maps safety blocks and empty or non-JSON bodies", async () => {
    const blocked = stubFetch([okText("", { promptFeedback: { blockReason: "SAFETY" } })]);
    await rejectsWith(generateJsonText(base(blocked.impl)), "blocked");
    const finish = stubFetch([
      () =>
        new Response(JSON.stringify({ candidates: [{ finishReason: "SAFETY" }] }), { status: 200 }),
    ]);
    await rejectsWith(generateJsonText(base(finish.impl)), "blocked");
    const empty = stubFetch([okText("   ")]);
    await rejectsWith(generateJsonText(base(empty.impl)), "invalid_response");
    const html = stubFetch([() => new Response("<html>", { status: 200 })]);
    await rejectsWith(generateJsonText(base(html.impl)), "invalid_response");
  });

  it("refuses to call without a key or with an unsafe model id", async () => {
    const { impl, calls } = stubFetch([okText("{}")]);
    await rejectsWith(generateJsonText(base(impl, { apiKey: "" })), "not_configured");
    await rejectsWith(generateJsonText(base(impl, { model: "../x?key=1" })), "not_configured");
    assert.equal(calls.length, 0);
  });

  it("never puts upstream response text in the error message", async () => {
    const { impl } = stubFetch([status(500, "secret upstream details")]);
    await assert.rejects(generateJsonText(base(impl, { maxRetries: 0 })), (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.ok(!error.message.includes("secret upstream details"));
      return true;
    });
  });
});
