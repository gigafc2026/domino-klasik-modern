// ── Tim turnamen partner (2v2) ─────────────────────────────────────────────
// Pembuat tim otomatis menjadi kapten. Kapten mengundang pemain lain
// berdasarkan username, dan kapten pula yang berwenang mendaftarkan timnya
// ke turnamen partner.
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query, type QueryCtx, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

export const TEAM_SIZE = 2;

function norm(username: string): string {
  return username.trim().toLowerCase();
}

async function findUserByUsername(ctx: QueryCtx, username: string) {
  const key = norm(username);
  if (!key) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_username", (q) => q.eq("username", key))
    .first();
}

async function findTeamOf(ctx: QueryCtx, userId: Id<"users">) {
  // Scan kecil: `teams` jauh lebih sedikit daripada pemain, dan pencarian berdasarkan
  // anggota tidak dapat memakai index Convex untuk field array.
  const all = await ctx.db.query("teams").collect();
  return all.find((t) => t.memberIds.includes(userId)) ?? null;
}

async function memberInfo(ctx: QueryCtx, id: Id<"users">, captainId: Id<"users">) {
  const u = await ctx.db.get(id);
  return {
    _id: id,
    name: u?.name ?? null,
    username: u?.username ?? null,
    isCaptain: id === captainId,
  };
}

/** Tim milik saya (atau null) lengkap dengan daftar anggota. */
export const myTeam = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const team = await findTeamOf(ctx, userId);
    if (!team) return null;
    const members = await Promise.all(
      team.memberIds.map((id) => memberInfo(ctx, id, team.captainId)),
    );
    return {
      _id: team._id,
      name: team.name,
      captainId: team.captainId,
      isCaptain: team.captainId === userId,
      members,
      memberCount: team.memberIds.length,
      full: team.memberIds.length >= TEAM_SIZE,
      createdAt: team.createdAt,
    };
  },
});

/** Undangan tim yang menunggu jawaban saya. */
export const pendingInvites = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const invites = await ctx.db
      .query("teamInvites")
      .withIndex("by_invitee", (q) => q.eq("inviteeId", userId))
      .collect();
    const out = [];
    for (const i of invites) {
      if (i.status !== "pending") continue;
      const team = await ctx.db.get(i.teamId);
      const inviter = await ctx.db.get(i.inviterId);
      out.push({
        _id: i._id,
        teamId: i.teamId,
        teamName: team?.name ?? "Tim",
        inviterName: inviter?.name ?? inviter?.username ?? "Kapten",
        createdAt: i.createdAt,
      });
    }
    return out;
  },
});

