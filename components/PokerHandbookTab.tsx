"use client";

import { useState } from "react";
import { POKER_HANDBOOK_SECTIONS } from "@/lib/poker/handbookData";

interface PokerHandbookTabProps {
  /** Section id to open filtered to, e.g. from a player profile card. */
  focusSectionId?: string | null;
}

export function PokerHandbookTab({ focusSectionId = null }: PokerHandbookTabProps) {
  const [selectedTag, setSelectedTag] = useState<string>(
    () => POKER_HANDBOOK_SECTIONS.find((s) => s.id === focusSectionId)?.tag ?? "ALL",
  );

  const tags = ["ALL", ...POKER_HANDBOOK_SECTIONS.map((s) => s.tag)];
  const visibleSections =
    selectedTag === "ALL"
      ? POKER_HANDBOOK_SECTIONS
      : POKER_HANDBOOK_SECTIONS.filter((s) => s.tag === selectedTag);

  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tags.map((tag) => {
          const active = selectedTag === tag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(tag)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {tag === "ALL" ? "全部模块" : tag}
            </button>
          );
        })}
      </div>

      <div className="space-y-3">
        {visibleSections.map((section) => (
          <section
            key={section.id}
            id={`handbook-${section.id}`}
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-zinc-900">
                {section.title}
              </h2>
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600">
                {section.tag}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-500">{section.summary}</p>
            <ul className="mt-3 space-y-2">
              {section.items.map((item) => (
                <li
                  key={item.label}
                  className={`rounded-xl border px-3 py-2 text-xs leading-relaxed ${
                    item.highlight === "warn"
                      ? "border-amber-200 bg-amber-50/70 text-amber-950"
                      : item.highlight === "good"
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                        : "border-zinc-100 bg-zinc-50/80 text-zinc-800"
                  }`}
                >
                  <span className="font-semibold">{item.label}：</span>
                  {item.detail}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
