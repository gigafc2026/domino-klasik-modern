// Aturan domino klasik (gaple) — implementasi sesuai peraturan resmi.
// Semua perhitungan poin, Beradu, Apollo, penalti dan kondisi khusus ada di sini.

export type Tile = { a: number; b: number };

export const FULL_SET: Tile[] = (() => {
  const t: Tile[] = [];
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) t.push({ a, b });
  return t;
})();

export const isBalak = (t: Tile) => t.a === t.b;
export const pip = (t: Tile) => t.a + t.b;
export const handPips = (h: Tile[]) => h.reduce((s, t) => s + pip(t), 0);
export const handBalaks = (h: Tile[]) => h.filter(isBalak).length;

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Balak wajib: Ronde 1 → kosong, Ronde 2 → 1, dst (kembali ke 0 setelah 6). */
export const balakForRound = (round: number) => round % 7;
export const balakTile = (n: number): Tile => ({ a: n, b: n });

/** Pemain yang memegang balak wajib memulai ronde. */
export function startingPlayerIdx(hands: Tile[][], round: number): number {
  const n = balakForRound(round);
  return hands.findIndex((h) => h.some((t) => t.a === n && t.b === n));
}

/** Batu yang bisa dimainkan dengan ujung meja saat ini. */
export function playableTiles(hand: Tile[], ends: [number, number] | null) {
  if (!ends) return hand;
  return hand.filter((t) => t.a === ends[0] || t.a === ends[1] || t.b === ends[0] || t.b === ends[1]);
}

export const canPlay = (t: Tile, ends: [number, number] | null) =>
  !ends || t.a === ends[0] || t.a === ends[1] || t.b === ends[0] || t.b === ends[1];

// ── Struktur papan ─────────────────────────────────────────────────────────

export type PlacedTile = { tile: Tile; playerIdx: number; turn: number; double: boolean };
export type BoardState = {
  left: Tile[];
  right: Tile[];
  /** sisi tempat batu TERAKHIR diturunkan (untuk sorot batu penutup ronde) */
  lastSide?: "left" | "right";
};

export function emptyBoard(): BoardState {
  return { left: [], right: [] };
}

export function boardEnds(board: BoardState): [number, number] | null {
  if (board.left.length === 0 && board.right.length === 0) return null;
  const first = board.left[0] ?? board.right[0];
  const last = board.right[board.right.length - 1] ?? board.left[board.left.length - 1];
  // ujung kiri = sisi terbuka kiri, ujung kanan = sisi terbuka kanan
  return [first.a, last.b];
}

export function placeTile(board: BoardState, tile: Tile, side: "left" | "right"): BoardState {
  if (board.left.length === 0 && board.right.length === 0) {
    // Batu pertama (balak pembuka) diletakkan lurus menghadap partner.
    return { left: [], right: [tile], lastSide: "right" as const };
  }
  if (side === "left") {
    // Ujung kiri terbuka: sisi a dari batu terkiri, atau sisi a batu pertama bila rantai kiri kosong.
    const open = board.left.length > 0 ? board.left[0].a : board.right[0].a;
    const t = tile.b === open ? tile : { a: tile.b, b: tile.a };
    return { left: [t, ...board.left], right: board.right, lastSide: "left" as const };
  }
  const lastRight = board.right[board.right.length - 1];
  const open = lastRight ? lastRight.b : board.left[board.left.length - 1].b;
  const t = tile.a === open ? tile : { a: tile.b, b: tile.a };
  return { left: board.left, right: [...board.right, t], lastSide: "right" as const };
}

/** Batu pertama yang diletakkan harus balak wajib ronde tsb. */
export function mustPlayBalak(board: BoardState, round: number): boolean {
  return board.left.length === 0 && board.right.length === 0;
}

/** Seri (suit) batu: nilai yang sama di kedua sisi atau keluarga n. */
export const suitOf = (t: Tile) => Math.min(t.a, t.b);

/** "Balak Kosong Mati": semua seri kosong turun kecuali balak kosong → 13 titik. */
export function balakKosongMati(hand: Tile[], board: BoardState): boolean {
  const zerosOnBoard = [...board.left, ...board.right].filter((t) => suitOf(t) === 0);
  const zeroInHand = hand.filter((t) => t.a === 0 || t.b === 0);
  const onlyBalakKosong = zeroInHand.length === 1 && isBalak(zeroInHand[0]);
  return onlyBalakKosong && zerosOnBoard.length >= 6;
}

/** Cek kemenangan khusus: 7 balak atau 7 batu seri sama. */
export function sevenBalaks(hand: Tile[]) {
  if (handBalaks(hand) === 7) return true;
  for (let s = 0; s <= 6; s++) {
    if (hand.every((t) => t.a === s || t.b === s) && hand.length === 7) return true;
  }
  return false;
}

/** Batu terakhir cocok dengan kedua ujung meja (habis dua ujung cocok). */
export function endsMatchBoth(tile: Tile, ends: [number, number] | null): boolean {
  if (!ends) return false;
  const sides = [tile.a, tile.b];
  return sides.includes(ends[0]) && sides.includes(ends[1]) && ends[0] !== ends[1];
}

// ── Penilaian akhir ronde ──────────────────────────────────────────────────

