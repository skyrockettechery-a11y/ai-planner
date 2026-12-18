/**
 * Advice orchestration (Mission 13): try Gemini, fall back to rules.
 * Pure apart from the injected fetch, so it is unit-testable; the server
 * route supplies config from lib/poker/gemini/config.ts.
 */
import { buildAdvicePrompt, type AdvicePromptInput } from "@/lib/poker/advice/prompt";
import { buildRuleAdvice } from "@/lib/poker/advice/rules";
import {
  ADVICE_RESPONSE_SCHEMA,
  parseGeneratedAdvice,
  parseJsonText,
  type GeneratedAdvice,
} from "@/lib/poker/advice/schema";
import { GeminiError, generateJsonText } from "@/lib/poker/gemini/client";
import type { AdviceSource, PokerAiErrorCode } from "@/types/poker";

export interface AdviceGeminiConfig {
  apiKey: string;
  model: string;
  timeoutMs: number;
}

export interface GenerateAdviceResult {
  source: AdviceSource;
  model: string | null;
  advice: GeneratedAdvice;
  errorCode: PokerAiErrorCode | null;
  /** Upstream HTTP status of the failing call, 0 if none. For logs only. */
  status: number;
}

export async function generateAdvice(params: {
  config: AdviceGeminiConfig | null;
  input: AdvicePromptInput;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}): Promise<GenerateAdviceResult> {
  const { config, input } = params;
  const fallback = (errorCode: PokerAiErrorCode, status = 0): GenerateAdviceResult => ({
    source: "rules",
    model: null,
    advice: buildRuleAdvice(input.stats, input.sampleCount, input.profile.color_code),
    errorCode,
    status,
  });

  if (!config) return fallback("not_configured");

  try {
    const text = await generateJsonText({
      apiKey: config.apiKey,
      model: config.model,
      timeoutMs: config.timeoutMs,
      prompt: buildAdvicePrompt(input),
      responseSchema: ADVICE_RESPONSE_SCHEMA,
      fetchImpl: params.fetchImpl,
      sleep: params.sleep,
    });
    const parsed = parseGeneratedAdvice(parseJsonText(text));
    if (!parsed.ok) return fallback("invalid_response", 200);
    return {
      source: "gemini",
      model: config.model,
      advice: parsed.value,
      errorCode: null,
      status: 200,
    };
  } catch (error) {
    if (error instanceof GeminiError) return fallback(error.code, error.status);
    return fallback("upstream_error");
  }
}
