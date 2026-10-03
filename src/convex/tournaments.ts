import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import {
  graceEndsAt,
  isRegistrationClosed,
  registrationClosesAt,
} from "../lib/domino/tournament-timeline";

/**
 * Jadwalkan otomatis-mulai tepat pada `startsAt`.
 * Job ini idempotent: kalau jadwal digeser admin, ia menata ulang dirinya;
 * kalau status sudah bukan "open", ia batal sendiri.
 */
async function scheduleAutoStart(ctx: any, id: any, startsAt: number): Promise<void> {
  await ctx.scheduler.runAt(Math.max(startsAt, Date.now()), internal.tournaments.autoStartTournament, { id });
}

/**
 * Jadwalkan tutup pendaftaran + pembagian bagan tepat pada T-5 menit
 * (`registrationClosesAt`). Idempotent seperti scheduleAutoStart.
 */
async function scheduleBracketSplit(ctx: MutationCtx, id: Id<"tournaments">, startsAt: number): Promise<void> {
  await ctx.scheduler.runAt(
    Math.max(registrationClosesAt(startsAt), Date.now()),
    internal.tournaments.closeRegistration,
    { id },
  );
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
    // Tutup pendaftaran + bagi bagan otomatis 5 menit sebelum jadwal.
    await scheduleBracketSplit(ctx, id, args.startsAt);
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
      v.literal("cancelled"),
    ),
  },
  handler: async (ctx, { id, type, ...rest }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    await ctx.db.patch(id, { ...rest, type: type ?? "single" });
    // (Re)jadwalkan auto-start & pembagian bagan hanya selama masih terbuka.
    if (rest.status === "open") {
      await scheduleAutoStart(ctx, id, rest.startsAt);
      await scheduleBracketSplit(ctx, id, rest.startsAt);
    }
  },
});

/** Total peserta terdaftar + bot — single dihitung per pemain, partner per tim. */
async function participantTotal(ctx: QueryCtx, t: Doc<"tournaments">): Promise<number> {
  const regs = await ctx.db
    .query("tournamentRegistrations")
    .withIndex("by_tournament", (q) => q.eq("tournamentId", t._id))
    .collect();
  const human =
    (t.type ?? "single") === "partner"
      ? new Set(regs.map((r) => r.teamId ?? r.userId)).size
      : regs.length;
  return human + (t.bots ?? 0);
}

/**
 * Tutup pendaftaran tepat pada T-5 menit sebelum jadwal mulai:
 * - kuota (maxPlayers) belum terpenuhi oleh user/bot → turnamen otomatis
 *   berstatus "cancelled" (dibatalkan);
 * - kuota terpenuhi → bagi bagan pertandingan: N peserta → N/4 meja
 *   (4 kursi per meja; partner = 2 tim per meja).
 * Idempotent: bila status bukan "open" atau bagan sudah dibagi, batal sendiri.
 */
async function processRegistrationClose(ctx: MutationCtx, t: Doc<"tournaments">): Promise<void> {
  if (t.status !== "open" || t.bracket) return;
  if (Date.now() < registrationClosesAt(t.startsAt)) {
    await scheduleBracketSplit(ctx, t._id, t.startsAt);
    return;
  }
  const count = await participantTotal(ctx, t);
  if (count < t.maxPlayers) {
    await ctx.db.patch(t._id, { status: "cancelled" });
    return;
  }
  await splitBracket(ctx, t);
}

/**
 * Bagi peserta menjadi meja pertandingan (round-robin sesuai urutan
 * pendaftaran; bot disebar merata antar meja). Kursi peserta hanya
 * DIALOKASI di bagan — manusia duduk saat mengklik "Masuk Ke Pertandingan",
 * dan kursi yang belum diduduki diisi otomatis ("ghost") saat pertandingan
 * dipaksa mulai (jadwal + 3 menit).
 */