export type RoundEndKind =
  | "habis_normal"
  | "habis_dua_ujung"
  | "habis_balak_sempurna"
  | "tujuh_balak"
  | "beradu_menang"
  | "beradu_draw"
  | "beradu_kalah";

export type RoundResult = {
  kind: RoundEndKind;
  /** tim (0 = tim A pemain 0&2, 1 = tim B pemain 1&3) yang memenangkan ronde; null = draw total */
  winnerTeam: 0 | 1 | null;
  winnerPlayerIdx: number | null;
  /** poin yang ditambahkan ke skor tim pemenang */
  points: number;
  poinPerTim: [number, number];
  detail: string;
};

/**
 * Perhitungan poin ronde mengikuti aturan klasik:
 * - habis normal   : poin = total titik sisa lawan
 * - dua ujung cocok: poin = 2× total titik sisa lawan
 * - balak sempurna : poin = titik sisa lawan + 50
 * - beradu menang  : semua titik sisa di meja
 * - beradu draw    : poin ke lawan (sebagian aturan single)
 * - beradu kalah   : 2× titik sisa ke lawan
 */
export function computeRoundResult(opts: {
  finisherIdx: number | null; // null jika beradu
  kind: RoundEndKind;
  hands: Tile[][]; // sisa tangan saat ronde berakhir
  board: BoardState;
}): RoundResult {
  const { finisherIdx, kind, hands } = opts;
  const teamOf = (p: number) => (p % 2) as 0 | 1;
  // "Balak Kosong Mati": sisa hanya balak kosong sementara seri kosong lain sudah turun → 13 titik.
  const remaining = hands.map((h) => (balakKosongMati(h, opts.board) ? 13 : handPips(h)));
  const totalRemaining = remaining.reduce((s, p) => s + p, 0);

  let winnerTeam: 0 | 1 | null = null;
  let winnerPlayerIdx: number | null = finisherIdx;
  let points = 0;
  let detail = "";

  if (kind === "habis_normal" || kind === "habis_dua_ujung" || kind === "habis_balak_sempurna") {
    const t = teamOf(finisherIdx!);
    const loserPips = t === 0 ? remaining[1] + remaining[3] : remaining[0] + remaining[2];
    if (kind === "habis_normal") {
      points = loserPips;
      detail = `Habis batu normal — poin ${loserPips}`;
    } else if (kind === "habis_dua_ujung") {
      points = loserPips * 2;
      detail = `Habis dua ujung cocok — poin ${loserPips * 2} (2×)`;
    } else {
      points = loserPips + 50;
      detail = `Habis balak sempurna — poin ${loserPips} + 50`;
    }
    winnerTeam = t;
  } else if (kind === "tujuh_balak") {
    winnerTeam = teamOf(finisherIdx!);
    points = 101;
    detail = "Tujuh balak / satu seri lengkap — Set dimenangkan langsung (skor 101)";
  } else if (kind === "beradu_menang") {
    const t = teamOf(finisherIdx!);
    points = totalRemaining;
    detail = `Beradu — penutup menang, poin ${totalRemaining}`;
    winnerTeam = t;
  } else if (kind === "beradu_draw") {
    const t = teamOf(finisherIdx!);
    const opp = (1 - t) as 0 | 1;
    points = Math.floor(totalRemaining / 2);
    detail = `Beradu seri — poin ${points} ke tim lawan`;
    winnerTeam = opp;
  } else if (kind === "beradu_kalah") {
    const t = teamOf(finisherIdx!);
    const opp = (1 - t) as 0 | 1;
    points = totalRemaining * 2;
    detail = `Beradu kalah — poin ${points * 2} ke tim lawan (2×)`;
    winnerTeam = opp;
  }

  const poinPerTim: [number, number] = [0, 0];
  if (winnerTeam !== null) poinPerTim[winnerTeam] = points;
  return { kind, winnerTeam, winnerPlayerIdx, points, poinPerTim, detail };
}

export type SetResult = {
  winnerTeam: 0 | 1 | null;
  apollo: boolean;
  scores: [number, number];
  detail: string;
};

/** Setelah poin ronde ditambahkan, cek akhir set (101, Apollo, penalti). */
export function evaluateSet(
  scores: [number, number],
  lastRoundWasApolloEligible: boolean,
  firstRound: boolean,
): SetResult | null {
  const [a, b] = scores;
  if (a >= 101 || b >= 101) {
    const winnerTeam = a >= 101 ? 0 : 1;
    const loserScore = winnerTeam === 0 ? b : a;
    // Apollo: lawan masih 0 poin; tidak berlaku di ronde pertama dan ronde tujuh balak.
    const apollo = loserScore === 0 && lastRoundWasApolloEligible && !firstRound;
    return {
      winnerTeam,
      apollo,
      scores: [...scores] as [number, number],
      detail: apollo ? "APOLLO! Dua set dimenangkan sekaligus (lawan tetap 0 poin)" : "Set selesai",
    };
  }
  return null;
}

export const TEAM_NAMES = ["Tim Anda", "Tim Lawan"];
export const teamOf = (p: number) => (p % 2) as 0 | 1;
export const PENALTY_POINTS = 11;
export const TARGET_SCORE = 101;
export const TURN_SECONDS = 30;
