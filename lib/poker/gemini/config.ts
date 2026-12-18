/**
 * SERVER ONLY. Gemini configuration for poker advice (Mission 13).
 *
 * None of these variables use the NEXT_PUBLIC_ prefix, so Next.js never
 * inlines them into client bundles. Problems are reported by variable name
 * only, never by value.
 */
import "server-only";

import { isValidModelName } from "@/lib/poker/gemini/client";

export const GEMINI_API_KEY_ENV = "GEMINI_API_KEY";
export const GEMINI_MODEL_ENV = "GEMINI_MODEL";
export const GEMINI_TIMEOUT_MS_ENV = "GEMINI_TIMEOUT_MS";

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
export const DEFAULT_GEMINI_TIMEOUT_MS = 8000;
const MIN_TIMEOUT_MS = 2000;
const MAX_TIMEOUT_MS = 20000;

export interface GeminiServerConfig {
  apiKey: string;
  model: string;
  timeoutMs: number;
}

function readEnv(name: string): string | null {
  return process.env[name]?.trim() || null;
}

function readTimeout(): number {
  const raw = Number(readEnv(GEMINI_TIMEOUT_MS_ENV));
  if (!Number.isFinite(raw) || raw <= 0) return DEFAULT_GEMINI_TIMEOUT_MS;
  return Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, Math.round(raw)));
}

/** null when the key is missing or the model name is invalid. */
export function getGeminiConfig(): GeminiServerConfig | null {
  const apiKey = readEnv(GEMINI_API_KEY_ENV);
  const model = readEnv(GEMINI_MODEL_ENV) ?? DEFAULT_GEMINI_MODEL;
  if (!apiKey || !isValidModelName(model)) return null;
  return { apiKey, model, timeoutMs: readTimeout() };
}

export function describeGeminiConfigProblems(): string[] {
  const problems: string[] = [];
  if (!readEnv(GEMINI_API_KEY_ENV)) problems.push(`${GEMINI_API_KEY_ENV} is not set`);
  const model = readEnv(GEMINI_MODEL_ENV);
  if (model && !isValidModelName(model)) {
    problems.push(`${GEMINI_MODEL_ENV} is not a valid model id`);
  }
  return problems;
}
