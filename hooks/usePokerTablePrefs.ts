"use client";

import { useSyncExternalStore } from "react";
import {
  getPokerTablePrefsSnapshot,
  getServerPokerTablePrefsSnapshot,
  subscribePokerTablePrefs,
  updatePokerTablePrefs,
} from "@/lib/poker/tablePrefsStore";

export function usePokerTablePrefs() {
  const prefs = useSyncExternalStore(
    subscribePokerTablePrefs,
    getPokerTablePrefsSnapshot,
    getServerPokerTablePrefsSnapshot,
  );
  return { prefs, updatePrefs: updatePokerTablePrefs };
}
