/** Batas waktu berpikir bot (detik) — dapat diubah admin, maksimal 30. */
export const BOT_THINKING_DEFAULT_SECONDS = 5;
export const BOT_THINKING_MAX_SECONDS = 30;
export const BOT_THINKING_MIN_SECONDS = 1;

/**
 * Kembalikan waktu berpikir bot dalam detik yang selalu berada di 1–30 detik.
 * Nilai tidak valid (NaN, Infinity, non-numerik) → default.
 * Dipakai backend (src/convex/settings.ts) dan hook klien
 * (src/hooks/use-bot-thinking.ts) agar keduanya tidak pernah beda aturan.
 */
export function clampBotThinkingSeconds(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.floor(value) : BOT_THINKING_DEFAULT_SECONDS;
  return Math.min(BOT_THINKING_MAX_SECONDS, Math.max(BOT_THINKING_MIN_SECONDS, n));
}
