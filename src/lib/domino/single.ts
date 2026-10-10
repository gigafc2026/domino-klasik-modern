// Mode SINGLE — domino gaple 4 pemain bebas (FFA) vs bot / vs pemain.
// Aturan resmi "KATEGORI SINGLE" (a–j) diimplementasikan di sini:
//  a. Ronde berlanjut tanpa batas keras; target menang = 101 poin.
//  b. Pemenang = pertama mencapai 101 (dicek setiap akhir ronde).
//  c. Balak wajib ronde berputar (Ronde 8 otomatis Balak 0 = "ronde tambahan").
//  d. Skor seri saat mencapai 101 → tiebreak: paling sedikit sisa → paling
//     sedikit batu → seri (suit) paling kecil.
//  e. Membuat lawan pass → +7 poin untuk yang menurunkan batu.
//  f. Habis batu normal → + jumlah titik sisa SEMUA lawan (3 pemain).
//  g. Habis dua ujung cocok → 2× jumlah titik sisa lawan.
//  h. Habis balak sempurna → titik sisa lawan + 50 bonus.
//  i. Beradu (batu macet) → pemenang (paling sedikit sisa) dapat SEMUA titik
//     sisa di meja termasuk batunya sendiri.
//  j. Beradu seri → yang seri (selain penutup) : bila tersisa 1 penerima → ½ dari
//     semua titik sisa; bila banyak → masing-masing +11 (penutup dikecualikan).
import {
  FULL_SET,
  type BoardState,
  type RoundEndKind,
  type Tile,
  PENALTY_POINTS,
  TARGET_SCORE,
  TURN_SECONDS,
  balakForRound,
  boardEnds,
  emptyBoard,
  handBalaks,
  handPips,
  isBalak,
  placeTile,
  playableTiles,
  shuffle,
  startingPlayerIdx,
  suitOf,
} from "./engine";
import { randomBotIdentities } from "./names";
import { chooseBestMove } from "./strategy";

export type SinglePlayer = {
  idx: number;
  name: string;
  isBot: boolean;
  /** Foto wajah (untuk bot & pemain) — path /avatars/… */
  avatar?: string;
  hand: Tile[];
};
export type SingleLogEntry = { text: string; tone: "info" | "point" | "warn" | "end" };
export type SinglePhase = "playing" | "roundEnd" | "gameEnd";

export type SingleRoundResult = {
  kind: RoundEndKind;
  /** poin yang diambil tiap pemain pada ronde ini (length 4) */
  points: number[];
  detail: string;
  /** pemenang utama ronde (null bila pembagian seri) */
  winnerIdx: number | null;
};

export type SingleState = {
  players: SinglePlayer[];
  board: BoardState;
  turn: number;
  round: number;
  scores: number[]; // length 4 — skor individual FFA
  phase: SinglePhase;
  log: SingleLogEntry[];
  roundResult: SingleRoundResult | null;
  gameEnd: { winnerIdx: number; detail: string } | null;
  passStreak: number;
  turnStartedAt: number;
  lastCloser: number | null;
  timeoutsThisTurn: number;
  /**
   * Memori angka yang TERBUKTI tidak dipegang tiap kursi (dari riwayat pass
   * ronde ini): passLack[seat] = daftar angka ybs. tidak bisa dipasang saat itu.
   * Dipakai bot untuk memaksa lawan lewat & kontrol meja.
   */
  passLack?: number[][];
};

export const POINTS_MADE_OPPONENT_PASS = 7; // aturan e

/** Pemain yang menurunkan batu membuktikan ia MEMEGANG angkanya → hapus dari memori. */
function notePlayed(lack: number[][] | undefined, seat: number, tile: Tile): number[][] {
  const base = lack ?? [[], [], [], []];
  const set = new Set(base[seat] ?? []);
  set.delete(tile.a);
  set.delete(tile.b);
  return base.map((a, i) => (i === seat ? [...set] : [...a]));
}

/** Pemain yang pass membuktikan ia TIDAK memegang angka kedua ujung saat itu. */
function notePassed(
  lack: number[][] | undefined,
  seat: number,
  ends: [number, number] | null,
): number[][] {
  const base = lack ?? [[], [], [], []];
  if (!ends) return base;
  const set = new Set(base[seat] ?? []);
  set.add(ends[0]);
  set.add(ends[1]);
  return base.map((a, i) => (i === seat ? [...set].slice(-6) : [...a]));
}

