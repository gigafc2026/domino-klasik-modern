// Latihan online 2v2 melawan pemain lain — real-time via Convex.
// State permainan disimpan sebagai JSON GameState dari src/lib/domino/game.ts
// sehingga semua aturan klasik (balak wajib, beradu, Apollo, penalti) dieksekusi
// oleh satu sumber yang sama dengan mode lawan bot.
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { graceEndsAt } from "../lib/domino/tournament-timeline";
import { randomBotIdentities } from "../lib/domino/names";
import { isBalak, type BoardState, type Tile } from "../lib/domino/engine";
import {
  applyTimeoutPenalty,
  botMove,
  continueGame,
  createGame,
  hasLegalMove,
  passTurn,
  playTile,
  type GameState,
  type LogEntry,
} from "../lib/domino/game";
import {
  applySingleTimeoutPenalty,
  continueSingleGame,
  createSingleGame,
  hasSingleLegalMove,
  passSingleTurn,
  playSingleTile,
  singleBotMove,
  type SingleState,
} from "../lib/domino/single";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Isi identitas kursi: bot mendapat nama Indonesia acak + foto wajah,
 * manusia memakai nama & foto miliknya sendiri.
 */
function assignSeats<T extends { name: string; isBot: boolean; avatar?: string }>(
  players: T[],
  botSlots: number[],
  humanName: (i: number) => string | null,
): T[] {
  const identities = randomBotIdentities(botSlots.length);
  let b = 0;
  return players.map((p, i) => {
    if (botSlots.includes(i)) {
      const id = identities[b++]!;
      return { ...p, name: id.name, avatar: id.avatar, isBot: true };
    }
    return { ...p, name: humanName(i) ?? p.name, avatar: undefined, isBot: false };
  });
}

type Stored = {
  _id: string;
  code: string;
  title?: string;
  mode?: "ganda" | "single";
  status: "waiting" | "playing" | "finished";
  playerIds: (string | null)[];
  botSlots: number[];
  absentSlots?: number[];
  state?: string;
  createdBy?: string | null;
  tournamentId?: string;
  updatedAt: number;
};

async function isAdmin(ctx: any, userId: string): Promise<boolean> {
  const u = (await ctx.db.get(userId)) as { role?: string } | null;
  return u?.role === "admin";
}

async function userName(ctx: any, id: string): Promise<string | null> {
  const u = (await ctx.db.get(id)) as { name?: string; username?: string } | null;
  return u?.name ?? u?.username ?? null;
}

function parseState(doc: Stored): GameState | null {
  if (!doc.state) return null;
  try {
    return JSON.parse(doc.state) as GameState;
  } catch {
    return null;
  }
}

function isSingle(doc: Stored): boolean {
  return doc.mode === "single";
}

function parseSingleState(doc: Stored): SingleState | null {
  if (!doc.state) return null;
  try {
    return JSON.parse(doc.state) as SingleState;
  } catch {
    return null;
  }
}

function endState(s: GameState): { phase: string; winnerTeam: number | null } {
  return { phase: s.phase, winnerTeam: s.setResult?.winnerTeam ?? null };
}

function encodeState(s: GameState): string {
  return JSON.stringify(s);
}

