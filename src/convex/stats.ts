import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const current = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    return await ctx.db
      .query("userGameStats")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
  },
});

/** Panggilan internal game/turnamen untuk mencatat hasil ronde & set. */
export const record = mutation({
  args: {
    userId: v.id("users"),
    roundsWon: v.number(),
    roundsLost: v.number(),
    apolloCount: v.number(),
    setsWon: v.number(),
    setsLost: v.number(),
  },
  handler: async (ctx, args) => {
    const stats = await ctx.db
      .query("userGameStats")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();
    if (stats) {
      await ctx.db.patch(stats._id, {
        roundsWon: stats.roundsWon + args.roundsWon,
        roundsLost: stats.roundsLost + args.roundsLost,
        apolloCount: stats.apolloCount + args.apolloCount,
        setsWon: stats.setsWon + args.setsWon,
        setsLost: stats.setsLost + args.setsLost,
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("userGameStats", {
        userId: args.userId,
        roundsWon: args.roundsWon,
        roundsLost: args.roundsLost,
        apolloCount: args.apolloCount,
        setsWon: args.setsWon,
        setsLost: args.setsLost,
        tournamentsWon: 0,
        updatedAt: Date.now(),
      });
    }
  },
});

/** Papan peringkat turnamen: gabungkan statistik dengan nama pemain. */
export const leaderboard = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("userGameStats").collect();
    const rows = [];
    for (const s of all) {
      const u = await ctx.db.get(s.userId);
      rows.push({
        userId: s.userId,
        name: u?.name ?? u?.email ?? "Pemain",
        roundsWon: s.roundsWon,
        roundsLost: s.roundsLost,
        apolloCount: s.apolloCount,
        setsWon: s.setsWon,
        tournamentsWon: s.tournamentsWon,
      });
    }
    rows.sort(
      (a, b) =>
        b.tournamentsWon - a.tournamentsWon ||
        b.setsWon - a.setsWon ||
        b.roundsWon - a.roundsWon ||
        b.apolloCount - a.apolloCount,
    );
    return rows;
  },
});

export const clearAll = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const all = await ctx.db.query("userGameStats").collect();
    for (const s of all) await ctx.db.delete(s._id);
  },
});