function pushLog(s: SingleState, text: string, tone: SingleLogEntry["tone"] = "info") {
  s.log = [...s.log, { text, tone }].slice(-50);
}

export function createSingleGame(playerName: string): SingleState {
  const [kanan, atas, kiri] = randomBotIdentities(3);
  const state: SingleState = {
    players: [
      { idx: 0, name: playerName, isBot: false, hand: [] },
      { idx: 1, name: kanan!.name, isBot: true, avatar: kanan!.avatar, hand: [] },
      { idx: 2, name: atas!.name, isBot: true, avatar: atas!.avatar, hand: [] },
      { idx: 3, name: kiri!.name, isBot: true, avatar: kiri!.avatar, hand: [] },
    ],
    board: emptyBoard(),
    turn: 0,
    round: 0,
    scores: [0, 0, 0, 0],
    phase: "playing",
    log: [],
    roundResult: null,
    gameEnd: null,
    passStreak: 0,
    turnStartedAt: Date.now(),
    lastCloser: null,
    timeoutsThisTurn: 0,
    passLack: [[], [], [], []],
  };
  return startSingleRound(state);
}

/** Shuffle + bagikan 7 batu; ulangi bila ada pemain dengan ≥5 balak. */
export function startSingleRound(state: SingleState): SingleState {
  const round = state.round + 1;
  const s: SingleState = {
    ...state,
    round,
    board: emptyBoard(),
    passStreak: 0,
    roundResult: null,
    phase: "playing",
    gameEnd: null,
    lastCloser: null,
    timeoutsThisTurn: 0,
    passLack: [[], [], [], []],
    players: state.players.map((p) => ({ ...p, hand: [] })),
  };
  for (let attempt = 0; attempt < 50; attempt++) {
    const deck = shuffle(FULL_SET);
    const hands: Tile[][] = [0, 1, 2, 3].map((i) => deck.slice(i * 7, i * 7 + 7));
    if (hands.some((h) => handBalaks(h) >= 5)) continue; // 5–7 balak → shuffle ulang
    s.players = s.players.map((p, i) => ({ ...p, hand: hands[i] }));
    const starter = startingPlayerIdx(hands, round - 1);
    const balakN = balakForRound(round - 1);
    s.turn = starter;
    s.turnStartedAt = Date.now();
    pushLog(
      s,
      `Ronde ${round} dimulai — ${s.players[starter].name} memegang ${
        balakN === 0 ? "balak kosong (0-0)" : `balak ${balakN} (${balakN}-${balakN})`
      } dan turun lebih dulu.`,
      "info",
    );
    return s;
  }
  return s;
}

export function singleLegalMoves(state: SingleState, idx: number) {
  const ends = boardEnds(state.board);
  const hand = state.players[idx]?.hand ?? [];
  const moves: { tile: Tile; side: "left" | "right" }[] = [];
  const isFirstMove = state.board.left.length === 0 && state.board.right.length === 0;
  if (isFirstMove) {
    const n = balakForRound(state.round - 1);
    if (hand.some((t) => t.a === n && t.b === n)) moves.push({ tile: { a: n, b: n }, side: "right" });
    return moves;
  }
  for (const tile of playableTiles(hand, ends)) {
    if (!ends) moves.push({ tile, side: "right" });
    else {
      if (tile.a === ends[0] || tile.b === ends[0]) moves.push({ tile, side: "left" });
      if (tile.a === ends[1] || tile.b === ends[1]) moves.push({ tile, side: "right" });
    }
  }
  return moves;
}

export function hasSingleLegalMove(state: SingleState, idx: number) {
  return singleLegalMoves(state, idx).length > 0;
}

/** Pilih langkah bot mode SINGLE (FFA 1v3) — strategi profesional bersama. */
export function singleBotMove(state: SingleState): { tile: Tile; side: "left" | "right" } | null {
  const moves = singleLegalMoves(state, state.turn);
  if (moves.length === 0) return null;
  return chooseBestMove(
    {
      hand: state.players[state.turn].hand,
      board: state.board,
      round: state.round,
      seat: state.turn,
      mode: "single",
      passStreak: state.passStreak,
      lastCloser: state.lastCloser,
      names: state.players.map((p) => p.name),
      log: state.log,
      teammate: null,
      passLack: state.passLack,
    },
    moves,
  );
}