async function splitBracket(ctx: MutationCtx, t: Doc<"tournaments">): Promise<void> {
  const isPartner = (t.type ?? "single") === "partner";
  const regs = await ctx.db
    .query("tournamentRegistrations")
    .withIndex("by_tournament", (q) => q.eq("tournamentId", t._id))
    .collect();
  regs.sort((a, b) => a.createdAt - b.createdAt);

  type Unit = { seats: number; members: Id<"users">[]; bot: boolean };
  const units: Unit[] = [];
  if (isPartner) {
    // Satu unit = satu tim (2 anggota, duduk berhadapan di kursi m ↔ m+2).
    const order: string[] = [];
    const teams = new Map<string, Id<"users">[]>();
    for (const r of regs) {
      const key = String(r.teamId ?? r.userId);
      if (!teams.has(key)) {
        teams.set(key, []);
        order.push(key);
      }
      const list = teams.get(key)!;
      if (!list.includes(r.userId)) list.push(r.userId);
    }
    for (const key of order)
      units.push({ seats: 2, members: teams.get(key)!.slice(0, 2), bot: false });
    for (let i = 0; i < (t.bots ?? 0); i++)
      units.push({ seats: 2, members: [], bot: true });
  } else {
    for (const r of regs) units.push({ seats: 1, members: [r.userId], bot: false });
    for (let i = 0; i < (t.bots ?? 0); i++)
      units.push({ seats: 1, members: [], bot: true });
  }

  const totalSeats = units.reduce((s, u) => s + u.seats, 0);
  const tableCount = Math.max(1, Math.ceil(totalSeats / 4));
  const tables = Array.from({ length: tableCount }, (_, i) => ({
    no: i + 1,
    playerIds: [null, null, null, null] as (Id<"users"> | null)[],
    botSlots: [] as number[],
    filled: 0, // slot berikutnya (single) / jumlah tim (partner) di meja ini
  }));

  units.forEach((u, i) => {
    const table = tables[i % tableCount];
    if (isPartner) {
      // Pasangan berhadapan: tim-1 → kursi 0 & 2, tim-2 → kursi 1 & 3.
      const slots = table.filled === 0 ? [0, 2] : [1, 3];
      table.filled += 1;
      if (u.bot) table.botSlots.push(...slots);
      else
        u.members.forEach((m, k) => {
          if (slots[k] !== undefined) table.playerIds[slots[k]] = m;
        });
    } else {
      const slot = table.filled;
      table.filled += 1;
      if (u.bot) table.botSlots.push(slot);
      else table.playerIds[slot] = u.members[0] ?? null;
    }
  });

  const now = Date.now();
  const bracket: {
    no: number;
    code: string;
    playerIds: (Id<"users"> | null)[];
    botSlots: number[];
  }[] = [];
  for (const table of tables) {
    let code = newRoomCode();
    for (let i = 0; i < 8; i++) {
      const taken = await ctx.db
        .query("practiceRooms")
        .withIndex("by_code", (q) => q.eq("code", code))
        .first();
      if (!taken) break;
      code = newRoomCode();
    }
    const extra = tableCount > 1 ? ` · Meja ${table.no}` : "";
    await ctx.db.insert("practiceRooms", {
      code,
      title: `Turnamen · ${t.name.slice(0, 44)}${extra}`,
      mode: isPartner ? "ganda" : "single",
      status: "waiting",
      playerIds: [null, null, null, null],
      botSlots: table.botSlots,
      tournamentId: t._id,
      updatedAt: now,
    });
    // Lempar otomatis bila meja belum lengkap saat jadwal + 3 menit tiba.
    await ctx.scheduler.runAfter(
      Math.max(0, graceEndsAt(t.startsAt) - now),
      internal.practice.maybeAutoStart,
      { code },
    );
    bracket.push({
      no: table.no,
      code,
      playerIds: table.playerIds,
      botSlots: table.botSlots,
    });
  }
  await ctx.db.patch(t._id, { bracket });
}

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
    let t = await ctx.db.get(id);
    if (!t || t.status !== "open") return;
    const now = Date.now();
    if (t.startsAt > now) {
      await scheduleAutoStart(ctx, id, t.startsAt);
      return;
    }
    // Tutup pendaftaran (T-5) belum sempat diproses → proses dulu:
    // turnamen bisa jadi DIBATALKAN karena kuota tidak mencukupi.
    if (!t.bracket) {
      await processRegistrationClose(ctx, t);
      t = await ctx.db.get(id);
      if (!t || t.status !== "open") return;
    }
    await ctx.db.patch(id, { status: "ongoing" });
    await ensureFirstTable(ctx, t);
  },
});

/**
 * Job terjadwal pada T-5 menit (`registrationClosesAt`): tutup pendaftaran,
 * lalu batalkan turnamen (kuota kurang) atau bagi bagan pertandingan.
 */
export const closeRegistration = internalMutation({
  args: { id: v.id("tournaments") },
  handler: async (ctx, { id }) => {
    const t = await ctx.db.get(id);
    if (!t) return;
    await processRegistrationClose(ctx, t);
  },
});

