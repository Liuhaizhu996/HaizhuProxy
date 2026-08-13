"use client";

import { create } from "zustand";
import { DEFAULT_BOT_CONFIG } from "@/lib/data";
import type { BotConfig } from "@/lib/types";

interface BotConfigState {
  config: BotConfig;
  setConfig: (c: Partial<BotConfig>) => void;
}

export const useBotConfig = create<BotConfigState>((set) => ({
  config: { ...DEFAULT_BOT_CONFIG },
  setConfig: (c) =>
    set((state) => ({ config: { ...state.config, ...c } })),
}));

/**
 * No-op provider kept for layout compatibility. The store is global,
 * so any component can call `useBotConfig()` directly.
 */
export function BotConfigProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
