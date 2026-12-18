"use client";

import { useState } from "react";
import { POKER_RANKS, POKER_SUITS } from "@/types/poker";

interface CardPickerProps {
  cards: string[];
  onChange: (cards: string[]) => void;
}

/** Rank-then-suit keypad for up to two showdown cards. */
export function CardPicker({ cards, onChange }: CardPickerProps) {
  const [open, setOpen] = useState(false);
  const [pendingRank, setPendingRank] = useState<string | null>(null);

  const pickSuit = (suit: string) => {
    if (!pendingRank) return;
    const card = `${pendingRank}${suit}`;
    if (cards.includes(card)) {
      setPendingRank(null);
      return;
    }
    onChange(cards.length >= 2 ? [card] : [...cards, card]);
    setPendingRank(null);
  };

  return (
    <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="text-xs font-medium text-zinc-800"
        >
          🃏 亮牌点选 {cards.length > 0 ? `(${cards.join(" ")})` : "(可选)"}
        </button>
        {cards.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onChange([]);
              setPendingRank(null);
            }}
            className="text-[11px] text-zinc-500 underline"
          >
            清空
          </button>
        )}
      </div>

      {open && (
        <div className="space-y-1.5">
          <div className="grid grid-cols-7 gap-1">
            {POKER_RANKS.map((rank) => (
              <button
                key={rank}
                type="button"
                onClick={() => setPendingRank(rank)}
                className={`rounded border py-1 text-xs font-semibold ${
                  pendingRank === rank
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 bg-white text-zinc-800"
                }`}
              >
                {rank}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {POKER_SUITS.map((suit) => (
              <button
                key={suit}
                type="button"
                disabled={!pendingRank}
                onClick={() => pickSuit(suit)}
                className={`rounded border py-1.5 text-sm font-semibold disabled:opacity-40 ${
                  suit === "♥" || suit === "♦"
                    ? "border-rose-200 bg-white text-rose-600"
                    : "border-zinc-200 bg-white text-zinc-900"
                }`}
              >
                {suit}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