/**
 * Jaring pengaman server-side: proses tutup pendaftaran (T-5: batalkan
 * bila kuota kurang, atau bagi bagan) dan auto-start turnamen yang lewat
 * jadwal (data lama/seed tanpa job terjadwal). Dipanggil cron tiap menit.
 */
export const sweepOverdue = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const open = await ctx.db
      .query("tournaments")
      .withIndex("by_status", (q) => q.eq("status", "open"))
      .collect();
    for (const t0 of open) {
      // T-5 menit: tutup pendaftaran → batalkan (kuota kurang) atau bagi bagan.
      if (!t0.bracket && now >= registrationClosesAt(t0.startsAt)) {
        await processRegistrationClose(ctx, t0);
      }
      const t = await ctx.db.get(t0._id);
      if (t && t.status === "open" && t.startsAt <= now) {
        await ctx.db.patch(t._id, { status: "ongoing" });
        await ensureFirstTable(ctx, t);
      }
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
    // Meja bagan turnamen ikut dibersihkan.
    const rooms = (await ctx.db.query("practiceRooms").collect()).filter(
      (r) => r.tournamentId === id,
    );
    for (const r of rooms) await ctx.db.delete(r._id);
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
    if (tournament.bracket) throw new Error("Bagan sudah dibagi — jumlah bot dikunci");
    const capped = Math.max(0, Math.min(Math.floor(bots), tournament.maxPlayers));
    await ctx.db.patch(id, { bots: capped });
    // Turnamen pernah dibatalkan karena kuota kurang → evaluasi ulang:
    // bila kini kuota terpenuhi, bagan dibagi (atau jadwal ulang bila belum T-5).
    const after = await ctx.db.get(id);
    if (after && after.status === "cancelled" && !after.bracket) {
      const count = await participantTotal(ctx, after);
      if (count >= after.maxPlayers) {
        await ctx.db.patch(id, { status: "open" });
        const reopened = await ctx.db.get(id);
        if (reopened) await processRegistrationClose(ctx, reopened);
      }
    }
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
    // Linimasa: pendaftaran ditutup 5 menit sebelum jadwal mulai.
    if (isRegistrationClosed(tournament.startsAt))
      throw new Error(
        "Pendaftaran ditutup — turnamen mulai dalam kurang dari 5 menit",
      );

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

      // Kuota: total tim (user + bot) dibatasi maxPlayers.
      const teamCount = new Set(regs.map((r) => r.teamId ?? r.userId)).size;
      if (teamCount + (tournament.bots ?? 0) >= tournament.maxPlayers)
        throw new Error("Kuota penuh — turnamen ini sudah mencapai batas peserta.");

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

    // Kuota: total peserta (user + bot) dibatasi maxPlayers.
    const singleRegs = await ctx.db
      .query("tournamentRegistrations")
      .withIndex("by_tournament", (q) => q.eq("tournamentId", tournamentId))
      .collect();
    if (singleRegs.length + (tournament.bots ?? 0) >= tournament.maxPlayers)
      throw new Error("Kuota penuh — turnamen ini sudah mencapai batas peserta.");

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
    if (!tournament) return;
    // Linimasa: setelah pendaftaran ditutup (5 menit sebelum mulai), roster dikunci.
    if (isRegistrationClosed(tournament.startsAt))
      throw new Error(
        "Pendaftaran sudah ditutup — pembatalan tidak dapat dilakukan lagi",
      );
    const isPartner = (tournament.type ?? "single") === "partner";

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
    if (!tournament) return 0;
    // Satu sumber kebenaran dengan pengecekan kuota saat tutup pendaftaran.
    return await participantTotal(ctx, tournament);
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
 * Saat turnamen dimulai, buka meja pertama (masih kosong) sehingga hitung
 * mundur "jadwal + 3 menit" berjalan sejak jadwal — peserta telat akan
 * di-ghost-kan ke kursinya begitu batas terlampaui.
 */
async function ensureFirstTable(ctx: any, t: any): Promise<void> {
  const exists = (await ctx.db.query("practiceRooms").collect()).some(
    (r: any) => r.tournamentId === t._id,
  );
  if (exists) return;
  let code = newRoomCode();
  for (let i = 0; i < 8; i++) {
    const taken = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (!taken) break;
    code = newRoomCode();
  }
  await ctx.db.insert("practiceRooms", {
    code,
    title: `Turnamen · ${t.name.slice(0, 44)}`,
    mode: (t.type ?? "single") === "partner" ? "ganda" : "single",
    status: "waiting",
    playerIds: [null, null, null, null],
    botSlots: [],
    tournamentId: t._id,
    updatedAt: Date.now(),
  });
  await ctx.scheduler.runAfter(
    Math.max(0, graceEndsAt(t.startsAt) - Date.now()),
    internal.practice.maybeAutoStart,
    { code },
  );
}

/**
 * Masuk ke room pertandingan turnamen (tombol "Masuk Ke Pertandingan").
 * Mengembalikan kode ruang (practiceRooms) untuk dibuka di /latihan-online.
 * - Hanya peserta terdaftar yang boleh masuk.
 * - Setelah bagan dibagi (T-5 menit) peserta diarahkan ke MEJA hasil
 *   pembagian, sesuai alokasi di `tournaments.bracket`.
 * - Sebelum bagan dibagi (status open) → arahkan ke ruang tunggu turnamen.
 * - Jalur lama (ongoing tanpa bagan, data lama) tetap didukung.
 */
export const enterTournament = mutation({
  args: { tournamentId: v.id("tournaments") },
  handler: async (ctx, { tournamentId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const t = await ctx.db.get(tournamentId);
    if (!t) throw new Error("Turnamen tidak ditemukan");
    if (t.status === "completed") throw new Error("Turnamen sudah selesai");
    // Turnamen otomatis dibatalkan saat kuota peserta tidak terpenuhi
    // pada tutup pendaftaran (5 menit sebelum jadwal mulai).
    if (t.status === "cancelled")
      throw new Error(
        "Turnamen dibatalkan — kuota peserta (user/bot) tidak mencukupi saat pendaftaran ditutup",
      );

    // Khusus peserta: pendaftaran diri (single) atau baris tim (partner).
    const reg = await ctx.db
      .query("tournamentRegistrations")
      .withIndex("by_tournament_user", (q) =>
        q.eq("tournamentId", tournamentId).eq("userId", userId),
      )
      .first();
    if (!reg) throw new Error("Anda bukan peserta turnamen ini");

    // ── Setelah bagan dibagi: peserta masuk ke MEJA yang dialokasikan ────
    if (t.bracket && t.bracket.length > 0) {
      const entry = t.bracket.find((e) => e.playerIds.includes(userId));
      if (!entry) throw new Error("Anda tidak termasuk dalam bagan turnamen ini");
      const room = await ctx.db
        .query("practiceRooms")
        .withIndex("by_code", (q) => q.eq("code", entry.code))
        .first();
      if (!room) throw new Error("Meja pertandingan Anda tidak ditemukan");
      if (!room.playerIds.includes(userId)) {
        const seat = entry.playerIds.indexOf(userId);
        if (seat === -1 || room.playerIds[seat] !== null)
          throw new Error("Kursi Anda di meja sudah tidak tersedia");
        const playerIds = [...room.playerIds];
        playerIds[seat] = userId;
        // Kursi yang diduduki manusia tidak boleh ditandai bot lagi.
        const botSlots = room.botSlots.filter((s) => s !== seat);
        await ctx.db.patch(room._id, { playerIds, botSlots, updatedAt: Date.now() });
        await ctx.scheduler.runAfter(0, internal.practice.maybeAutoStart, {
          code: room.code,
        });
      }
      return room.code;
    }

    // ── Bagan belum dibagi: peserta masuk ruang tunggu, belum ada meja ───
    if (t.status === "open")
      throw new Error(
        isRegistrationClosed(t.startsAt)
          ? "Bagan pertandingan sedang dibagi — coba lagi beberapa saat"
          : "Bagan pertandingan belum dibagi — masuk Ruang Tunggu dulu",
      );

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
      // Kursi yang diduduki manusia tidak boleh ditandai bot lagi.
      const botSlots = target.botSlots.filter((s: number) => s !== slot);
      await ctx.db.patch(target._id, {
        playerIds,
        botSlots,
        updatedAt: Date.now(),
      });
      // Cek auto-start: bila 4 kursi sudah lengkap, mulai sesuai linimasa.
      await ctx.scheduler.runAfter(0, internal.practice.maybeAutoStart, {
        code: target.code,
      });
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
    // Jaring waktu: permainan dipaksa mulai paling lambat jadwal + 3 menit.
    await ctx.scheduler.runAfter(
      Math.max(0, graceEndsAt(t.startsAt) - Date.now()),
      internal.practice.maybeAutoStart,
      { code },
    );
    return code;
  },
});
