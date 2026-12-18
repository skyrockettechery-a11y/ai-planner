import { getPokerSession, pokerError, runAdvicePipeline } from "@/lib/poker/service";
import { parsePlayerIdBody } from "@/lib/poker/validate";

export const dynamic = "force-dynamic";

/**
 * POST /api/poker/advice (Mission 13): regenerate a player's exploit advice
 * from the hands already recorded, without adding a new one.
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
  const parsed = parsePlayerIdBody(body);
  if (!parsed.ok) return pokerError("invalid_input", parsed.message);

  return runAdvicePipeline({
    route: "poker/advice",
    supabase: session.supabase,
    userId: session.userId,
    playerId: parsed.value.player_id,
    observation: null,
  });
}