/** Aturan e: pemain yang membuat lawan pass mendapat +7 poin. */
function awardPass(s: SingleState, passer: number) {
  const receiver = s.lastCloser;
  if (receiver === null || receiver === passer) return;
  s.scores[receiver] += POINTS_MADE_OPPONENT_PASS;
  pushLog(
    s,
    `${s.players[receiver].name} +${POINTS_MADE_OPPONENT_PASS} (membuat ${s.players[passer].name} pass).`,
    "point",
  );
}

export function playSingleTile(
  state: SingleState,
  idx: number,
  tile: Tile,
  side: "left" | "right",
): SingleState {
  if (state.phase !== "playing" || state.turn !== idx) return state;
  const player = state.players[idx];
  if (!player.hand.some((t) => t.a === tile.a && t.b === tile.b)) return state;
  if (!singleLegalMoves(state, idx).some((m) => m.tile.a === tile.a && m.tile.b === tile.b && m.side === side))
    return state;

  const hand = player.hand.filter((t) => !(t.a === tile.a && t.b === tile.b));
  const players = state.players.map((p) => (p.idx === idx ? { ...p, hand } : p));
  const board = placeTile(state.board, tile, side);
  const endsBefore = boardEnds(state.board);
  const s: SingleState = {
    ...state,
    scores: [...state.scores],
    players,
    board,
    passStreak: 0,
    lastCloser: idx,
    timeoutsThisTurn: 0,
    passLack: notePlayed(state.passLack, idx, tile),
  };
  pushLog(s, `${player.name} menurunkan ${tile.a}-${tile.b}.`, "info");

  if (hand.length === 0) return finishSingleByEmptying(s, idx, tile, endsBefore);
  s.turn = (idx + 1) % 4;
  s.turnStartedAt = Date.now();

  let ns = s;
  for (let guard = 0; guard < 4; guard++) {
    if (hasSingleLegalMove(ns, ns.turn)) break;
    const passer = ns.turn;
    pushLog(ns, `${ns.players[passer].name} pass (tidak punya batu cocok).`, "info");
    awardPass(ns, passer);
    const stopped = stopRoundAtTarget(ns);
    if (stopped) return stopped;
    ns = {
      ...ns,
      passStreak: ns.passStreak + 1,
      turn: (ns.turn + 1) % 4,
      turnStartedAt: Date.now(),
      timeoutsThisTurn: 0,
      passLack: notePassed(ns.passLack, passer, boardEnds(ns.board)),
    };
  }
  if (ns.passStreak >= 4) return finishSingleByBeradu(ns);
  return ns;
}

export function passSingleTurn(state: SingleState, idx: number): SingleState {
  if (state.phase !== "playing" || state.turn !== idx) return state;
  if (hasSingleLegalMove(state, idx)) return state;
  let s: SingleState = {
    ...state,
    scores: [...state.scores],
    passStreak: state.passStreak + 1,
    turn: (idx + 1) % 4,
    turnStartedAt: Date.now(),
    timeoutsThisTurn: 0,
    passLack: notePassed(state.passLack, idx, boardEnds(state.board)),
  };
  pushLog(s, `${state.players[idx].name} pass.`, "info");
  awardPass(s, idx);
  const stopped = stopRoundAtTarget(s);
  if (stopped) return stopped;
  for (let guard = 0; guard < 4; guard++) {
    if (hasSingleLegalMove(s, s.turn)) break;
    const passer = s.turn;
    pushLog(s, `${s.players[passer].name} pass (tidak punya batu cocok).`, "info");
    awardPass(s, passer);
    const stopped = stopRoundAtTarget(s);
    if (stopped) return stopped;
    s = {
      ...s,
      passStreak: s.passStreak + 1,
      turn: (s.turn + 1) % 4,
      turnStartedAt: Date.now(),
      timeoutsThisTurn: 0,
      passLack: notePassed(s.passLack, passer, boardEnds(s.board)),
    };
  }
  if (s.passStreak >= 4) return finishSingleByBeradu(s);
  return s;
}