function newCode(): string {
  let code = "";
  for (let i = 0; i < 4; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return code;
}

/** Info pemain untuk lobby: nama pemain manusia di setiap slot. */
async function roomSummary(ctx: any, doc: Stored) {
  const names = await Promise.all(
    doc.playerIds.map(async (id) => {
      if (!id) return null;
      return userName(ctx, id);
    }),
  );
  return {
    _id: doc._id,
    code: doc.code,
    title: doc.title ?? null,
    mode: doc.mode ?? "ganda",
    status: doc.status,
    playerIds: doc.playerIds,
    names,
    botSlots: doc.botSlots,
    tournamentId: doc.tournamentId ?? null,
    updatedAt: doc.updatedAt,
  };
}

// ── Queries ─────────────────────────────────────────────────────────────────

/** Ruang menunggu pemain (untuk daftar "gabung cepat"). */
export const listOpen = query({
  args: {},
  handler: async (ctx) => {
    const docs = await ctx.db
      .query("practiceRooms")
      .withIndex("by_status", (q: any) => q.eq("status", "waiting"))
      .collect();
    return Promise.all(docs.map((d: Stored) => roomSummary(ctx, d)));
  },
});

/** View satu ruang dari sudut pandang pemain peminta. */
export const view = query({
  args: { code: v.string(), peek: v.optional(v.boolean()) },
  handler: async (ctx, { code, peek }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (!doc) return null;
    // Opsi admin: saat admin ikut bermain, ia boleh melihat kartu pemain lain
    // (hanya bila peminta benar-benar admin — divalidasi server-side).
    const adminPeek = peek === true && (await isAdmin(ctx, userId));
    const tourDoc = doc.tournamentId ? await ctx.db.get(doc.tournamentId) : null;
    const mySlot = doc.playerIds.indexOf(userId);
    const single = isSingle(doc);
    const s = single ? null : parseState(doc);
    const sSingle = single ? parseSingleState(doc) : null;
    const people = await Promise.all(
      doc.playerIds.map(async (id) => {
        if (!id) return null;
        const u = (await ctx.db.get(id)) as {
          name?: string;
          username?: string;
          image?: string;
        } | null;
        if (!u) return null;
        return { name: u.name ?? u.username ?? null, image: u.image ?? null };
      }),
    );
    const names = people.map((p) => p?.name ?? null);
    const isBot = (i: number) => doc.botSlots.includes(i);
    // Kursi pemain yang keluar di tengah permainan — tetap tampil identitasnya.
    const absent = doc.absentSlots ?? [];
    /** Nama tampilan kursi: nama asli pemain, atau nama bot tersimpan di state. */
    const seatAvatar = (p: { avatar?: string } | undefined, i: number) =>
      people[i]?.image ?? (isBot(i) ? p?.avatar : undefined);

    // Sembunyikan kartu pemain lain; saat ronde berakhir semua dibuka.
    const hideHands = (st: GameState) => ({
      players: st.players.map((p, i) => ({
        name: names[i] ?? (isBot(i) || absent.includes(i) ? p.name : "Menunggu…"),
        isBot: isBot(i),
        avatar: seatAvatar(p, i),
        hand: mySlot === i || adminPeek || st.phase !== "playing" ? p.hand : [],
      })),
      // Jumlah batu tiap pemain (untuk menampilkan batu tertutup di kursi).
      counts: st.players.map((p) => p.hand.length),
      board: st.board,
      turn: st.turn,
      round: st.round,
      scores: st.scores,
      setsWon: st.setsWon,
      phase: st.phase,
      log: st.log,
      roundResult: st.roundResult,
      setResult: st.setResult,
      passStreak: st.passStreak,
      turnStartedAt: st.turnStartedAt,
      lastCloser: st.lastCloser,
      timeoutsThisTurn: st.timeoutsThisTurn ?? 0,
    });

    // Mode single (FFA): sembunyikan tangan lawan sampai ronde berakhir.
    const hideSingle = (st: SingleState) => ({
      players: st.players.map((p, i) => ({
        idx: p.idx,
        name: names[i] ?? (isBot(i) || absent.includes(i) ? p.name : "Menunggu…"),
        isBot: isBot(i),
        avatar: seatAvatar(p, i),
        hand: mySlot === i || adminPeek || st.phase !== "playing" ? p.hand : [],
      })),
      // Jumlah batu tiap pemain (untuk menampilkan batu tertutup di kursi).
      counts: st.players.map((p) => p.hand.length),
      board: st.board,
      turn: st.turn,
      round: st.round,
      scores: st.scores,
      phase: st.phase,
      log: st.log,
      roundResult: st.roundResult,
      gameEnd: st.gameEnd,
      passStreak: st.passStreak,
      turnStartedAt: st.turnStartedAt,
      lastCloser: st.lastCloser,
      timeoutsThisTurn: st.timeoutsThisTurn ?? 0,
    });

    return {
      code: doc.code,
      title: doc.title ?? null,
      mode: doc.mode ?? "ganda",
      status: doc.status,
      mySlot,
      playerIds: doc.playerIds,
      botSlots: doc.botSlots,
      absentSlots: doc.absentSlots ?? [],
      names,
      avatars: people.map((p) => p?.image ?? null),
      tournamentId: doc.tournamentId ?? null,
      tournamentStartsAt: tourDoc?.startsAt ?? null,
      state: single ? (sSingle ? hideSingle(sSingle) : null) : s ? hideHands(s) : null,
    };
  },
});

// ── Mutations ───────────────────────────────────────────────────────────────

/**
 * Buat ruang mode user vs user — KHUSUS ADMIN.
 * Pemain biasa hanya bisa mengikuti ruang yang telah dibuat admin.
 */
export const createRoom = mutation({
  args: {
    title: v.string(),
    mode: v.optional(v.union(v.literal("ganda"), v.literal("single"))),
  },
  handler: async (ctx, { title, mode }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    if (!(await isAdmin(ctx, userId))) {
      throw new Error(
        "Hanya admin yang dapat membuat ruang. Silakan gabung ruang yang tersedia.",
      );
    }
    const cleanTitle = title.trim();
    if (!cleanTitle) throw new Error("Judul ruang wajib diisi");
    if (cleanTitle.length > 50) throw new Error("Judul ruang maksimal 50 karakter");
    let code = newCode();
    for (let i = 0; i < 8; i++) {
      const taken = await ctx.db
        .query("practiceRooms")
        .withIndex("by_code", (q: any) => q.eq("code", code))
        .first();
      if (!taken) break;
      code = newCode();
    }
    const id = await ctx.db.insert("practiceRooms", {
      code,
      title: cleanTitle,
      mode: mode === "single" ? "single" : "ganda",
      status: "waiting",
      playerIds: [userId, null, null, null],
      botSlots: [],
      createdBy: userId,
      updatedAt: Date.now(),
    });
    await ctx.db.patch(id, { updatedAt: Date.now() });
    return code;
  },
});

/** Semua ruang (khusus admin) — untuk dashboard. */
export const listAll = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null || !(await isAdmin(ctx, userId))) return [];
    const docs = await ctx.db.query("practiceRooms").order("desc").collect();
    return Promise.all(docs.map((d: Stored) => roomSummary(ctx, d)));
  },
});

