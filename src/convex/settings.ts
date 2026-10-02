// Pengaturan tampilan aplikasi — admin dapat memilih kulit (theme) meja & batu domino,
// serta tema WEB (situs) secara keseluruhan untuk halaman selain meja & batu.
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const APPEARANCE_KEY = "appearance";
const SITE_KEY = "site";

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
