import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";

/**
 * Jadwalkan otomatis-mulai tepat pada `startsAt`.
 * Job ini idempotent: kalau jadwal digeser admin, ia menata ulang dirinya;
 * kalau status sudah bukan "open", ia batal sendiri.
 */
async function scheduleAutoStart(ctx: any, id: any, startsAt: number): Promise<void> {
  await ctx.scheduler.runAt(Math.max(startsAt, Date.now()), internal.tournaments.autoStartTournament, { id });
}

/** Khusus admin — untuk aksi pengujian seperti menambah bot turnamen. */
async function requireAdmin(ctx: any): Promise<void> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Harus masuk terlebih dahulu");
  const me = await ctx.db.get(userId);
  if (me?.role !== "admin")
    throw new Error("Hanya admin yang dapat mengubah turnamen");
}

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
    type: v.optional(
      v.union(v.literal("single"), v.literal("partner")),
    ),
  },
  handler: async (ctx, { type, ...args }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const id = await ctx.db.insert("tournaments", {
      ...args,
      type: type ?? "single",
      status: "open",
      createdAt: Date.now(),
    });
    // Mulai otomatis saat jadwal tiba — tanpa menunggu admin membuka panel.
    await scheduleAutoStart(ctx, id, args.startsAt);
    return id;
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
    type: v.optional(
      v.union(v.literal("single"), v.literal("partner")),
    ),
    status: v.union(
      v.literal("open"),
      v.literal("ongoing"),
      v.literal("completed"),
    ),
  },
  handler: async (ctx, { id, type, ...rest }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    await ctx.db.patch(id, { ...rest, type: type ?? "single" });
    // (Re)jadwalkan auto-start hanya selama pendaftaran masih terbuka.
    if (rest.status === "open") await scheduleAutoStart(ctx, id, rest.startsAt);
  },
});

/**
 * Dijalankan Convex scheduler tepat pada `startsAt`.
 * Idempotent & aman terhadap perubahan jadwal:
 * - status sudah "ongoing"/"completed" → batal;
 * - jadwal digeser ke masa depan → tata ulang diri ke jadwal baru;
 * - jadwal tercapai → tutup pendaftaran & mulai turnamen.
 */
export const autoStartTournament = internalMutation({
  args: { id: v.id("tournaments") },
  handler: async (ctx, { id }) => {
    const t = await ctx.db.get(id);
    if (!t || t.status !== "open") return;
    const now = Date.now();
    if (t.startsAt > now) {
      await scheduleAutoStart(ctx, id, t.startsAt);
      return;
    }
    await ctx.db.patch(id, { status: "ongoing" });
  },
});

/**
 * Jaring pengaman server-side: buka pendaftaran turnamen yang lewat jadwal
 * (data lama/seed yang tidak punya job terjadwal). Dipanggil cron tiap menit.
 */
export const sweepOverdue = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const open = await ctx.db
      .query("tournaments")
      .withIndex("by_status", (q) => q.eq("status", "open"))
      .collect();
    for (const t of open) {
      if (t.startsAt <= now) await ctx.db.patch(t._id, { status: "ongoing" });
    }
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

/**
 * Atur jumlah peserta bot pada turnamen — KHUSUS ADMIN.
 * Dipakai untuk pengujian alur turnamen tanpa pemain sungguhan.
 * `bots` dibatasi 0..maxPlayers (single = bot pemain, partner = tim bot).
 */