/** Hapus ruang (khusus admin). */
export const removeRoom = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    if (!(await isAdmin(ctx, userId)))
      throw new Error("Hanya admin yang dapat menghapus ruang");
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (doc) await ctx.db.delete(doc._id);
  },
});

/** Gabung ke ruang berdasarkan kode. */
export const joinRoom = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code.toUpperCase()))
      .first();
    if (!doc) throw new Error("Ruang tidak ditemukan — periksa kode");
    if (doc.status === "finished") throw new Error("Ruang ini sudah selesai");
    // Meja turnamen: khusus peserta yang terdaftar pada turnamen tersebut.
    const tournamentId = doc.tournamentId;
    if (tournamentId) {
      const reg = await ctx.db
        .query("tournamentRegistrations")
        .withIndex("by_tournament_user", (q: any) =>
          q.eq("tournamentId", tournamentId).eq("userId", userId),
        )
        .first();
      if (!reg)
        throw new Error("Meja ini khusus peserta turnamen yang terdaftar");
    }
    if (doc.playerIds.includes(userId)) return doc.code;

    // ── Sanksi: keluar dari room saat permainan sudah berjalan ─────────
    // Pemain hanya boleh kembali ke room yang ditinggalkan; gabung room lain
    // diblokir selama room itu masih bermain (single maupun 2v2, termasuk
    // room turnamen).
    const me = (await ctx.db.get(userId)) as { leftRoomCode?: string } | null;
    const leftCode = me?.leftRoomCode ?? null;
    if (leftCode && leftCode !== doc.code) {
      const abandoned = await ctx.db
        .query("practiceRooms")
        .withIndex("by_code", (q: any) => q.eq("code", leftCode))
        .first();
      if (abandoned && abandoned.status === "playing") {
        throw new Error(
          `Sanksi aktif: Anda keluar dari room ${leftCode} di tengah permainan. Kembali ke room itu dulu — atau tunggu sampai permainan di sana selesai.`,
        );
      }
    }

    const slot = doc.playerIds.findIndex((p) => p === null);
    if (slot === -1) throw new Error("Ruang sudah penuh");
    const playerIds = [...doc.playerIds];
    playerIds[slot] = userId;
    if (doc.status === "waiting") {
      // Kursi yang diduduki manusia tidak boleh ditandai bot lagi.
      const botSlots = doc.botSlots.filter((s) => s !== slot);
      await ctx.db.patch(doc._id, { playerIds, botSlots, updatedAt: Date.now() });
      // Meja turnamen: cek apakah 4 kursi sudah lengkap (auto-start).
      if (doc.tournamentId)
        await ctx.scheduler.runAfter(0, internal.practice.maybeAutoStart, {
          code: doc.code,
        });
    } else {
      // Kursi kembali diduduki manusia di tengah permainan:
      // lepas tanda bot/absent agar yang mengendalikan giliran kembali pemain.
      const botSlots = doc.botSlots.filter((s) => s !== slot);
      const absentSlots = (doc.absentSlots ?? []).filter((s) => s !== slot);
      let state = doc.state;
      if (state) {
        try {
          const parsed = JSON.parse(state) as {
            players?: { isBot?: boolean }[];
          };
          if (parsed.players?.[slot]) parsed.players[slot].isBot = false;
          state = JSON.stringify(parsed);
        } catch {
          /* state rusak — biarkan */
        }
      }
      await ctx.db.patch(doc._id, {
        playerIds,
        botSlots,
        absentSlots,
        updatedAt: Date.now(),
        ...(state !== undefined ? { state } : {}),
      });
    }
    // Berhasil masuk — kembali ke room yang ditinggalkan atau room lama sudah
    // tidak bermain → sanksi dicabut.
    if (leftCode) await ctx.db.patch(userId, { leftRoomCode: undefined });
    return doc.code;
  },
});