/** Aturan f/g/h — pemain menghabiskan batu. */
function finishSingleByEmptying(
  s: SingleState,
  idx: number,
  lastTile: Tile,
  endsBefore: [number, number] | null,
): SingleState {
  const remaining = s.players.map((p) => handPips(p.hand));
  const othersPips = remaining.reduce((sum, p, i) => (i === idx ? sum : sum + p), 0);

  let kind: RoundEndKind = "habis_normal";
  if (endsBefore) {
    const [e0, e1] = endsBefore;
    if (isBalak(lastTile)) {
      if (e0 === lastTile.a && e1 === lastTile.a) kind = "habis_balak_sempurna";
    } else if ((lastTile.a === e0 && lastTile.b === e1) || (lastTile.a === e1 && lastTile.b === e0)) {
      kind = "habis_dua_ujung";
    }
  }

  const points = [0, 0, 0, 0];
  let detail: string;
  if (kind === "habis_normal") {
    points[idx] = othersPips;
    detail = `Habis batu normal — +${othersPips} (jumlah titik sisa lawan)`;
  } else if (kind === "habis_dua_ujung") {
    points[idx] = othersPips * 2;
    detail = `Habis dua ujung cocok — +${othersPips * 2} (2× titik sisa lawan)`;
  } else {
    points[idx] = othersPips + 50;
    detail = `Habis balak sempurna — +${othersPips} + 50 = +${othersPips + 50}`;
  }

  const res: SingleRoundResult = { kind, points, detail, winnerIdx: idx };
  const ns = { ...s };
  applySingleRoundPoints(ns, res);
  pushLog(ns, `${s.players[idx].name} habis batu — ${res.detail}.`, "point");
  return endSingleRound(ns, res);
}

/** Aturan i/j — beradu (batu macet). */
function finishSingleByBeradu(state: SingleState): SingleState {
  const pips = state.players.map((p) => handPips(p.hand));
  const total = pips.reduce((a, b) => a + b, 0);
  const min = Math.min(...pips);
  const minHolders = [0, 1, 2, 3].filter((i) => pips[i] === min);
  const closer = state.lastCloser ?? (state.turn + 3) % 4;

  const points = [0, 0, 0, 0];
  let kind: RoundEndKind;
  let detail: string;
  let winnerIdx: number | null;

  if (minHolders.length === 1) {
    // Aturan i: pemenang (paling sedikit sisa) mengambil semua, termasuk batu sendiri.
    kind = "beradu_menang";
    const w = minHolders[0];
    points[w] = total;
    detail = `Beradu — ${state.players[w].name} paling sedikit sisa, +${total} (semua titik sisa di meja)`;
    winnerIdx = w;
  } else {
    // Aturan j: seri.
    kind = "beradu_draw";
    const recipients = minHolders.filter((i) => i !== closer);
    if (recipients.length === 1) {
      const half = Math.floor(total / 2);
      points[recipients[0]] = half;
      detail = `Beradu seri — ${state.players[recipients[0]].name} +${half} (½ dari semua titik sisa)`;
      winnerIdx = recipients[0];
    } else if (recipients.length > 1) {
      recipients.forEach((i) => (points[i] = PENALTY_POINTS));
      detail = `Beradu seri — ${recipients
        .map((i) => state.players[i].name)
        .join(", ")} +${PENALTY_POINTS} (penyusut seri, penutup dikecualikan)`;
      winnerIdx = null;
    } else {
      detail = "Beradu seri — tidak ada poin terbagi";
      winnerIdx = null;
    }
  }

  const res: SingleRoundResult = { kind, points, detail, winnerIdx };
  const ns = { ...state };
  applySingleRoundPoints(ns, res);
  pushLog(ns, `Beradu (batu macet) — ${res.detail}.`, kind === "beradu_menang" ? "point" : "warn");
  return endSingleRound(ns, res);
}

function applySingleRoundPoints(s: SingleState, res: SingleRoundResult) {
  s.scores = s.scores.map((v, i) => v + (res.points[i] ?? 0));
}

function endSingleRound(s: SingleState, res: SingleRoundResult): SingleState {
  s.roundResult = res;
  s.phase = "roundEnd";
  maybeEndSingleGame(s);
  return s;
}

/** Cek akhir game: bila ada skor ≥ 101, tentukan pemenang (dengan tiebreak d). */
function maybeEndSingleGame(s: SingleState): boolean {
  const max = Math.max(...s.scores);
  if (max < TARGET_SCORE) return false;
  s.phase = "gameEnd";
  s.gameEnd = decideGameEnd(s);
  pushLog(s, s.gameEnd.detail, "end");
  return true;
}

