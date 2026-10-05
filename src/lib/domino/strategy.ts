// Strategi bot domino (gaple) tingkat lanjut — heuristik profesional bersama
// untuk SEMUA mode (1v3 "single" & 2v2 "tim"). Mencakup:
//  1. Analisis kartu awal   : distribusi angka + kartu dominan (senjata utama).
//  2. Manajemen balak       : tempo control — simpan balak bila punya ≥3 pendukung.
//  3. Variasi angka         : jaga fleksibilitas agar tidak mati langkah.
//  4. Pelacakan kartu       : hitung sisa angka lawan dari batu di meja (matriks).
//  5. Kontrol meja          : arahkan ujung ke angka langka / yang tak dimiliki lawan.
//  6. Umpan                 : simpan senjata, buang kartu sekunder (pancing lawan).
//  7. Forced pass           : putar ujung ke angka yang terbukti di-pass lawan.
//  8. Kuncian / aduk (call): hitung pips tangan, kartu rekan, & sisa kartu lawan.
//  9. Kerja sama tim (2v2)  : dukung angka dominan rekan; jepit lawan sebelah kanan.
import {
  type BoardState,
  type Tile,
  boardEnds,
  canPlay,
  handPips,
  isBalak,
  pip,
  placeTile,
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
  /**
   * Memori angka yang terbukti tidak dipegang tiap kursi (dari pass ronde ini).
   * passLack[seat] = daftar angka. Sumber: game.ts / single.ts.
   */
  passLack?: number[][];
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

  // Kemajuan permainan → bobot kontrol naik di mid/late game (eliminasi matriks).
  const boardTiles = board.left.length + board.right.length;
  const progress = boardTiles;
  const phaseW = progress >= 12 ? 1.25 : progress >= 7 ? 1.1 : 1;
  // Perkiraan total batu tersisa di tangan 3 pemain lain (7 batu kita sudah dipisah).
  const oppTiles = Math.max(0, 21 - boardTiles);

  // Senjata utama: angka terbanyak di tangan. 4+ batu → benar-benar dominan.
  let dom = 0;
  for (const n of NUMBERS) if (own[n] > own[dom]) dom = n;
  const domStrength = own[dom];
  const weapon = domStrength >= 4;

  const myPips = handPips(hand);
  const isSingle = ctx.mode === "single";

  // Kursi lawan & rekan.
  const seat = ctx.seat;
  const rightSeat = (seat + 1) % 4;
  const oppSeats = isSingle
    ? ([0, 1, 2, 3].filter((s) => s !== seat) as number[])
    : ([(seat + 1) % 4, (seat + 3) % 4] as number[]);
  const teammate = ctx.mode === "team" ? (ctx.teammate ?? (seat + 2) % 4) : null;

  // Angka yang terbukti di-pass lawan (informasi "forced pass").
  const lackOf = (s: number) => ctx.passLack?.[s] ?? [];
  const oppLack = new Set<number>();
  for (const s of oppSeats) for (const n of lackOf(s)) oppLack.add(n);
  const rightLack = new Set<number>(lackOf(rightSeat));

  // Kerja sama tim: angka dominan rekan + apakah rekan baru buang kartu berat.
  const { bySeat } = readRoundLog(ctx);
  let teammateDom = -1;
  let teammateHeavy = false;
  let oppBalakOut = false;
  if (teammate != null) {
    const tt = bySeat[teammate];
    if (tt.length >= 2) {
      const tn = numberCounts(tt);
      let best = 0;
      for (const n of NUMBERS) if (tn[n] > tn[best]) best = n;
      if (tn[best] >= 2) teammateDom = best;
    }
    if (tt.length) teammateHeavy = pip(tt[tt.length - 1]) >= 10;
  }
  for (const s of oppSeats) for (const t of bySeat[s]) if (isBalak(t)) oppBalakOut = true;

  const currentEnds = boardEnds(board);

  const scored = moves.map((m) => {
    let score = 0;
    const remaining = hand.filter((t) => !(t.a === m.tile.a && t.b === m.tile.b));
    const ownAfter = numberCounts(remaining);
    const boardAfter = placeTile(board, m.tile, m.side);
    const endsAfter = boardEnds(boardAfter) ?? currentEnds;

    // ── 5. Kontrol meja + eliminasi matriks + 8. kuncian:
    //    bobot berdasarkan berapa sisa batu lawan pada angka tiap ujung.
    if (endsAfter) {
      for (const e of [endsAfter[0], endsAfter[1]]) {
        const u = unseen[e];
        let s = 0;
        if (u === 0) s += isSingle ? 26 : 22; // angka mati: lawan tak bisa membalas
        else if (u === 1) s += 12; // nyaris mutlak (lawan sisa ≤1)
        else if (u === 2) s += 5;
        else s -= (u - 2) * 1.5; // banyak pembalas → kurang menguntungkan
        if (ownAfter[e] > 0) s += 4; // kita masih bisa lanjut di ujung ini
        if (u <= 1 && ownAfter[e] > 0) s += 8; // "kartu absolut": pegang sisa terakhir
        score += s * phaseW;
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

    // ── 4. Peringan beban: buang pip besar lebih awal.
    score += pip(m.tile) * 1.1;

    // ── 2. Tempo control balak: simpan balak bila punya ≥3 pendukung angka itu;
    //       kunci alur setelah balak lawan keluar.
    if (isBalak(m.tile)) {
      const v = m.tile.a;
      const supports = own[v] - 1; // pendukung selain balak itu sendiri
      if (v <= 2) {
        score -= 4; // balak kecil: simpan sebagai penyambung fleksibel
      } else if (supports >= 3 && hand.length > 3 && progress < 16 && !oppBalakOut) {
        score -= 9; // TEMPO: jangan langsung buang, tahan untuk memancing
      } else if (oppBalakOut && supports >= 2) {
        score += 6; // balak lawan sudah keluar → sekarang kunci alurnya
      } else if (v >= 4) {
        score += 7 + v; // balak besar tanpa pendukung: turunkan agar tak tersangkut
      } else {
        score += 2;
      }
    }

    // ── 7. Forced pass: putar ujung ke angka yang terbukti di-pass lawan.
    if (endsAfter) {
      let fp = 0;
      for (const e of endsAfter) if (oppLack.has(e)) fp += 12;
      if (endsAfter.every((e) => oppLack.has(e))) fp += 12;
      let rp = 0;
      for (const e of endsAfter) if (rightLack.has(e)) rp += 6; // jepit lawan kanan
      score += (fp + rp) * phaseW;
    }

    // ── 8. Kalkulasi aduk/block (call): hanya bila titik tangan kecil ATAU lawan
    //       hampir habis, dan BATAL bila rekan baru buang kartu berat.
    if (endsAfter) {
      const allLocked = endsAfter.every((e) => unseen[e] === 0);
      const allHard = endsAfter.every((e) => unseen[e] <= 1);
      const wantBlock = (myPips <= 12 || oppTiles <= 4) && !(teammate != null && teammateHeavy);
      if (wantBlock && allLocked) score += 18;
      else if (wantBlock && allHard) score += 10;
    }

    // ── 8b. Dukungan rekan (2v2): jaga angka dominan teman tetap di ujung.
    if (
      teammateDom >= 0 &&
      endsAfter &&
      (endsAfter[0] === teammateDom || endsAfter[1] === teammateDom)
    ) {
      score += 7;
    }

    // ── Pass berantai: pertahankan angka yang sudah tak dipegang pemain pass
    //    agar mereka tetap terkunci.
    if (ctx.passStreak > 0 && currentEnds && endsAfter) {
      const keepsLocked =
        endsAfter.includes(currentEnds[0]) || endsAfter.includes(currentEnds[1]);
      if (keepsLocked) score += 3;
    }

    // ── Tuntaskan bila hampir habis.
    if (remaining.length === 0) score += 1000;
    else if (remaining.length === 1 && endsAfter && canPlay(remaining[0], endsAfter)) score += 40;

    // Sedikit variasi agar bot tidak monoton.
    score += Math.random() * 2.5;
    return { m, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].m;
}
