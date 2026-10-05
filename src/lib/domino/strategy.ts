// Strategi bot domino (gaple) tingkat lanjut — heuristik profesional bersama
// untuk SEMUA mode (1v3 "single" & 2v2 "tim"). Mencakup:
//  1. Analisis kartu awal   : distribusi angka + kartu dominan (senjata utama).
//  2. Manajemen balak       : turunkan balak besar (6-6/5-5/4-4) sesegera mungkin.
//  3. Variasi angka         : jaga fleksibilitas agar tidak mati langkah.
//  4. Pelacakan kartu       : hitung sisa angka lawan dari batu di meja.
//  5. Kontrol meja          : arahkan ujung ke angka dominan / yang tak dimiliki lawan.
//  6. Umpan                 : simpan senjata, buang kartu sekunder (pancing lawan).
//  7. Kuncian / aduk (call): bila titik tangan kecil, matikan kedua ujung.
//  8. Kerja sama tim (2v2)  : dukung angka dominan rekan; jepit lawan kanan.
import {
  type BoardState,
  type Tile,
  boardEnds,
  canPlay,
  handPips,
  isBalak,
  placeTile,
  pip,
} from "./engine";

export type Move = { tile: Tile; side: "left" | "right" };
export type BotMode = "team" | "single";
type LogLine = { text: string };

export type BotContext = {
  hand: Tile[];
  board: BoardState;
  round: number;
  seat: number;
  mode: BotMode;
  passStreak: number;
  lastCloser: number | null;
  /** nama tiap kursi — dipakai untuk membaca log */
  names?: string[];
  /** log berjalan (untuk tahu batu yang sudah diturunkan tiap pemain) */
  log?: LogLine[];
  /** kursi rekan satu tim (mode tim) */
  teammate?: number | null;
};

const NUMBERS = [0, 1, 2, 3, 4, 5, 6] as const;

/** Hitung berapa batu yang mengandung tiap angka 0–6 (setiap angka ada di 7 batu). */
export function numberCounts(tiles: Tile[]): number[] {
  const c = [0, 0, 0, 0, 0, 0, 0];
  for (const t of tiles) {
    c[t.a] += 1;
    if (t.b !== t.a) c[t.b] += 1;
  }
  return c;
}

/** Baca log ronde berjalan: batu yang diturunkan & jumlah pass tiap kursi. */
function readRoundLog(ctx: BotContext): { bySeat: Tile[][]; passes: number[] } {
  const bySeat: Tile[][] = [[], [], [], []];
  const passes = [0, 0, 0, 0];
  const names = ctx.names ?? [];
  const log = ctx.log ?? [];
  let start = 0;
  for (let i = log.length - 1; i >= 0; i--) {
    if (/Ronde \d+ dimulai/.test(log[i].text)) {
      start = i + 1;
      break;
    }
  }
  for (let i = start; i < log.length; i++) {
    const text = log[i].text;
    const play = /^(.*) menurunkan (\d)-(\d)\.$/.exec(text);
    if (play) {
      const seat = names.indexOf(play[1]);
      if (seat >= 0 && seat < 4) {
        bySeat[seat].push({ a: Number(play[2]), b: Number(play[3]) });
      }
      continue;
    }
    const pass = /^(.*) pass/.exec(text);
    if (pass) {
      const seat = names.indexOf(pass[1]);
      if (seat >= 0 && seat < 4) passes[seat] += 1;
    }
  }
  return { bySeat, passes };
}

/**
 * Pilih langkah terbaik dari daftar langkah legal dengan skor heuristik.
 * Semua mode memakai fungsi ini; perbedaan mode diatur lewat `ctx.mode`.
 */
