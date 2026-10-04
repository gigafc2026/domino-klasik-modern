import { api } from "@/convex/_generated/api";
import { useQuery } from "convex/react";
import {
  BOT_THINKING_DEFAULT_SECONDS,
  clampBotThinkingSeconds,
} from "@/lib/bot-timing";

/** Waktu berpikir bot bawaan (ms) bila pengaturan admin belum termuat. */
export const BOT_THINKING_DEFAULT_MS = BOT_THINKING_DEFAULT_SECONDS * 1000;

/**
 * Waktu berpikir bot (dalam ms) sesuai pengaturan admin — berlaku untuk semua
 * mode (2v2 vs bot, 1v3 vs bot, dan latihan online). Selalu dibatasi 1–30 detik.
 */
export function useBotThinkingMs(): number {
  const q = useQuery(api.settings.getBotThinking, {});
  return clampBotThinkingSeconds(q?.seconds) * 1000;
}
