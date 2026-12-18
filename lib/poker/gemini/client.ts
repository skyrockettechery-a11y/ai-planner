/**
 * Minimal Gemini `generateContent` client for JSON output (Mission 13).
 *
 * Server use only: callers pass the API key from server config. It has no
 * `server-only` import so tests can run it with a stubbed fetch. The key is
 * sent in the `x-goog-api-key` header (never in the URL), and errors carry
 * only a code and HTTP status, never the upstream response body.
 */
import type { PokerAiErrorCode } from "@/types/poker";

export const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

/** Model ids are path segments; reject anything that could change the path. */
const MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

const BLOCKED_FINISH_REASONS = new Set([
  "SAFETY",
  "PROHIBITED_CONTENT",
  "BLOCKLIST",
  "SPII",
  "RECITATION",
]);

export class GeminiError extends Error {
  constructor(
    readonly code: PokerAiErrorCode,
    /** HTTP status; 0 when no response was received. */
    readonly status: number,
  ) {
    super(`Gemini request failed: ${code}${status ? ` (${status})` : ""}`);
    this.name = "GeminiError";
  }
}

export interface GenerateJsonOptions {
  apiKey: string;
  model: string;
  prompt: string;
  responseSchema: unknown;
  timeoutMs: number;
  /** Extra attempts after the first for 429, 5xx and network errors. */
  maxRetries?: number;
  temperature?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

interface GeminiResponseBody {
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: string }[] };
  }[];
  promptFeedback?: { blockReason?: string };
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function isValidModelName(model: string): boolean {
  return MODEL_PATTERN.test(model);
}

function isRetryable(error: GeminiError): boolean {
  return error.code === "network" || error.code === "rate_limited" || error.status >= 500;
}

async function classifyHttpError(response: Response): Promise<GeminiError> {
  const status = response.status;
  if (status === 401 || status === 403) return new GeminiError("upstream_auth", status);
  if (status === 429) return new GeminiError("rate_limited", status);
  if (status === 400) {
    // An invalid key comes back as 400 with reason API_KEY_INVALID. The body
    // is inspected here only and never surfaced.
    let text = "";
    try {
      text = await response.text();
    } catch {
      // ignore
    }
    if (/API_KEY_INVALID|API key not valid/i.test(text)) {
      return new GeminiError("upstream_auth", status);
    }
  }
  return new GeminiError("upstream_error", status);
}

async function attempt(options: GenerateJsonOptions, fetchImpl: typeof fetch): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);
  let response: Response;
  try {
    response = await fetchImpl(
      `${GEMINI_API_BASE}/${encodeURIComponent(options.model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": options.apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: options.prompt }] }],
          generationConfig: {
            temperature: options.temperature ?? 0.2,
            responseMimeType: "application/json",
            responseSchema: options.responseSchema,
          },
        }),
        signal: controller.signal,
      },
    );
  } catch {
    clearTimeout(timer);
    throw new GeminiError(controller.signal.aborted ? "timeout" : "network", 0);
  }

  try {
    if (!response.ok) throw await classifyHttpError(response);

    let body: GeminiResponseBody;
    try {
      body = (await response.json()) as GeminiResponseBody;
    } catch {
      throw new GeminiError(
        controller.signal.aborted ? "timeout" : "invalid_response",
        response.status,
      );
    }

    if (body.promptFeedback?.blockReason) {
      throw new GeminiError("blocked", response.status);
    }
    const candidate = body.candidates?.[0];
    if (candidate?.finishReason && BLOCKED_FINISH_REASONS.has(candidate.finishReason)) {
      throw new GeminiError("blocked", response.status);
    }
    const text = (candidate?.content?.parts ?? [])
      .map((part) => (typeof part.text === "string" ? part.text : ""))
      .join("");
    if (!text.trim()) throw new GeminiError("invalid_response", response.status);
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Calls Gemini and returns the raw JSON text of the first candidate.
 * Throws GeminiError. Retries only 429, 5xx and network failures; timeouts,
 * auth and request errors are not retried.
 */
export async function generateJsonText(options: GenerateJsonOptions): Promise<string> {
  if (!options.apiKey) throw new GeminiError("not_configured", 0);
  if (!isValidModelName(options.model)) throw new GeminiError("not_configured", 0);

  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? defaultSleep;
  const random = options.random ?? Math.random;
  const maxRetries = Math.max(0, options.maxRetries ?? 1);

  for (let tries = 0; ; tries += 1) {
    try {
      return (await attempt(options, fetchImpl)) as string;
    } catch (error) {
      const geminiError =
        error instanceof GeminiError ? error : new GeminiError("network", 0);
      if (tries >= maxRetries || !isRetryable(geminiError)) throw geminiError;
      await sleep(400 * 2 ** tries + Math.floor(random() * 200));
    }
  }
}