export function chooseBestMove(ctx: BotContext, moves: Move[]): Move | null {
  if (moves.length === 0) return null;

  const { hand, board } = ctx;
  const own = numberCounts(hand);
  const onBoard = numberCounts([...board.left, ...board.right]);
  // Sisa batu tiap angka yang dipegang lawan (28 batu dibagikan habis).
  const unseen = NUMBERS.map((n) => Math.max(0, 7 - own[n] - onBoard[n]));

  // Senjata utama: angka terbanyak di tangan. 4+ batu → benar-benar dominan.
  let dom = 0;
  for (const n of NUMBERS) if (own[n] > own[dom]) dom = n;
  const domStrength = own[dom];
  const weapon = domStrength >= 4;

  const myPips = handPips(hand);
  const lowPips = myPips <= 12; // rencanakan aduk/call
  const isSingle = ctx.mode === "single";

  // Kerja sama tim: angka dominan rekan (dibaca dari log).
  const { bySeat } = readRoundLog(ctx);
  let teammateDom = -1;
  if (ctx.mode === "team" && ctx.teammate != null && bySeat[ctx.teammate].length >= 2) {
    const tn = numberCounts(bySeat[ctx.teammate]);
    let best = 0;
    for (const n of NUMBERS) if (tn[n] > tn[best]) best = n;
    if (tn[best] >= 2) teammateDom = best;
  }

  const currentEnds = boardEnds(board);

  const scored = moves.map((m) => {
    let score = 0;
    const remaining = hand.filter((t) => !(t.a === m.tile.a && t.b === m.tile.b));
    const ownAfter = numberCounts(remaining);
    const boardAfter = placeTile(board, m.tile, m.side);
    const endsAfter = boardEnds(boardAfter) ?? currentEnds;

    // ── 5. Kontrol meja & 7. Kuncian: arahkan ujung ke angka yang kita kuasai
    //    atau yang sudah habis di tangan lawan (mengunci = lawan wajib pass).
    if (endsAfter) {
      for (const e of [endsAfter[0], endsAfter[1]]) {
        if (unseen[e] === 0) score += isSingle ? 26 : 22;
        else score += (ownAfter[e] - unseen[e]) * 2.2;
      }
    }

    // ── 3. Variasi angka: jamin masih punya langkah berikutnya.
    const futurePlayable = remaining.filter((t) => canPlay(t, endsAfter)).length;
    score += futurePlayable * 3;
    if (futurePlayable === 0 && remaining.length > 0) score -= isSingle ? 22 : 18;

    // ── 1. Senjata utama: pertahankan angka dominan di ujung meja.
    const keepsDomEnd = !!endsAfter && (endsAfter[0] === dom || endsAfter[1] === dom);
    if (keepsDomEnd) score += 5 + (weapon ? domStrength : 0);

    // ── 6. Umpan: jangan buang batu senjata tanpa memperoleh kontrol ujung.
    if (weapon && (m.tile.a === dom || m.tile.b === dom) && !keepsDomEnd) score -= 6;

    // ── 4. Pelacakan/peringan beban: buang pip besar lebih awal.
    score += pip(m.tile) * 1.1;

    // ── 2. Manajemen balak: balak besar turun ASAP; balak kecil disimpan.
    if (isBalak(m.tile)) {
      const v = m.tile.a;
      if (v >= 4 && hand.length >= 3) score += 7 + v;
      else if (v <= 2) score -= 4;
      else score += 2;
    }

    // ── 7. Kuncian / aduk kartu: titik tangan kecil + kedua ujung mati → call.
    if (lowPips && endsAfter && endsAfter.every((e) => unseen[e] === 0)) score += 16;

    // ── 8. Dukungan rekan (2v2): jaga angka dominan teman tetap di ujung.
    if (
      teammateDom >= 0 &&
      endsAfter &&
      (endsAfter[0] === teammateDom || endsAfter[1] === teammateDom)
    ) {
      score += 7;
    }

    // ── Pass berantai: pertahankan angka yang sudah tak dipegang pemain pass
    //    agar mereka tetap terkunci (jepit lawan & amankan posisi).
    if (ctx.passStreak > 0 && currentEnds && endsAfter) {
      const keepsLocked =
        endsAfter.includes(currentEnds[0]) || endsAfter.includes(currentEnds[1]);
      if (keepsLocked) score += 3;
    }

    // ── Tuntaskan bila hampir habis.
    if (remaining.length === 0) score += 1000;
    else if (remaining.length === 1 && endsAfter && canPlay(remaining[0], endsAfter)) score += 40;

    // Sedikit variasi agar bot tidak monoton (deterministik saat cepat).
    score += Math.random() * 2.5;
    return { m, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].m;
}
