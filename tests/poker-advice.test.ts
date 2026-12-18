/**
 * Mission 13: advice schema validation, rule fallback, stats, prompt
 * redaction, input validation and the Gemini → rules orchestration.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateAdvice } from "@/lib/poker/advice/generate";
import { buildAdvicePrompt, toPromptObservation } from "@/lib/poker/advice/prompt";
import { buildRuleAdvice, classifyColor } from "@/lib/poker/advice/rules";
import { parseGeneratedAdvice, parseJsonText } from "@/lib/poker/advice/schema";
import { formatPokerAiLog } from "@/lib/poker/log";
import {
  actionGroupShare,
  aggregateStats,
  confidenceFor,
  type StatsObservation,
} from "@/lib/poker/stats";
import { parseObservationBody } from "@/lib/poker/validate";
import type { PokerHandObservation } from "@/types/poker";

const VALID_ADVICE = {
  archetype_tag: "松凶LAG",
  color_code: "red",
  drift_warning: false,
  leak_summary: "挤压频率过高",
  exploit_summary: "强牌小 4B 设陷",
  preflop: [{ situation: "面对挤压", action: "小 4B", reason: "保留诈唬范围" }],
  postflop: [],
  sizing: [],
  avoid: ["不要诈唬他"],
};

function obs(partial: Partial<StatsObservation>): StatsObservation {
  return {
    street: "preflop",
    position: "CO",
    action_tags: [],
    sizing_bucket: "",
    showdown_cards: null,
    board_texture: "",
    ...partial,
  };
}

describe("advice schema", () => {
  it("accepts valid advice and clamps long text", () => {
    const long = "很".repeat(500);
    const result = parseGeneratedAdvice({ ...VALID_ADVICE, leak_summary: long, archetype_tag: "超长的风格标签名字一二三四五六" });
    assert.ok(result.ok);
    assert.equal(Array.from(result.value.leak_summary).length, 160);
    assert.equal(Array.from(result.value.archetype_tag).length, 12);
  });

  it("rejects bad colors, missing summaries, non-arrays and empty advice", () => {
    assert.equal(parseGeneratedAdvice({ ...VALID_ADVICE, color_code: "purple" }).ok, false);
    assert.equal(parseGeneratedAdvice({ ...VALID_ADVICE, exploit_summary: "" }).ok, false);
    assert.equal(parseGeneratedAdvice({ ...VALID_ADVICE, preflop: "x" }).ok, false);
    assert.equal(parseGeneratedAdvice({ ...VALID_ADVICE, preflop: [] }).ok, false);
    assert.equal(parseGeneratedAdvice(null).ok, false);
    assert.equal(parseGeneratedAdvice([]).ok, false);
  });

  it("caps each list at 4 and drops malformed lines", () => {
    const line = { situation: "s", action: "a", reason: "r" };
    const result = parseGeneratedAdvice({
      ...VALID_ADVICE,
      postflop: [line, line, { situation: "", action: "a" }, 7, line, line, line],
    });
    assert.ok(result.ok);
    assert.equal(result.value.postflop.length, 4);
  });

  it("parses fenced and plain JSON text", () => {
    assert.deepEqual(parseJsonText('```json\n{"a":1}\n```'), { a: 1 });
    assert.deepEqual(parseJsonText('{"a":2}'), { a: 2 });
    assert.equal(parseJsonText("not json"), undefined);
  });
});

describe("stats and rules fallback", () => {
  it("aggregates hands and counts each tag once per hand", () => {
    const stats = aggregateStats([
      obs({ action_tags: ["3B", "3B"], sizing_bucket: "large", showdown_cards: "A♠K♥" }),
      obs({ street: "flop", position: "BTN", action_tags: ["Call"], board_texture: "wet" }),
    ]);
    assert.equal(stats.total, 2);
    assert.equal(stats.byAction["3B"], 1);
    assert.equal(stats.byStreet.flop, 1);
    assert.equal(stats.byBoardTexture.wet, 1);
    assert.equal(stats.showdowns, 1);
  });

  it("maps sample size to confidence", () => {
    assert.equal(confidenceFor(0), "low");
    assert.equal(confidenceFor(4), "low");
    assert.equal(confidenceFor(5), "medium");
    assert.equal(confidenceFor(20), "high");
  });

  it("keeps small samples gray", () => {
    const stats = aggregateStats([obs({ action_tags: ["3B"] }), obs({ action_tags: ["Squeeze"] })]);
    assert.equal(classifyColor(stats, 2), "gray");
  });

  it("classifies aggressive, passive and big-bet players", () => {
    const aggressive = aggregateStats(Array.from({ length: 6 }, () => obs({ action_tags: ["3B"] })));
    assert.equal(classifyColor(aggressive, 6), "red");
    const passive = aggregateStats(Array.from({ length: 6 }, () => obs({ action_tags: ["Call"] })));
    assert.equal(classifyColor(passive, 6), "green");
    const big = aggregateStats(
      Array.from({ length: 6 }, (_, i) => obs({ action_tags: ["C-bet"], sizing_bucket: i < 3 ? "large" : "small" })),
    );
    assert.equal(classifyColor(big, 6), "blue");
  });

  it("counts a hand with several tags of one action group once (M13-R1)", () => {
    const observations = [
      obs({ action_tags: ["3B", "4B", "Jam"] }),
      ...Array.from({ length: 5 }, () => obs({ action_tags: ["C-bet"] })),
    ];
    const stats = aggregateStats(observations);
    assert.equal(stats.byActionGroup.aggressive, 1, "one hand, one count");
    assert.equal(actionGroupShare(stats, "aggressive"), 1 / 6);
    // Per-tag counts are unchanged.
    assert.equal(stats.byAction["3B"], 1);
    assert.equal(stats.byAction["4B"], 1);
    assert.equal(stats.byAction["Jam"], 1);
    // 1/6 ≈ 16.7% is below the 35% aggression threshold: not red.
    assert.notEqual(classifyColor(stats, 6), "red");
    assert.equal(classifyColor(stats, 6), "gray");
  });

  it("counts multi-tag passive hands once and keeps one-tag-per-hand behavior", () => {
    const passive = aggregateStats([
      obs({ action_tags: ["Limp", "Call", "Check-Call"] }),
      obs({ action_tags: ["Limp", "Call"] }),
      ...Array.from({ length: 4 }, () => obs({ action_tags: ["C-bet"] })),
    ]);
    assert.equal(passive.byActionGroup.passive, 2);
    assert.equal(actionGroupShare(passive, "passive"), 2 / 6);
    assert.equal(classifyColor(passive, 6), "gray", "2/6 is below the 50% passive threshold");

    const tags = ["3B", "4B", "Squeeze", "Check-Raise", "Jam", "Barrel"];
    const oneEach = aggregateStats(tags.map((tag) => obs({ action_tags: [tag] })));
    assert.equal(actionGroupShare(oneEach, "aggressive"), 1);
    assert.equal(classifyColor(oneEach, 6), "red", "six one-tag aggressive hands are still red");
  });

  it("reaches the red threshold only by distinct hands", () => {
    const twoOfSix = aggregateStats([
      obs({ action_tags: ["3B", "Jam"] }),
      obs({ action_tags: ["Squeeze"] }),
      ...Array.from({ length: 4 }, () => obs({})),
    ]);
    assert.equal(actionGroupShare(twoOfSix, "aggressive"), 2 / 6);
    assert.notEqual(classifyColor(twoOfSix, 6), "red", "2/6 ≈ 33% < 35%");
  });

  it("builds valid advice and flags drift between known colors", () => {
    const passive = aggregateStats(Array.from({ length: 6 }, () => obs({ action_tags: ["Call"] })));
    const advice = buildRuleAdvice(passive, 6, "red");
    assert.equal(advice.color_code, "green");
    assert.equal(advice.drift_warning, true);
    assert.ok(parseGeneratedAdvice(advice).ok, "rule advice passes the same schema");
    assert.equal(buildRuleAdvice(passive, 6, "gray").drift_warning, false);
  });
});

describe("prompt redaction", () => {
  const sensitive = {
    id: "11111111-1111-4111-8111-111111111111",
    user_id: "22222222-2222-4222-8222-222222222222",
    player_id: "33333333-3333-4333-8333-333333333333",
    raw_note: "穿红衣服的张三 电话 13800000000",
    street: "flop",
    position: "BTN",
    action_tags: ["C-bet"],
  } as unknown as PokerHandObservation;

  it("copies only whitelisted fields", () => {
    const copy = toPromptObservation(sensitive) as unknown as Record<string, unknown>;
    for (const key of ["id", "user_id", "player_id", "raw_note", "session_id", "created_at"]) {
      assert.ok(!(key in copy), `${key} must not be in the prompt observation`);
    }
  });

  it("never includes notes, aliases, venue, appearance or ids in the prompt", () => {
    const profile = {
      archetype_tag: "待观察",
      color_code: "gray" as const,
      leak_summary: "",
      exploit_summary: "",
      display_name: "李四",
      venue: "某某娱乐场",
      appearance_tags: ["戴眼镜"],
    };
    const prompt = buildAdvicePrompt({
      profile,
      stats: aggregateStats([]),
      sampleCount: 1,
      recent: [sensitive],
      latest: sensitive,
    });
    for (const secret of ["张三", "13800000000", "李四", "某某娱乐场", "戴眼镜", "raw_note", "display_name", "venue", sensitive.user_id, sensitive.player_id, sensitive.id]) {
      assert.ok(!prompt.includes(secret), `prompt leaked ${secret}`);
    }
    assert.ok(prompt.includes("BTN"));
  });
});

describe("input validation", () => {
  const PLAYER = "33333333-3333-4333-8333-333333333333";

  it("accepts a full observation", () => {
    const result = parseObservationBody({
      player_id: PLAYER,
      street: "flop",
      position: "CO",
      action_tags: ["C-bet", "C-bet"],
      sizing_bucket: "mid",
      showdown_cards: "A♠K♥",
      outcome_tag: "赢池",
      raw_note: "  note  ",
      stakes_label: "2/5/10",
      straddle: "auto",
      board_texture: "wet",
      pot_type: "3bp",
      multiway: true,
    });
    assert.ok(result.ok);
    assert.deepEqual(result.value.action_tags, ["C-bet"]);
    assert.equal(result.value.raw_note, "note");
  });

  it("rejects unknown enums, bad ids, bad cards and long notes", () => {
    const base = { player_id: PLAYER, street: "flop" };
    assert.ok(parseObservationBody(base).ok);
    assert.equal(parseObservationBody({ ...base, player_id: "x" }).ok, false);
    assert.equal(parseObservationBody({ ...base, street: "showdown" }).ok, false);
    assert.equal(parseObservationBody({ ...base, action_tags: ["Hack"] }).ok, false);
    assert.equal(parseObservationBody({ ...base, board_texture: "soggy" }).ok, false);
    assert.equal(parseObservationBody({ ...base, showdown_cards: "AK" }).ok, false);
    assert.equal(parseObservationBody({ ...base, stakes_label: "big" }).ok, false);
    assert.equal(parseObservationBody({ ...base, raw_note: "字".repeat(141) }).ok, false);
    assert.ok(parseObservationBody({ ...base, raw_note: "字".repeat(140) }).ok);
  });
});

describe("generateAdvice orchestration", () => {
  const input = {
    profile: { archetype_tag: "待观察", color_code: "gray" as const, leak_summary: "", exploit_summary: "" },
    stats: aggregateStats([]),
    sampleCount: 0,
    recent: [],
    latest: null,
  };
  const config = { apiKey: "k", model: "gemini-2.5-flash", timeoutMs: 1000 };
  const noSleep = async () => {};

  it("falls back to rules with not_configured when there is no key", async () => {
    const result = await generateAdvice({ config: null, input });
    assert.equal(result.source, "rules");
    assert.equal(result.errorCode, "not_configured");
    assert.equal(result.advice.color_code, "gray");
  });

  it("uses Gemini output when valid", async () => {
    const fetchImpl = (async () =>
      new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(VALID_ADVICE) }] } }] }),
        { status: 200 },
      )) as typeof fetch;
    const result = await generateAdvice({ config, input, fetchImpl });
    assert.equal(result.source, "gemini");
    assert.equal(result.errorCode, null);
    assert.equal(result.advice.color_code, "red");
  });

  it("falls back on invalid output and on upstream errors", async () => {
    const invalid = (async () =>
      new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"color_code":"x"}' }] } }] }), {
        status: 200,
      })) as typeof fetch;
    const bad = await generateAdvice({ config, input, fetchImpl: invalid });
    assert.equal(bad.source, "rules");
    assert.equal(bad.errorCode, "invalid_response");

    const limited = (async () => new Response("{}", { status: 429 })) as typeof fetch;
    const rl = await generateAdvice({ config, input, fetchImpl: limited, sleep: noSleep });
    assert.equal(rl.source, "rules");
    assert.equal(rl.errorCode, "rate_limited");
  });
});

describe("redacted logging", () => {
  it("emits only whitelisted fields", () => {
    const line = formatPokerAiLog({
      route: "poker/analyze",
      requestId: "r1",
      source: "rules",
      code: "timeout",
      status: 0,
      latencyMs: 12.7,
      ...({ prompt: "secret prompt", apiKey: "k" } as object),
    } as Parameters<typeof formatPokerAiLog>[0]);
    assert.deepEqual(Object.keys(JSON.parse(line)).sort(), [
      "code",
      "latencyMs",
      "requestId",
      "route",
      "scope",
      "source",
      "status",
    ]);
    assert.ok(!line.includes("secret prompt"));
  });
});
