/**
 * Redacted logging for poker AI calls (Mission 13). Only the whitelisted
 * fields below are ever written: no request bodies, prompts, notes, aliases,
 * model output or credentials.
 */
import type { AdviceSource, PokerAiErrorCode } from "@/types/poker";

export interface PokerAiLogEvent {
  route: string;
  requestId: string;
  source: AdviceSource;
  code: PokerAiErrorCode | null;
  status: number;
  latencyMs: number;
}

export function formatPokerAiLog(event: PokerAiLogEvent): string {
  return JSON.stringify({
    scope: "poker-ai",
    route: event.route,
    requestId: event.requestId,
    source: event.source,
    code: event.code,
    status: event.status,
    latencyMs: Math.round(event.latencyMs),
  });
}

export function logPokerAi(event: PokerAiLogEvent): void {
  const line = formatPokerAiLog(event);
  if (event.code && event.code !== "not_configured") console.warn(line);
  else console.info(line);
}