export const setBots = mutation({
  args: { id: v.id("tournaments"), bots: v.number() },
  handler: async (ctx, { id, bots }) => {
    await requireAdmin(ctx);
    const tournament = await ctx.db.get(id);
    if (!tournament) throw new Error("Turnamen tidak ditemukan");
    const capped = Math.max(0, Math.min(Math.floor(bots), tournament.maxPlayers));
    await ctx.db.patch(id, { bots: capped });
    return capped;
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

    // ── Turnamen partner (2v2): hanya kapten yang mendaftarkan timnya ───
    if ((tournament.type ?? "single") === "partner") {
      const teams = await ctx.db.query("teams").collect();
      const team = teams.find((t) => t.memberIds.includes(userId));
      if (!team) throw new Error("Buat tim dulu untuk mengikuti turnamen partner");
      if (team.captainId !== userId)
        throw new Error("Hanya kapten tim yang dapat mendaftarkan tim");
      if (team.memberIds.length < 2)
        throw new Error("Tim harus berisi 2 pemain — undang partner Anda dulu");

      const regs = await ctx.db
        .query("tournamentRegistrations")
        .withIndex("by_tournament", (q) => q.eq("tournamentId", tournamentId))
        .collect();
      if (regs.some((r) => r.teamId === team._id)) return; // sudah terdaftar

      const now = Date.now();
      for (const memberId of team.memberIds) {
        await ctx.db.insert("tournamentRegistrations", {
          tournamentId,
          userId: memberId,
          teamId: team._id,
          createdAt: now,
        });
      }
      return;
    }

    // ── Turnamen single (1v3): pendaftaran mandiri ─────────────────────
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
    const tournament = await ctx.db.get(tournamentId);
    const isPartner = (tournament?.type ?? "single") === "partner";

    if (isPartner) {
      const teams = await ctx.db.query("teams").collect();
      const team = teams.find((t) => t.memberIds.includes(userId));
      if (!team) return;
      if (team.captainId !== userId)
        throw new Error("Hanya kapten tim yang dapat membatalkan pendaftaran");
      const regs = await ctx.db
        .query("tournamentRegistrations")
        .withIndex("by_team", (q) => q.eq("teamId", team._id))
        .collect();
      for (const r of regs) if (r.tournamentId === tournamentId) await ctx.db.delete(r._id);
      return;
    }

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
  handler: async (ctx, { tournamentId }) => {
    const tournament = await ctx.db.get(tournamentId);
    const regs = await ctx.db
      .query("tournamentRegistrations")
      .withIndex("by_tournament", (q) => q.eq("tournamentId", tournamentId))
      .collect();
    const bots = tournament?.bots ?? 0;
    // Turnamen partner dihitung per tim, bukan per pemain.
    if ((tournament?.type ?? "single") === "partner")
      return new Set(regs.map((r) => r.teamId ?? r.userId)).size + bots;
    return regs.length + bots;
  },
});

const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newRoomCode(): string {
  let code = "";
  for (let i = 0; i < 4; i++)
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  return code;
}

/**
 * Masuk ke meja permainan turnamen yang sedang berlangsung.
 * Mengembalikan kode ruang (practiceRooms) untuk dibuka di /latihan-online.
 * - Hanya peserta terdaftar yang boleh masuk.
 * - Bila sudah duduk di meja turnamen (waiting/playing) → kembali ke meja itu.
 * - Tim partner diprioritaskan satu meja & posisi berhadapan (slot m ↔ m+2).
 * - Meja baru dibuat bila semua meja penuh (turnamen > 4 peserta).
 */
export const enterTournament = mutation({
  args: { tournamentId: v.id("tournaments") },
  handler: async (ctx, { tournamentId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const t = await ctx.db.get(tournamentId);
    if (!t) throw new Error("Turnamen tidak ditemukan");
    if (t.status !== "ongoing")
      throw new Error("Turnamen belum dimulai atau sudah selesai");

    // Khusus peserta: pendaftaran diri (single) atau baris tim (partner).
    const reg = await ctx.db
      .query("tournamentRegistrations")
      .withIndex("by_tournament_user", (q) =>
        q.eq("tournamentId", tournamentId).eq("userId", userId),
      )
      .first();
    if (!reg) throw new Error("Anda bukan peserta turnamen ini");

    const isPartner = (t.type ?? "single") === "partner";
    const rooms = (await ctx.db.query("practiceRooms").collect()).filter(
      (r: any) => r.tournamentId === tournamentId,
    );

    // Sudah punya meja (tunggu/bermain) → langsung kembali ke kode itu.
    const mine = rooms.find(
      (r: any) => r.status !== "finished" && r.playerIds.includes(userId),
    );
    if (mine) return mine.code;

    const hasFreeSeat = (r: any) => r.playerIds.some((p: string | null) => p === null);

    // Partner: cari meja yang sudah berisi rekan setim, agar satu tim satu meja.
    let teammates: string[] = [];
    if (isPartner) {
      const teams = await ctx.db.query("teams").collect();
      const myTeam = teams.find((tm) => tm.memberIds.includes(userId));
      if (myTeam) teammates = myTeam.memberIds.filter((m) => m !== userId);
    }
    const waiting = rooms.filter((r: any) => r.status === "waiting");
    const withMate = waiting.find(
      (r: any) => hasFreeSeat(r) && teammates.some((m) => r.playerIds.includes(m)),
    );
    const target = withMate ?? waiting.find(hasFreeSeat);

    if (target) {
      const playerIds = [...target.playerIds];
      let slot = playerIds.indexOf(null);
      if (withMate) {
        // Posisi berhadapan: slot m ↔ (m + 2) % 4 — satu tim satu pasangan sumbu.
        const mateSlot = playerIds.findIndex((p) => teammates.includes(p as string));
        if (mateSlot >= 0) {
          const opposite = (mateSlot + 2) % 4;
          if (playerIds[opposite] === null) slot = opposite;
        }
      }
      playerIds[slot] = userId;
      await ctx.db.patch(target._id, { playerIds, updatedAt: Date.now() });
      return target.code;
    }

    // Semua meja penuh → buat meja turnamen baru.
    let code = newRoomCode();
    for (let i = 0; i < 8; i++) {
      const taken = await ctx.db
        .query("practiceRooms")
        .withIndex("by_code", (q) => q.eq("code", code))
        .first();
      if (!taken) break;
      code = newRoomCode();
    }
    const extra = rooms.length > 0 ? ` · Meja ${rooms.length + 1}` : "";
    await ctx.db.insert("practiceRooms", {
      code,
      title: `Turnamen · ${t.name.slice(0, 44)}${extra}`,
      mode: isPartner ? "ganda" : "single",
      status: "waiting",
      playerIds: [userId, null, null, null],
      botSlots: [],
      createdBy: userId,
      tournamentId,
      updatedAt: Date.now(),
    });
    return code;
  },
});
