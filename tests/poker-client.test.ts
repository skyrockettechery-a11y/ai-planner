/**
 * Mission 13: client-side poker helpers — table preferences and error copy.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { describePokerApiError } from "@/lib/poker/messages";
import { DEFAULT_POKER_TABLE_PREFS, normalizePokerTablePrefs } from "@/lib/poker/tablePrefsStore";

describe("poker table preferences", () => {
  it("keeps known presets and drops unknown values", () => {
    assert.deepEqual(normalizePokerTablePrefs({ stakesLabel: "5/10", straddle: "auto", venue: "x" }), {
      stakesLabel: "5/10",
      straddle: "auto",
      venue: "x",
    });
    assert.deepEqual(normalizePokerTablePrefs({ stakesLabel: "9/99", straddle: "weird" }), DEFAULT_POKER_TABLE_PREFS);
    assert.deepEqual(normalizePokerTablePrefs(null), DEFAULT_POKER_TABLE_PREFS);
    assert.equal(normalizePokerTablePrefs({ venue: "v".repeat(100) }).venue.length, 40);
  });
});

describe("poker API error copy", () => {
  it("maps codes to fixed copy and never echoes arbitrary server text", () => {
    assert.match(describePokerApiError({ error: "db_error", message: "relation secret_table" }), /数据库/);
    assert.ok(!describePokerApiError({ error: "db_error", message: "relation secret_table" }).includes("secret_table"));
    assert.equal(describePokerApiError({ error: "weird", message: "upstream text" }), "请求失败，请稍后重试。");
    assert.equal(describePokerApiError(null), "请求失败，请稍后重试。");
    assert.match(describePokerApiError({ error: "invalid_input", message: "street 不合法" }), /street 不合法/);
  });
});
