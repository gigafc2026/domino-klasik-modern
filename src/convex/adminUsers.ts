import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/** Daftar semua user (untuk admin). */
export const listAll = query({
  args: {},
  handler: async (ctx) => await ctx.db.query("users").order("desc").collect(),
});

/** Apakah sudah ada admin di aplikasi ini. */
export const adminExists = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("users").collect();
    return all.some((u) => u.role === "admin");
  },
});

/**
 * Bootstrap admin: bila belum ada admin sama sekali, pengunjung pertama yang
 * mengklaim menjadi admin. Setelah ada admin, klaim ini ditolak.
 */
export const claimAdmin = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const all = await ctx.db.query("users").collect();
    if (all.some((u) => u.role === "admin"))
      throw new Error("Admin sudah ada. Minta admin yang ada untuk mengangkat Anda.");
    await ctx.db.patch(userId, { role: "admin" });
  },
});

export const get = query({
  args: { id: v.id("users") },
  handler: async (ctx, { id }) => await ctx.db.get(id),
});

/** Ganti peran user (admin only). */
export const setRole = mutation({
  args: {
    userId: v.id("users"),
    role: v.union(v.literal("admin"), v.literal("user"), v.literal("member")),
  },
  handler: async (ctx, { userId, role }) => {
    const caller = await getAuthUserId(ctx);
    if (caller === null) throw new Error("Harus masuk terlebih dahulu");
    const callerUser = await ctx.db.get(caller);
    if (callerUser?.role !== "admin")
      throw new Error("Hanya admin yang dapat mengubah peran");
    await ctx.db.patch(userId, { role });
  },
});

export const setName = mutation({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    await ctx.db.patch(userId, { name });
  },
});

export const remove = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const caller = await getAuthUserId(ctx);
    if (caller === null) throw new Error("Harus masuk terlebih dahulu");
    const callerUser = await ctx.db.get(caller);
    if (callerUser?.role !== "admin")
      throw new Error("Hanya admin yang dapat menghapus user");
    if (caller === userId) throw new Error("Tidak dapat menghapus akun sendiri");
    const stats = await ctx.db
      .query("userGameStats")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (stats) await ctx.db.delete(stats._id);
    const regs = await ctx.db
      .query("tournamentRegistrations")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    for (const r of regs) await ctx.db.delete(r._id);

    // Rapikan data tim partner: kapten yang dihapus membubarkan timnya,
    // anggota biasa cukup dikeluarkan dari daftar anggota.
    const teams = await ctx.db.query("teams").collect();
    const team = teams.find((t) => t.memberIds.includes(userId)) ?? null;
    if (team) {
      const teamRegs = await ctx.db
        .query("tournamentRegistrations")
        .withIndex("by_team", (q) => q.eq("teamId", team._id))
        .collect();
      const teamInvites = await ctx.db
        .query("teamInvites")
        .withIndex("by_team", (q) => q.eq("teamId", team._id))
        .collect();
      for (const r of teamRegs) await ctx.db.delete(r._id);
      for (const i of teamInvites) await ctx.db.delete(i._id);
      if (team.captainId === userId) {
        await ctx.db.delete(team._id);
      } else {
        await ctx.db.patch(team._id, {
          memberIds: team.memberIds.filter((id) => id !== userId),
        });
      }
    }
    // Undangan yang menyangkut user ini ikut dibersihkan.
    const myInvites = await ctx.db
      .query("teamInvites")
      .withIndex("by_invitee", (q) => q.eq("inviteeId", userId))
      .collect();
    for (const i of myInvites) await ctx.db.delete(i._id);

    await ctx.db.delete(userId);
  },
});
