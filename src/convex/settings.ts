// Pengaturan tampilan aplikasi — admin dapat memilih kulit (theme) meja & batu domino,
// serta tema WEB (situs) secara keseluruhan untuk halaman selain meja & batu.
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  BOT_THINKING_DEFAULT_SECONDS,
  clampBotThinkingSeconds,
} from "../lib/bot-timing";

const APPEARANCE_KEY = "appearance";
const SITE_KEY = "site";
const BOT_KEY = "botThinking";

/** Waktu berpikir bot bawaan (detik) & batas maksimal ada di src/lib/bot-timing.ts. */

/** Theme tampilan aktif (dibaca semua pengunjung; null = gunakan default). */
export const getAppearance = query({
  args: {},
  handler: async (ctx) => {
    const doc = await ctx.db
      .query("settings")
      .withIndex("by_key", (q: any) => q.eq("key", APPEARANCE_KEY))
      .first();
    return { theme: (doc?.theme as string | undefined) ?? null };
  },
});

/** Ubah theme tampilan — KHUSUS ADMIN. */
export const setAppearance = mutation({
  args: { theme: v.string() },
  handler: async (ctx, { theme }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const me = await ctx.db.get(userId);
    if (me?.role !== "admin") throw new Error("Hanya admin yang dapat mengubah tampilan");
    const clean = theme.trim();
    if (!clean) throw new Error("Theme tidak valid");
    const doc = await ctx.db
      .query("settings")
      .withIndex("by_key", (q: any) => q.eq("key", APPEARANCE_KEY))
      .first();
    if (doc) await ctx.db.patch(doc._id, { theme: clean, updatedAt: Date.now() });
    else await ctx.db.insert("settings", { key: APPEARANCE_KEY, theme: clean, updatedAt: Date.now() });
    return clean;
  },
});

/** Tema web (situs) aktif — dibaca semua pengunjung; null = gunakan default. */
export const getSiteAppearance = query({
  args: {},
  handler: async (ctx) => {
    const doc = await ctx.db
      .query("settings")
      .withIndex("by_key", (q: any) => q.eq("key", SITE_KEY))
      .first();
    return { theme: (doc?.theme as string | undefined) ?? null };
  },
});

/** Ubah tema web (situs) — KHUSUS ADMIN. */
export const setSiteAppearance = mutation({
  args: { theme: v.string() },
  handler: async (ctx, { theme }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const me = await ctx.db.get(userId);
    if (me?.role !== "admin") throw new Error("Hanya admin yang dapat mengubah tema web");
    const clean = theme.trim();
    if (!clean) throw new Error("Tema web tidak valid");
    const doc = await ctx.db
      .query("settings")
      .withIndex("by_key", (q: any) => q.eq("key", SITE_KEY))
      .first();
    if (doc) await ctx.db.patch(doc._id, { theme: clean, updatedAt: Date.now() });
    else await ctx.db.insert("settings", { key: SITE_KEY, theme: clean, updatedAt: Date.now() });
    return clean;
  },
});

/**
 * Waktu berpikir bot (detik) yang dipakai semua mode — dibaca semua pengunjung.
 * Selalu dibatasi maksimal 30 detik dan minimal 1 detik.
 */
export const getBotThinking = query({
  args: {},
  handler: async (ctx) => {
    const doc = await ctx.db
      .query("settings")
      .withIndex("by_key", (q: any) => q.eq("key", BOT_KEY))
      .first();
    const raw = doc?.value;
    return { seconds: clampBotThinkingSeconds(typeof raw === "number" ? raw : BOT_THINKING_DEFAULT_SECONDS) };
  },
});

/** Ubah waktu berpikir bot (1–30 detik) — KHUSUS ADMIN. */
export const setBotThinking = mutation({
  args: { seconds: v.number() },
  handler: async (ctx, { seconds }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const me = await ctx.db.get(userId);
    if (me?.role !== "admin")
      throw new Error("Hanya admin yang dapat mengubah waktu berpikir bot");
    if (!Number.isFinite(seconds)) throw new Error("Nilai tidak valid");
    const clean = clampBotThinkingSeconds(seconds);
    const doc = await ctx.db
      .query("settings")
      .withIndex("by_key", (q: any) => q.eq("key", BOT_KEY))
      .first();
    if (doc) await ctx.db.patch(doc._id, { value: clean, updatedAt: Date.now() });
    else await ctx.db.insert("settings", { key: BOT_KEY, value: clean, updatedAt: Date.now() });
    return { seconds: clean };
  },
});