/** Pemain keluar dari ruang. */
export const leaveRoom = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return;
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (!doc) return;
    const slot = doc.playerIds.indexOf(userId);
    const playerIds = doc.playerIds.map((p) => (p === userId ? null : p));

    // ── Permainan sedang berjalan: ruang TIDAK dihapus, kursi diteruskan ──
    // Mode single : kursi jadi bot (main otomatis 30 detik).
    // Mode 2v2    : kursi tetap non-bot → penalti timeout +11 / menang 101.
    if (doc.status === "playing") {
      if (slot === -1) return;
      const absentSlots = Array.from(new Set([...(doc.absentSlots ?? []), slot]));
      const single = isSingle(doc);
      const botSlots =
        single && !doc.botSlots.includes(slot) ? [...doc.botSlots, slot] : doc.botSlots;
      const humansLeft = playerIds.filter(
        (p, i) => p !== null && !doc.botSlots.includes(i),
      ).length;

      // Simpan nama & foto terakhir pemain yang keluar agar kursinya tetap
      // menampilkan identitas aslinya.
      const u = (await ctx.db.get(userId)) as {
        name?: string;
        username?: string;
        image?: string;
      } | null;
      const displayName = u?.name ?? u?.username ?? null;
      let state = doc.state;
      if (state) {
        try {
          const parsed = JSON.parse(state) as {
            players?: { isBot?: boolean; name?: string; avatar?: string }[];
          };
          const p = parsed.players?.[slot];
          if (p) {
            if (displayName) p.name = displayName;
            if (u?.image) p.avatar = u.image;
            if (single) p.isBot = true;
            state = JSON.stringify(parsed);
          }
        } catch {
          /* state rusak — biarkan */
        }
      }

      // Tidak ada manusia tersisa (hanya bot): pertandingan dihentikan,
      // tetapi ruangnya tetap tersimpan (tidak hilang).
      await ctx.db.patch(doc._id, {
        playerIds,
        absentSlots,
        botSlots,
        updatedAt: Date.now(),
        ...(state !== undefined ? { state } : {}),
        ...(humansLeft === 0 ? { status: "finished" as const } : {}),
      });
      // Sanksi: pemain yang keluar di tengah permainan TIDAK boleh gabung
      // room lain — hanya boleh kembali ke room yang ditinggalkan.
      await ctx.db.patch(userId, { leftRoomCode: doc.code });
      return;
    }

    const anyLeft = playerIds.some((p) => p !== null);
    if (!anyLeft) {
      // Ruang buatan admin & meja turnamen bertahan agar bisa dipakai lagi;
      // ruang biasa dihapus saat kosong.
      if (!doc.createdBy && !doc.tournamentId) {
        await ctx.db.delete(doc._id);
        return;
      }
    }
    await ctx.db.patch(doc._id, { playerIds, updatedAt: Date.now() });
  },
});

