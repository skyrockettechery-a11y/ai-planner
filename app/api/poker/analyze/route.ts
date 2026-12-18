import { getPokerSession, pokerError, runAdvicePipeline } from "@/lib/poker/service";
import { parseObservationBody } from "@/lib/poker/validate";

export const dynamic = "force-dynamic";

/**
 * POST /api/poker/analyze (Mission 13): store one hand observation for a
 * player, then refresh the player's profile and exploit advice. Gemini runs
 * only on the server; any AI failure returns 200 with rule-based advice and
 * an `error_code` instead of a 5xx.
 */
export async function POST(request: Request) {
  const session = await getPokerSession();
  if ("error" in session) return session.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return pokerError("invalid_input", "请求体必须是 JSON。");
  }
  const parsed = parseObservationBody(body);
  if (!parsed.ok) return pokerError("invalid_input", parsed.message);

  return runAdvicePipeline({
    route: "poker/analyze",
    supabase: session.supabase,
    userId: session.userId,
    playerId: parsed.value.player_id,
    observation: parsed.value,
  });
}