/** Undangan keluar dari satu tim (hanya bisa dibaca anggota tim tersebut). */
export const sentInvites = query({
  args: { teamId: v.id("teams") },
  handler: async (ctx, { teamId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const team = await ctx.db.get(teamId);
    if (!team || !team.memberIds.includes(userId)) return [];
    const invites = await ctx.db
      .query("teamInvites")
      .withIndex("by_team", (q) => q.eq("teamId", teamId))
      .collect();
    const out = [];
    for (const i of invites) {
      if (i.status !== "pending") continue;
      const u = await ctx.db.get(i.inviteeId);
      out.push({
        _id: i._id,
        inviteeId: i.inviteeId,
        username: u?.username ?? null,
        name: u?.name ?? null,
        createdAt: i.createdAt,
      });
    }
    return out;
  },
});

/** Cek username yang mau diundang (untuk pratinjau sebelum kirim undangan). */
export const lookup = query({
  args: { username: v.string() },
  handler: async (ctx, { username }) => {
    const key = norm(username);
    if (!key) return null;
    const u = await findUserByUsername(ctx, key);
    if (!u) return null;
    const team = await findTeamOf(ctx, u._id);
    return {
      _id: u._id,
      name: u.name ?? null,
      username: u.username ?? null,
      teamId: team?._id ?? null,
      teamName: team?.name ?? null,
    };
  },
});

/** Kembalikan error bila username tidak valid untuk diundang. */
async function resolveInvitee(
  ctx: QueryCtx,
  raw: string,
  meId: Id<"users">,
): Promise<Id<"users">> {
  const u = await findUserByUsername(ctx, raw);
  if (!u) throw new Error(`Pengguna “${raw.trim()}” tidak ditemukan`);
  if (u._id === meId) throw new Error("Tidak bisa mengundang diri sendiri");
  const team = await findTeamOf(ctx, u._id);
  if (team) throw new Error(`${u.username ?? raw} sudah bergabung dengan “${team.name}”`);
  return u._id;
}

/** Buat tim baru — pembuat otomatis kapten. Opsional langsung kirim undangan. */
export const create = mutation({
  args: {
    name: v.string(),
    username: v.optional(v.string()),
  },
  handler: async (ctx, { name, username }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const clean = name.trim();
    if (!clean) throw new Error("Nama tim wajib diisi");
    if (clean.length > 40) throw new Error("Nama tim maksimal 40 karakter");
    if (await findTeamOf(ctx, userId))
      throw new Error("Anda sudah tergabung dalam sebuah tim");

    // Validasi undangan dulu agar tim tidak dibuat setengah jadi.
    let inviteeId: Id<"users"> | null = null;
    if (username?.trim()) inviteeId = await resolveInvitee(ctx, username, userId);

    const teamId = await ctx.db.insert("teams", {
      name: clean,
      captainId: userId,
      memberIds: [userId],
      createdAt: Date.now(),
    });

    if (inviteeId) {
      await ctx.db.insert("teamInvites", {
        teamId,
        inviterId: userId,
        inviteeId,
        status: "pending",
        createdAt: Date.now(),
      });
    }
    return teamId;
  },
});

/** Kapten mengundang pemain lain berdasarkan username. */
export const invite = mutation({
  args: { teamId: v.id("teams"), username: v.string() },
  handler: async (ctx, { teamId, username }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const team = await ctx.db.get(teamId);
    if (!team) throw new Error("Tim tidak ditemukan");
    if (team.captainId !== userId) throw new Error("Hanya kapten yang dapat mengundang");
    if (team.memberIds.length >= TEAM_SIZE)
      throw new Error("Tim sudah penuh (2 pemain)");

    const inviteeId = await resolveInvitee(ctx, username, userId);
    const existing = await ctx.db
      .query("teamInvites")
      .withIndex("by_team_invitee", (q) =>
        q.eq("teamId", teamId).eq("inviteeId", inviteeId),
      )
      .first();
    if (existing && existing.status === "pending")
      throw new Error("Undangan untuk pemain ini masih menunggu jawaban");

    await ctx.db.insert("teamInvites", {
      teamId,
      inviterId: userId,
      inviteeId,
      status: "pending",
      createdAt: Date.now(),
    });
  },
});

/** Undangan yang ditujukan kepada saya: terima atau tolak. */
export const respond = mutation({
  args: { inviteId: v.id("teamInvites"), accept: v.boolean() },
  handler: async (ctx, { inviteId, accept }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const invite = await ctx.db.get(inviteId);
    if (!invite) throw new Error("Undangan tidak ditemukan");
    if (invite.inviteeId !== userId) throw new Error("Undangan ini bukan untuk Anda");
    if (invite.status !== "pending") throw new Error("Undangan sudah dijawab");

    if (!accept) {
      await ctx.db.patch(inviteId, { status: "declined" });
      return;
    }

    if (await findTeamOf(ctx, userId))
      throw new Error("Anda sudah tergabung dalam sebuah tim");
    const team = await ctx.db.get(invite.teamId);
    if (!team) throw new Error("Tim tidak ditemukan");
    if (team.memberIds.length >= TEAM_SIZE)
      throw new Error("Tim sudah penuh — undangan kedaluwarsa");

    await ctx.db.patch(inviteId, { status: "accepted" });
    await ctx.db.patch(team._id, {
      memberIds: [...team.memberIds, userId],
    });
  },
});

/** Kapten membatalkan undangan yang masih menunggu. */
export const cancelInvite = mutation({
  args: { inviteId: v.id("teamInvites") },
  handler: async (ctx, { inviteId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const invite = await ctx.db.get(inviteId);
    if (!invite) throw new Error("Undangan tidak ditemukan");
    if (invite.inviterId !== userId) throw new Error("Bukan undangan Anda");
    if (invite.status !== "pending") throw new Error("Undangan sudah dijawab");
    await ctx.db.delete(inviteId);
  },
});

/** Hapus seluruh undangan milik sebuah tim. */
async function clearInvites(ctx: MutationCtx, teamId: Id<"teams">) {
  const invites = await ctx.db
    .query("teamInvites")
    .withIndex("by_team", (q) => q.eq("teamId", teamId))
    .collect();
  for (const i of invites) await ctx.db.delete(i._id);
}

/** Hapus pendaftaran turnamen partner yang menempel pada tim. */
async function clearRegistrations(ctx: MutationCtx, teamId: Id<"teams">) {
  const regs = await ctx.db
    .query("tournamentRegistrations")
    .withIndex("by_team", (q) => q.eq("teamId", teamId))
    .collect();
  for (const r of regs) await ctx.db.delete(r._id);
}

/** Anggota keluar. Kapten yang keluar membubarkan seluruh tim. */
export const leave = mutation({
  args: { teamId: v.id("teams") },
  handler: async (ctx, { teamId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const team = await ctx.db.get(teamId);
    if (!team) throw new Error("Tim tidak ditemukan");
    if (!team.memberIds.includes(userId)) throw new Error("Anda bukan anggota tim ini");

    if (team.captainId === userId) {
      await clearInvites(ctx, teamId);
      await clearRegistrations(ctx, teamId);
      await ctx.db.delete(teamId);
      return;
    }
    await ctx.db.patch(teamId, {
      memberIds: team.memberIds.filter((id) => id !== userId),
    });
  },
});

/** Kapten membubarkan timnya. */
export const disband = mutation({
  args: { teamId: v.id("teams") },
  handler: async (ctx, { teamId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const team = await ctx.db.get(teamId);
    if (!team) throw new Error("Tim tidak ditemukan");
    if (team.captainId !== userId) throw new Error("Hanya kapten yang dapat membubarkan tim");
    await clearInvites(ctx, teamId);
    await clearRegistrations(ctx, teamId);
    await ctx.db.delete(teamId);
  },
});