/**
 * Ronde langsung berakhir BEGITU ada pemain mencapai ≥ 101 poin — termasuk
 * saat poin tersebut datang dari aturan e (+7 membuat lawan pass) di tengah ronde.
 * Mengembalikan state terminal (gameEnd) bila iya, atau null bila belum.
 */
function stopRoundAtTarget(s: SingleState): SingleState | null {
  const max = Math.max(...s.scores);
  if (max < TARGET_SCORE) return null;
  s.phase = "gameEnd";
  s.gameEnd = decideGameEnd(s);
  pushLog(
    s,
    `${s.players[s.scores.indexOf(max)].name} mencapai ${max} poin (≥ ${TARGET_SCORE}) — ronde langsung berakhir. ${s.gameEnd.detail}`,
    "end",
  );
  return s;
}

/** Aturan d: menang dengan skor seri → paling sedikit sisa → paling sedikit batu → seri terkecil. */
function decideGameEnd(s: SingleState): { winnerIdx: number; detail: string } {
  const max = Math.max(...s.scores);
  const top = [0, 1, 2, 3].filter((i) => s.scores[i] === max);
  if (top.length === 1) {
    const w = top[0];
    return { winnerIdx: w, detail: `${s.players[w].name} menang dengan ${s.scores[w]} poin!` };
  }
  const hands = s.players.map((p) => p.hand);
  const pipsOf = (i: number) => handPips(hands[i]);
  const tilesOf = (i: number) => hands[i].length;
  const minSuit = (i: number) => (hands[i].length ? Math.min(...hands[i].map(suitOf)) : 7);
  const ranked = [...top].sort(
    (a, b) => pipsOf(a) - pipsOf(b) || tilesOf(a) - tilesOf(b) || minSuit(a) - minSuit(b) || a - b,
  );
  const w = ranked[0];
  return {
    winnerIdx: w,
    detail: `${s.players[w].name} menang — skor seri ${max}, menang tiebreak (paling sedikit sisa)!`,
  };
}

/**
 * Lanjut ke RONDE berikutnya saat ronde berakhir, atau MAIN LAGI (permainan baru,
 * skor direset) saat permainan sudah selesai (ada pemain ≥ 101). Kursi, nama,
 * avatar, dan status bot tiap pemain dipertahankan; riwayat permainan sebelumnya
 * tidak dibawa.
 */
export function continueSingleGame(state: SingleState): SingleState {
  if (state.phase === "roundEnd") return startSingleRound({ ...state, phase: "playing" });
  if (state.phase === "gameEnd") {
    const fresh = createSingleGame(state.players[0]?.name ?? "Pemain");
    const players: SinglePlayer[] = fresh.players.map((p, i) => ({
      ...p,
      name: state.players[i]?.name ?? p.name,
      isBot: state.players[i]?.isBot ?? p.isBot,
      avatar: state.players[i]?.avatar,
    }));
    return { ...fresh, players };
  }
  return state;
}

/**
 * Batas waktu 30 detik di mode SINGLE — TANPA penalti poin & TANPA pass:
 * batu rekomendasi versi bot otomatis diturunkan ke meja, lalu giliran
 * dilanjutkan ke pemain berikutnya (timer 30 detik baru).
 * Pengecualian: bila pemain benar-benar tidak punya batu cocok, sistem
 * melewati gilirannya otomatis — satu-satunya cara agar ronde tetap jalan.
 */
export function applySingleTimeoutPenalty(state: SingleState): SingleState {
  if (state.phase !== "playing") return state;
  const idx = state.turn;
  const move = singleBotMove(state);
  const s: SingleState = { ...state, timeoutsThisTurn: 1 };

  if (!move) {
    pushLog(
      s,
      `${state.players[idx].name} melebihi 30 detik — tidak ada batu cocok, giliran dilewati otomatis (tanpa penalti poin).`,
      "warn",
    );
    return { ...passSingleTurn(s, idx), timeoutsThisTurn: 1 };
  }

  pushLog(
    s,
    `${state.players[idx].name} melebihi 30 detik — batu ${move.tile.a}-${move.tile.b} diturunkan otomatis (rekomendasi versi bot).`,
    "warn",
  );
  return { ...playSingleTile(s, idx, move.tile, move.side), timeoutsThisTurn: 1 };
}

export const singleTurnTimeLimit = TURN_SECONDS;
