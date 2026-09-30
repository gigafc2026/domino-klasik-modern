import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const listAll = query({
  args: {},
  handler: async (ctx) => await ctx.db.query("tournaments").order("desc").collect(),
});

export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("tournaments").order("desc").collect();
    return all.filter((t) => t.status !== "completed");
  },
});

export const get = query({
  args: { id: v.id("tournaments") },
  handler: async (ctx, { id }) => await ctx.db.get(id),
});

export const create = mutation({
  args: {
    name: v.string(),
    description: v.string(),
    prizePool: v.string(),
    startsAt: v.number(),
    maxPlayers: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    return await ctx.db.insert("tournaments", {
      ...args,
      status: "open",
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("tournaments"),
    name: v.string(),
    description: v.string(),
    prizePool: v.string(),
    startsAt: v.number(),
    maxPlayers: v.number(),
    status: v.union(
      v.literal("open"),
      v.literal("ongoing"),
      v.literal("completed"),
    ),
  },
  handler: async (ctx, { id, ...rest }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    await ctx.db.patch(id, rest);
  },
});

export const remove = mutation({
  args: { id: v.id("tournaments") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const regs = await ctx.db
      .query("tournamentRegistrations")
      .withIndex("by_tournament", (q) => q.eq("tournamentId", id))
      .collect();
    for (const r of regs) await ctx.db.delete(r._id);
    await ctx.db.delete(id);
  },
});

export const register = mutation({
  args: { tournamentId: v.id("tournaments") },
  handler: async (ctx, { tournamentId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const tournament = await ctx.db.get(tournamentId);
    if (!tournament) throw new Error("Turnamen tidak ditemukan");
    if (tournament.status !== "open")
      throw new Error("Pendaftaran turnamen ini sudah ditutup");

    const existing = await ctx.db
      .query("tournamentRegistrations")
      .withIndex("by_tournament_user", (q) =>
        q.eq("tournamentId", tournamentId).eq("userId", userId),
      )
      .first();
    if (existing) return existing._id;

    return await ctx.db.insert("tournamentRegistrations", {
      tournamentId,
      userId,
      createdAt: Date.now(),
    });
  },
});

export const unregister = mutation({
  args: { tournamentId: v.id("tournaments") },
  handler: async (ctx, { tournamentId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const existing = await ctx.db
      .query("tournamentRegistrations")
      .withIndex("by_tournament_user", (q) =>
        q.eq("tournamentId", tournamentId).eq("userId", userId),
      )
      .first();
    if (existing) await ctx.db.delete(existing._id);
  },
});

export const setWinner = mutation({
  args: { id: v.id("tournaments"), winnerId: v.optional(v.id("users")) },
  handler: async (ctx, { id, winnerId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    await ctx.db.patch(id, { winnerId, status: "completed" });
    if (winnerId) {
      const stats = await ctx.db
        .query("userGameStats")
        .withIndex("by_user", (q) => q.eq("userId", winnerId))
        .first();
      if (stats) {
        await ctx.db.patch(stats._id, {
          tournamentsWon: stats.tournamentsWon + 1,
          updatedAt: Date.now(),
        });
      } else {
        await ctx.db.insert("userGameStats", {
          userId: winnerId,
          roundsWon: 0,
          roundsLost: 0,
          apolloCount: 0,
          setsWon: 0,
          setsLost: 0,
          tournamentsWon: 1,
          updatedAt: Date.now(),
        });
      }
    }
  },
});

export const myRegistrations = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    return await ctx.db
      .query("tournamentRegistrations")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
  },
});

export const registrationCount = query({
  args: { tournamentId: v.id("tournaments") },
  handler: async (ctx, { tournamentId }) =>
    (
      await ctx.db
        .query("tournamentRegistrations")
        .withIndex("by_tournament", (q) => q.eq("tournamentId", tournamentId))
        .collect()
    ).length,
});