/** Isi slot kosong dengan bot / kosongkan bot (pemilih mode di ruang tunggu). */
export const toggleBotSlot = mutation({
  args: { code: v.string(), slot: v.number() },
  handler: async (ctx, { code, slot }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (!doc) throw new Error("Ruang tidak ditemukan");
    if (doc.status !== "waiting") throw new Error("Permainan sudah dimulai");
    if (!doc.playerIds.includes(userId)) throw new Error("Bukan anggota ruang ini");
    const botSlots = doc.botSlots.includes(slot)
      ? doc.botSlots.filter((s) => s !== slot)
      : [...doc.botSlots, slot];
    await ctx.db.patch(doc._id, { botSlots, updatedAt: Date.now() });
  },
});

/** Mulai permainan: minimal 2 manusia; slot kosong tersisa diisi bot. */
export const startGame = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (!doc) throw new Error("Ruang tidak ditemukan");
    if (doc.status !== "waiting") return;
    if (!doc.playerIds.includes(userId)) throw new Error("Bukan anggota ruang ini");
    // ── Meja turnamen: ikuti linimasa (jadwal / 4 kursi / jadwal + 3 menit) ──
    if (doc.tournamentId) {
      const t = await ctx.db.get(doc.tournamentId);
      if (!t) throw new Error("Turnamen tidak ditemukan");
      const now = Date.now();
      const allFour = doc.playerIds.every((p) => p !== null);
      if (now < t.startsAt)
        throw new Error("Turnamen belum dimulai — menunggu jadwal");
      if (!allFour && now < graceEndsAt(t.startsAt))
        throw new Error(
          "Menunggu peserta lain — bila belum lengkap, permainan otomatis dimulai 3 menit setelah jadwal.",
        );
      await beginTournamentGame(ctx, doc);
      return;
    }
    const humans = doc.playerIds.filter((p) => p !== null).length;
    // Meja turnamen boleh dimulai 1 peserta — slot kosong otomatis jadi bot.
    if (humans < 2 && !doc.tournamentId) throw new Error("Butuh minimal 2 pemain");
    const botSlots = doc.playerIds
      .map((p, i) => (p === null ? i : -1))
      .filter((i) => i >= 0 && !doc.botSlots.includes(i));
    // Slot kosong otomatis jadi bot (2v2 penuh); pemain dapat mengubahnya sebelum mulai.
    const finalBots = Array.from(new Set([...doc.botSlots, ...doc.playerIds.map((p, i) => (p === null ? i : -1)).filter((i) => i >= 0)]));
    void botSlots;
    if (isSingle(doc)) {
      const ss = createSingleGame("Pemain");
      ss.players = assignSeats(ss.players, finalBots, (i) =>
        i === 0 ? "Anda" : `Pemain ${i + 1}`,
      );
      await ctx.db.patch(doc._id, {
        status: "playing",
        botSlots: finalBots,
        state: JSON.stringify(ss),
        updatedAt: Date.now(),
      });
      return;
    }
    const s = createGame("Pemain");
    s.players = assignSeats(s.players, finalBots, (i) =>
      i === 0 ? "Anda" : `Pemain ${i + 1}`,
    );
    await ctx.db.patch(doc._id, {
      status: "playing",
      botSlots: finalBots,
      state: encodeState(s),
      updatedAt: Date.now(),
    });
  },
});

