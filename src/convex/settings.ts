// Pengaturan tampilan aplikasi — admin dapat memilih kulit (theme) meja & batu domino,
// serta tema WEB (situs) secara keseluruhan untuk halaman selain meja & batu.
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  BOT_THINKING_DEFAULT_SECONDS,
  clampBotThinkingSeconds,
} from "../lib/bot-timing";
import { TILE_SIZES, TILE_STYLES } from "../lib/domino/tile-styles";
import { LANDING_THEMES } from "../lib/domino/landing-themes";
import { SITE_THEMES, dominoThemeForSiteTheme } from "../lib/domino/site-themes";

const APPEARANCE_KEY = "appearance";
const SITE_KEY = "site";
const BOT_KEY = "botThinking";

/** Waktu berpikir bot bawaan (detik) & batas maksimal ada di src/lib/bot-timing.ts. */

/**
 * Theme tampilan aktif (dibaca semua pengunjung; null = gunakan default).
 * `tileStyle` = tema BATU domino (menu "Tema Batu", null = otomatis/ikut tema meja),
 * `tileSize` = ukuran batu domino (null = sedang/bawaan).
 */
export const getAppearance = query({
  args: {},
  handler: async (ctx) => {
    const doc = await ctx.db
      .query("settings")
      .withIndex("by_key", (q: any) => q.eq("key", APPEARANCE_KEY))
      .first();
    return {
      theme: (doc?.theme as string | undefined) ?? null,
      tileStyle: (doc?.tileStyle as string | undefined) ?? null,
      tileSize: (doc?.tileSize as string | undefined) ?? null,
    };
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

/**
 * Ubah TEMA BATU domino dan/atau UKURAN batu domino — KHUSUS ADMIN.
 * Terpisah dari tema meja: hanya field yang dikirim yang diubah, sehingga menu
 * meja tidak ikut berubah. Keduanya opsional (boleh hanya salah satu).
 */
export const setTileAppearance = mutation({
  args: { tileStyle: v.optional(v.string()), tileSize: v.optional(v.string()) },
  handler: async (ctx, { tileStyle, tileSize }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const me = await ctx.db.get(userId);
    if (me?.role !== "admin")
      throw new Error("Hanya admin yang dapat mengubah tema & ukuran batu");
    if (tileStyle !== undefined && !TILE_STYLES.some((s) => s.id === tileStyle))
      throw new Error("Tema batu tidak dikenal");
    if (tileSize !== undefined && !TILE_SIZES.some((s) => s.id === tileSize))
      throw new Error("Ukuran batu tidak dikenal");
    if (tileStyle === undefined && tileSize === undefined)
      throw new Error("Tidak ada pilihan yang diubah");

    const patch: { tileStyle?: string; tileSize?: string; updatedAt: number } = {
      updatedAt: Date.now(),
    };
    if (tileStyle !== undefined) patch.tileStyle = tileStyle;
    if (tileSize !== undefined) patch.tileSize = tileSize;

    const doc = await ctx.db
      .query("settings")
      .withIndex("by_key", (q: any) => q.eq("key", APPEARANCE_KEY))
      .first();
    if (doc) await ctx.db.patch(doc._id, patch);
    else await ctx.db.insert("settings", { key: APPEARANCE_KEY, ...patch });
    return { tileStyle: tileStyle ?? null, tileSize: tileSize ?? null };
  },
});

/**
 * Tema web (situs) aktif + tema LANDING PAGE aktif — dibaca semua pengunjung;
 * null = gunakan default. `theme` = tema situs (menu "Tema Web"),
 * `landing` = tema halaman depan "/" (menu "Landing Page").
 */
export const getSiteAppearance = query({
  args: {},
  handler: async (ctx) => {
    const doc = await ctx.db
      .query("settings")
      .withIndex("by_key", (q: any) => q.eq("key", SITE_KEY))
      .first();
    return {
      theme: (doc?.theme as string | undefined) ?? null,
      landing: (doc?.landing as string | undefined) ?? null,
    };
  },
});

/**
 * Ubah tema web (situs) dan/atau tema LANDING PAGE — KHUSUS ADMIN.
 * Hanya field yang dikirim yang diubah, sehingga memilih tema landing tidak
 * mengubah tema situs (dan sebaliknya).
 *
 * Memilih TEMA WEB juga otomatis menyesuaikan TEMA MEJA & BATU domino ke tema
 * yang serasi (`SiteTheme.dominoThemeId`), sehingga meja tidak lagi tampak lepas
 * dari warna halaman web yang dipilih.
 */
export const setSiteAppearance = mutation({
  args: { theme: v.optional(v.string()), landing: v.optional(v.string()) },
  handler: async (ctx, { theme, landing }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const me = await ctx.db.get(userId);
    if (me?.role !== "admin") throw new Error("Hanya admin yang dapat mengubah tema web");
    if (theme === undefined && landing === undefined)
      throw new Error("Tidak ada pilihan yang diubah");

    const patch: { theme?: string; landing?: string; updatedAt: number } = {
      updatedAt: Date.now(),
    };
    if (theme !== undefined) {
      const clean = theme.trim();
      if (!clean) throw new Error("Tema web tidak valid");
      if (!SITE_THEMES.some((t) => t.id === clean)) throw new Error("Tema web tidak dikenal");
      patch.theme = clean;
    }
    if (landing !== undefined) {
      const clean = landing.trim();
      if (!clean) throw new Error("Tema landing page tidak valid");
      if (!LANDING_THEMES.some((t) => t.id === clean))
        throw new Error("Tema landing page tidak dikenal");
      patch.landing = clean;
    }

    const doc = await ctx.db
      .query("settings")
      .withIndex("by_key", (q: any) => q.eq("key", SITE_KEY))
      .first();
    if (doc) await ctx.db.patch(doc._id, patch);
    else await ctx.db.insert("settings", { key: SITE_KEY, ...patch });

    // Tema web → tema meja: tema meja & batu domino ikut menyesuaikan.
    let tableTheme: string | null = null;
    if (patch.theme) {
      tableTheme = dominoThemeForSiteTheme(patch.theme);
      const appearanceDoc = await ctx.db
        .query("settings")
        .withIndex("by_key", (q: any) => q.eq("key", APPEARANCE_KEY))
        .first();
      if (appearanceDoc)
        await ctx.db.patch(appearanceDoc._id, { theme: tableTheme, updatedAt: Date.now() });
      else
        await ctx.db.insert("settings", {
          key: APPEARANCE_KEY,
          theme: tableTheme,
          updatedAt: Date.now(),
        });
    }

    return { theme: patch.theme ?? null, landing: patch.landing ?? null, tableTheme };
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
