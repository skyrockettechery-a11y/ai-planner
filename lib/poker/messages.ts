/**
 * Client-facing copy for poker API and AI error codes (Mission 13). Raw
 * server or provider messages are never shown.
 */
import type { PokerAiErrorCode, PokerApiErrorCode } from "@/types/poker";

export const POKER_AI_ERROR_MESSAGES: Record<PokerAiErrorCode, string> = {
  not_configured: "服务器未配置 AI",
  timeout: "AI 响应超时",
  rate_limited: "AI 调用额度暂时用完",
  upstream_auth: "服务器 AI 凭据无效",
  upstream_error: "AI 服务暂时异常",
  invalid_response: "AI 返回格式不合规",
  blocked: "AI 拒绝了本次请求",
  network: "连接 AI 服务失败",
};

export const POKER_API_ERROR_MESSAGES: Record<PokerApiErrorCode, string> = {
  unauthenticated: "登录已失效，请重新登录。",
  not_configured: "服务器未配置云端数据库。",
  invalid_input: "提交的数据不合法。",
  player_not_found: "找不到这位玩家的档案，可能已被删除。",
  db_error: "数据库操作失败。如刚升级，请确认已执行 004 迁移后重试。",
};

export function isPokerApiErrorCode(value: unknown): value is PokerApiErrorCode {
  return typeof value === "string" && value in POKER_API_ERROR_MESSAGES;
}

export function isPokerAiErrorCode(value: unknown): value is PokerAiErrorCode {
  return typeof value === "string" && value in POKER_AI_ERROR_MESSAGES;
}

/** Message for a non-2xx /api/poker/* response body. */
export function describePokerApiError(body: unknown): string {
  const record = (body ?? {}) as { error?: unknown; message?: unknown };
  if (record.error === "invalid_input" && typeof record.message === "string") {
    // Validation messages are server-authored and contain no row data.
    return `提交失败：${record.message}`;
  }
  if (isPokerApiErrorCode(record.error)) return POKER_API_ERROR_MESSAGES[record.error];
  return "请求失败，请稍后重试。";
}