/** Mainkan batu dari slot pemain (validasi kepemilikan & giliran). */
export const playMove = mutation({
  args: { code: v.string(), a: v.number(), b: v.number(), side: v.union(v.literal("left"), v.literal("right")) },
  handler: async (ctx, { code, a, b, side }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Harus masuk terlebih dahulu");
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (!doc || doc.status !== "playing") return;
    if (isSingle(doc)) {
      const ss = parseSingleState(doc);
      if (!ss) return;
      const sslot = doc.playerIds.indexOf(userId);
      if (sslot === -1 || ss.turn !== sslot || ss.phase !== "playing") return;
      const shand = ss.players[sslot].hand;
      if (!shand.some((t) => t.a === a && t.b === b)) return;
      const sns = playSingleTile(ss, sslot, { a, b }, side);
      await ctx.db.patch(doc._id, { state: JSON.stringify(sns), updatedAt: Date.now() });
      return;
    }
    const s = parseState(doc);
    if (!s) return;
    const slot = doc.playerIds.indexOf(userId);
    if (slot === -1 || s.turn !== slot || s.phase !== "playing") return;
    const hand = s.players[slot].hand;
    if (!hand.some((t) => t.a === a && t.b === b)) return;
    const ns = playTile(s, slot, { a, b }, side);
    await ctx.db.patch(doc._id, { state: encodeState(ns), updatedAt: Date.now() });
  },
});

/** Pass giliran (hanya bila memang tidak ada langkah). */
export const passMove = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return;
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (!doc || doc.status !== "playing") return;
    if (isSingle(doc)) {
      const ss = parseSingleState(doc);
      if (!ss) return;
      const sslot = doc.playerIds.indexOf(userId);
      if (sslot === -1 || ss.turn !== sslot || ss.phase !== "playing") return;
      if (hasSingleLegalMove(ss, sslot)) return;
      await ctx.db.patch(doc._id, {
        state: JSON.stringify(passSingleTurn(ss, sslot)),
        updatedAt: Date.now(),
      });
      return;
    }
    const s = parseState(doc);
    if (!s) return;
    const slot = doc.playerIds.indexOf(userId);
    if (slot === -1 || s.turn !== slot || s.phase !== "playing") return;
    if (hasLegalMove(s, slot)) return;
    await ctx.db.patch(doc._id, { state: encodeState(passTurn(s, slot)), updatedAt: Date.now() });
  },
});

/** Lanjut ke ronde berikutnya / set baru (siapa pun boleh menekan). */
export const nextRound = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return;
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (!doc || doc.status !== "playing") return;
    if (isSingle(doc)) {
      const ss = parseSingleState(doc);
      if (!ss) return;
      if (!doc.playerIds.includes(userId)) return;
      const sns = continueSingleGame(ss);
      await ctx.db.patch(doc._id, { state: JSON.stringify(sns), updatedAt: Date.now() });
      return;
    }
    const s = parseState(doc);
    if (!s) return;
    if (!doc.playerIds.includes(userId)) return;
    const ns = continueGame(s);
    const fin = endState(ns);
    await ctx.db.patch(doc._id, {
      state: encodeState(ns),
      status: fin.phase === "setEnd" ? "playing" : doc.status,
      updatedAt: Date.now(),
    });
  },
});

/** Lewat batas waktu 30 detik (dipanggil klien pemain yang giliran saat waktu habis).
 * Mode single: TANPA penalti & TANPA pass — batu rekomendasi versi bot
 * diturunkan otomatis, giliran lanjut.
 * Mode ganda: penalti +11 ke tim lawan (lihat game.ts). */
export const timeoutMove = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return;
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (!doc || doc.status !== "playing") return;
    if (isSingle(doc)) {
      const ss = parseSingleState(doc);
      if (!ss || ss.phase !== "playing") return;
      if (!doc.playerIds.includes(userId)) return;
      // Tunggu 30 detik penuh — mencegah penalti dobel dari beberapa klien.
      if (Date.now() - ss.turnStartedAt < 29_000) return;
      await ctx.db.patch(doc._id, {
        state: JSON.stringify(applySingleTimeoutPenalty(ss)),
        updatedAt: Date.now(),
      });
      return;
    }
    const s = parseState(doc);
    if (!s || s.phase !== "playing") return;
    if (!doc.playerIds.includes(userId)) return;
    // Tunggu 30 detik penuh — mencegah penalti dobel dari beberapa klien.
    if (Date.now() - s.turnStartedAt < 29_000) return;
    await ctx.db.patch(doc._id, {
      state: encodeState(applyTimeoutPenalty(s)),
      updatedAt: Date.now(),
    });
  },
});

