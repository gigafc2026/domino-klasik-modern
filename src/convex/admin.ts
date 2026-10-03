import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

async function requireAdmin(ctx: any) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Harus masuk terlebih dahulu");
  const user = await ctx.db.get(userId);
  if (user?.role !== "admin")
    throw new Error("Hanya admin yang dapat mengakses fitur ini");
  return user;
}

/** Semua pendaftar turnamen + nama (untuk tabel admin). */
export const registrationsWithNames = query({
  args: {},
  handler: async (ctx) => {
    const regs = await ctx.db.query("tournamentRegistrations").collect();
    const rows = [];
    for (const r of regs) {
      const u = await ctx.db.get(r.userId);
      rows.push({
        _id: r._id,
        tournamentId: r.tournamentId,
        userId: r.userId,
        teamId: r.teamId ?? null,
        name: u?.name ?? u?.email ?? "Tamu",
        image: u?.image ?? null,
        createdAt: r.createdAt,
      });
    }
    return rows;
  },
});

// ── Berita ────────────────────────────────────────────────────────────────

export const createNews = mutation({
  args: {
    title: v.string(),
    summary: v.string(),
    content: v.string(),
    category: v.string(),
    author: v.string(),
    imageEmoji: v.optional(v.string()),
    published: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const now = Date.now();
    return await ctx.db.insert("news", {
      ...args,
      publishedAt: args.published ? now : undefined,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateNews = mutation({
  args: {
    id: v.id("news"),
    title: v.string(),
    summary: v.string(),
    content: v.string(),
    category: v.string(),
    author: v.string(),
    imageEmoji: v.optional(v.string()),
    published: v.boolean(),
  },
  handler: async (ctx, { id, ...rest }) => {
    await requireAdmin(ctx);
    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Berita tidak ditemukan");
    await ctx.db.patch(id, {
      ...rest,
      publishedAt:
        rest.published && !existing.publishedAt
          ? Date.now()
          : existing.publishedAt,
      updatedAt: Date.now(),
    });
  },
});

export const deleteNews = mutation({
  args: { id: v.id("news") },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    await ctx.db.delete(id);
  },
});
