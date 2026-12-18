# Mission 13 — Poker Player Profiles & Exploit Advice

## Goal
A poker module beside the task planner for live no-limit hold'em review and in-session decisions (common blind levels, with or without straddle): record opponents' **table behavior** with one thumb, keep a behavior-only profile per alias, and get **structured exploit advice** that fits a TAG style — position (CO/BTN) first, pot control with medium strength, semi-bluffs, strict stop-loss/session discipline and result-independent review.

```
Poker tab ─► seat map ─► alias profile card ◄─────────────────────────────┐
          └► quick logger ─POST /api/poker/analyze─► store hand ─► stats ─┤
             Regenerate   ─POST /api/poker/advice──────────────► stats ─┤
                                         Gemini (server) ──fail──► rules ─┘
```

## Authorization
Owner-approved plan (December 2026). Gemini is the chosen provider, **server-side only**, for this module only. The reference package `ai-planner - 副本/` was merged incrementally, not copied over.

## Scope

### In scope
1. **Port from the reference package** — `types/poker.ts`, `lib/poker/handbookData.ts`, `components/PokerHandbookTab.tsx`, `components/PokerTableAnalyzer.tsx`, the `PlannerApp` tab switch, and `supabase/migrations/003_poker_analyzer.sql` (verbatim)
2. **Data** — `004_poker_profiles_advice.sql`: profile stats/confidence/source columns, table-context columns on observations (stakes label, straddle, board texture, pot type, multiway), append-only `poker_exploit_advice`, privacy checks
3. **Server** — `/api/poker/analyze` (rebuilt) and `/api/poker/advice`; Gemini client with header auth, timeout, limited retry, schema validation; rule-based fallback; redacted logs
4. **UI** — stakes + straddle presets, board/pot/multiway chips, profile card with structured advice, AI/rules badge and reason, Regenerate, handbook link
5. **Docs & config** — `.env.example` (placeholders only), docs merged incrementally

### Out of scope
- `poker_sessions` / seats UI (buy-in, cash-out, session timer)
- Advice history browsing beyond the latest entry
- Per-user AI rate limiting
- Any LLM use outside the poker module

## Data contract
| Type | Where | Notes |
|------|-------|-------|
| `PlayerProfile` | `poker_players` | Snapshot (archetype, color, leak/exploit summary, drift) + `stats`, `confidence` (low <5, medium 5–19, high ≥20 hands), `last_advice_source` |
| `ExploitAdvice` | `poker_exploit_advice` | `source` gemini/rules, `model`, `prompt_version`, `advice` = {leak_summary, exploit_summary, preflop[], postflop[], sizing[], avoid[]} (≤4 each), `error_code` |
| `PokerAdviceResponse` | API 200 | `{player, observation, advice, source, error_code}` |

AI error codes: `not_configured`, `timeout`, `rate_limited`, `upstream_auth`, `upstream_error`, `invalid_response`, `blocked`, `network` — all return 200 with rule advice. API errors: `401 unauthenticated`, `400 invalid_input`, `404 player_not_found`, `503 not_configured`, `500 db_error`.

## Privacy boundary
- Profiles hold table behavior only; players are known by a self-chosen alias
- `appearance_tags` must stay empty (004 CHECK, `NOT VALID` for legacy rows; the API clears them on update)
- `raw_note` ≤140 characters, stored only, never sent to Gemini
- The prompt is built from a whitelist; alias, venue, notes, appearance and ids are never included
- Logs carry route, request id, source, error code, status and latency only

## Conflicts with the reference package / earlier docs (resolved)
| # | Conflict | Resolution |
|---|----------|------------|
| C1 | Docs and constitution excluded a real LLM | Gemini approved for the poker module only; DECISIONS, constitution, status and guidelines updated |
| C2 | Reference put the key in the URL and echoed upstream errors | Header auth; error codes only |
| C3 | `appearance_tags` | Kept in 003 for compatibility, never written or sent; constrained in 004 |
| C4 | `raw_note` sent to the model | Never sent; capped at 140 |
| C5 | Alias could be a real name | UI asks for an alias; never sent to the model |
| C6 | Hard-coded 2/5/10, venue and personal leave time | Presets + straddle; venue optional; handbook made generic |
| C7 | Root `POKER_SETUP.md` | Not added; content in DEPLOYMENT_GUIDE / ARCHITECTURE |
| C8 | `.env*` ignored `.env.example` | `!.env.example` added |
| C9 | Read-modify-write sample count | Recounted from observations |
| C10 | Reference `package.json` pinned vulnerable Next 16.3.8 | Not taken; `main` has 16.4.6 |

## Tests
`tests/poker-gemini-client.test.ts`, `tests/poker-advice.test.ts`, `tests/poker-client.test.ts`, `tests/poker-scope.test.ts` — key only in header, timeout without retry, 429/5xx/network retry once, 401/403/invalid-key not retried, safety block, invalid output, schema clamping, rules classification and drift, stats, prompt redaction, input validation, orchestration fallback, log redaction, client scope guard. fetch is stubbed; no real Gemini or Supabase calls.

## Manual acceptance (owner)
1. Run 003 then 004 in Supabase SQL Editor (re-running is safe)
2. Without `GEMINI_API_KEY`: sign in → Poker tab → create an alias → record a hand → card shows "规则兜底（服务器未配置 AI）" with structured advice; a `poker_exploit_advice` row with `source = rules` exists
3. With `GEMINI_API_KEY` set (server-only) and the app restarted/redeployed: record a hand → "AI · Gemini"; set `GEMINI_TIMEOUT_MS=2000` and disconnect the network to see the timeout fallback
4. Browser DevTools: no request to `generativelanguage.googleapis.com` and no key in any JS bundle
5. Switch Tasks ⇄ Poker: seat map is kept; sign out/in: no stale players

## Limitations
- Seat map is in memory only and resets on reload
- AI output is validated but not deterministic
- Free-tier quotas degrade to rules