// ── Bot driver (internal; dijalankan aksi dari klien) ──────────────────────
// Setiap aksi pemain memicu pemanggilan stepBots berulang via aksi HTTP-less:
// paling sederhana: klien memanggil mutation botStep berulang sampai giliran manusia.

export const botStep = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (!doc || doc.status !== "playing") return { moved: false };
    if (isSingle(doc)) {
      const ss = parseSingleState(doc);
      if (!ss || ss.phase !== "playing") return { moved: false };
      if (!ss.players[ss.turn]?.isBot) return { moved: false };
      const smove = singleBotMove(ss);
      const sns = smove
        ? playSingleTile(ss, ss.turn, smove.tile, smove.side)
        : passSingleTurn(ss, ss.turn);
      await ctx.db.patch(doc._id, { state: JSON.stringify(sns), updatedAt: Date.now() });
      return { moved: true };
    }
    const s = parseState(doc);
    if (!s || s.phase !== "playing") return { moved: false };
    if (!s.players[s.turn]?.isBot) return { moved: false };
    const move = botMove(s);
    const ns = move ? playTile(s, s.turn, move.tile, move.side) : passTurn(s, s.turn);
    await ctx.db.patch(doc._id, { state: encodeState(ns), updatedAt: Date.now() });
    return { moved: true };
  },
});

/** Tandai ruang selesai dan hapus (opsional, dipanggil pemain). */
export const finishRoom = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return;
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (!doc) return;
    if (!doc.playerIds.includes(userId)) return;
    await ctx.db.patch(doc._id, { status: "finished", updatedAt: Date.now() });
  },
});

// Util dipakai ulang di masa depan (mis. bot otomatis server-side)
export const _internalUtils = internalMutation({
  args: {},
  handler: async () => {
    void isBalak;
    void ({} as BoardState);
    void ({} as Tile);
    void ({} as LogEntry[]);
  },
});

// ── Linimasa turnamen ──────────────────────────────────────────────────────────

/**
 * Mulai permainan meja turnamen.
 * Kursi kosong diisi peserta terdaftar yang belum duduk di meja mana pun
 * ("ghost"): berjalan seperti bot tetapi tetap bernama pemain terdaftar,
 * lalu diambil alih saat pemainnya benar-benar masuk (takeOverSeat).
 */
async function beginTournamentGame(ctx: any, doc: Stored): Promise<void> {
  if (doc.status !== "waiting" || !doc.tournamentId) return;
  const t = await ctx.db.get(doc.tournamentId);
  if (!t) return;
  const now = Date.now();
  const allFour = doc.playerIds.every((p) => p !== null);
  const started = now >= t.startsAt;
  const graceOver = now >= graceEndsAt(t.startsAt);
  // Hanya mulai bila: 4 kursi lengkap SETELAH jadwal, ATAU lewat jadwal + 3 menit.
  if (!graceOver && !(allFour && started)) return;

  // Peserta terdaftar yang belum duduk di meja mana pun (meja non-selesai).
  const rooms = (await ctx.db.query("practiceRooms").collect()).filter(
    (r: any) => r.tournamentId === doc.tournamentId && r.status !== "finished",
  );
  const seated = new Set<string>(
    rooms.flatMap((r: any) =>
      r.playerIds.filter((p: unknown): p is string => !!p),
    ),
  );
  const regs = await ctx.db
    .query("tournamentRegistrations")
    .withIndex("by_tournament", (q: any) => q.eq("tournamentId", doc.tournamentId))
    .collect();
  regs.sort((a: any, b: any) => a.createdAt - b.createdAt);
  type SeatId = (typeof doc.playerIds)[number];
  const absent: SeatId[] = [];
  for (const r of regs) {
    const u: SeatId = r.userId;
    if (u && !seated.has(u) && !absent.includes(u)) absent.push(u);
  }
  // Tidak ada satu pun peserta (duduk maupun terdaftar) → jangan mulai.
  if (!doc.playerIds.some((p) => p !== null) && absent.length === 0) return;

  const playerIds = [...doc.playerIds];
  const ghostSlots: number[] = [];
  for (let i = 0; i < playerIds.length; i++) {
    if (playerIds[i] !== null) continue;
    const ghost = absent.shift();
    if (!ghost) break;
    playerIds[i] = ghost;
    ghostSlots.push(i);
  }

  const emptySlots = playerIds
    .map((p, i) => (p === null ? i : -1))
    .filter((i) => i >= 0);
  const finalBots = Array.from(
    new Set([...doc.botSlots, ...emptySlots, ...ghostSlots]),
  );

  const names = await Promise.all(
    playerIds.map((id) => (id ? userName(ctx, id) : Promise.resolve(null))),
  );
  const stateName = (i: number) => names[i] ?? `Pemain ${i + 1}`;

  if (isSingle(doc)) {
    const ss = createSingleGame("Pemain");
    ss.players = assignSeats(ss.players, finalBots, stateName);
    await ctx.db.patch(doc._id, {
      status: "playing",
      playerIds,
      botSlots: finalBots,
      state: JSON.stringify(ss),
      updatedAt: Date.now(),
    });
    return;
  }
  const s = createGame("Pemain");
  s.players = assignSeats(s.players, finalBots, stateName);
  await ctx.db.patch(doc._id, {
    status: "playing",
    playerIds,
    botSlots: finalBots,
    state: encodeState(s),
    updatedAt: Date.now(),
  });
}

/**
 * Auto-start meja turnamen (dijadwalkan saat meja dibuat & saat kursi diisi):
 * - 4 kursi lengkap + jadwal tiba → mulai sekarang;
 * - lewat jadwal + 3 menit → mulai walau belum lengkap (ghost mengisi kursi);
 * - 4 kursi lengkap sebelum jadwal → tunda tepat ke jadwal.
 */
export const maybeAutoStart = internalMutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (!doc || doc.status !== "waiting" || !doc.tournamentId) return;
    const t = await ctx.db.get(doc.tournamentId);
    if (!t) return;
    const now = Date.now();
    const allFour = doc.playerIds.every((p) => p !== null);
    if (allFour && now >= t.startsAt) {
      await beginTournamentGame(ctx, doc);
      return;
    }
    if (now >= graceEndsAt(t.startsAt)) {
      await beginTournamentGame(ctx, doc);
      return;
    }
    if (allFour) {
      await ctx.scheduler.runAt(t.startsAt, internal.practice.maybeAutoStart, {
        code: doc.code,
      });
    }
  },
});

/**
 * Peserta telat mengambil alih kursinya dari bot saat benar-benar masuk:
 * lepas tanda bot di botSlots & state, ganti nama dengan nama asli peserta.
 */
export const takeOverSeat = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return;
    const doc = await ctx.db
      .query("practiceRooms")
      .withIndex("by_code", (q: any) => q.eq("code", code))
      .first();
    if (!doc || doc.status !== "playing") return;
    const slot = doc.playerIds.indexOf(userId);
    if (slot === -1 || !doc.botSlots.includes(slot)) return;
    const botSlots = doc.botSlots.filter((s) => s !== slot);
    let state = doc.state;
    if (state) {
      try {
        const parsed = JSON.parse(state) as {
          players?: { isBot?: boolean; name?: string; avatar?: string }[];
        };
        if (parsed.players?.[slot]) {
          parsed.players[slot].isBot = false;
          parsed.players[slot].avatar = undefined;
          const u = (await ctx.db.get(userId)) as {
            name?: string;
            username?: string;
            image?: string;
          } | null;
          const displayName = u?.name ?? u?.username;
          if (displayName) parsed.players[slot].name = displayName;
          if (u?.image) parsed.players[slot].avatar = u.image;
          state = JSON.stringify(parsed);
        }
      } catch {
        // state rusak — botSlots tetap dilepas
      }
    }
    await ctx.db.patch(doc._id, {
      botSlots,
      updatedAt: Date.now(),
      ...(state !== undefined ? { state } : {}),
    });
  },
});
