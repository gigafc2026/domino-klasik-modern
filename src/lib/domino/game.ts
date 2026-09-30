// Orkestrasi permainan: ronde, set, giliran, penalti 30 detik.
// Bot mengeksekusi keputusan dari modul bot.
import {
  balakForRound,
  boardEnds,
  canPlay,
  computeRoundResult,
  emptyBoard,
  evaluateSet,
  FULL_SET,
  handBalaks,
  handPips,
  isBalak,
  placeTile,
  playableTiles,
  RoundEndKind,
  RoundResult,
  sevenBalaks,
  startingPlayerIdx,
  Tile,
  TURN_SECONDS,
  type BoardState,
} from "./engine";
import { botChooseMove } from "./bot";

export type GamePlayer = {
  idx: number; // 0 = bawah (Anda), 1 = kanan, 2 = atas, 3 = kiri
  name: string;
  isBot: boolean;
  hand: Tile[];
};

export type LogEntry = { text: string; tone: "info" | "point" | "warn" | "end" };

export type GamePhase = "playing" | "roundEnd" | "setEnd";

export type GameState = {
  players: GamePlayer[];
  board: BoardState;
  turn: number;
  round: number; // 1..7 (bisa lebih untuk ronde tambahan)
  scores: [number, number]; // [Tim Anda, Tim Lawan]
  setsWon: [number, number];
  phase: GamePhase;
  log: LogEntry[];
  roundResult: RoundResult | null;
  setResult: { apollo: boolean; winnerTeam: 0 | 1; detail: string } | null;
  passStreak: number;
  turnStartedAt: number;
  lastCloser: number | null; // pemain terakhir yang menurunkan batu
};

export const POINTS_MADE_OPPONENT_PASS = 7;

export function createGame(playerName: string): GameState {
  const state: GameState = {
    players: [
      { idx: 0, name: playerName, isBot: false, hand: [] },
      { idx: 1, name: "Bot Kanan", isBot: true, hand: [] },
      { idx: 2, name: "Bot Atas", isBot: true, hand: [] },
      { idx: 3, name: "Bot Kiri", isBot: true, hand: [] },
    ],
    board: emptyBoard(),
    turn: 0,
    round: 0,
    scores: [0, 0],
    setsWon: [0, 0],
    phase: "playing",
    log: [],
    roundResult: null,
    setResult: null,
    passStreak: 0,
    turnStartedAt: Date.now(),
    lastCloser: null,
  };
  return startRound(state);
}

function pushLog(state: GameState, text: string, tone: LogEntry["tone"] = "info") {
  state.log = [...state.log, { text, tone }].slice(-50);
}

/** Shuffle + bagikan 7 batu; ulangi bila ada pemain dengan 5–6 balak. */
export function startRound(state: GameState): GameState {
  const round = state.round + 1;
  const s: GameState = {
    ...state,
    round,
    board: emptyBoard(),
    passStreak: 0,
    roundResult: null,
    phase: "playing",
    lastCloser: null,
    players: state.players.map((p) => ({ ...p, hand: [] })),
  };

  for (let attempt = 0; attempt < 30; attempt++) {
    const deck = shuffleDeck(FULL_SET);
    const hands: Tile[][] = [0, 1, 2, 3].map((i) => deck.slice(i * 7, i * 7 + 7));
    const counts = hands.map(handBalaks);
    const sevenIdx = counts.findIndex((c) => c >= 7);
    if (sevenIdx >= 0) {
      // Tujuh balak / satu seri lengkap: Ronde & Set berakhir, skor tim ybs. digenapkan 101.
      // Apollo tidak berlaku untuk kemenangan ini.
      s.players = s.players.map((p, i) => ({ ...p, hand: hands[i] }));
      const team = (sevenIdx % 2) as 0 | 1;
      const res = computeRoundResult({
        finisherIdx: sevenIdx,
        kind: "tujuh_balak",
        hands: hands.map((h, i) => (i === sevenIdx ? [] : h)),
        board: s.board,
      });
      s.scores = [...s.scores] as [number, number];
      s.scores[team] = 101;
      s.roundResult = res;
      pushLog(s, `${s.players[sevenIdx].name} memegang tujuh balak — set berakhir langsung (skor 101).`, "end");
      finalizeSet(s, false);
      return s;
    }
    if (counts.some((c) => c >= 5)) continue; // 5–6 balak → shuffle diulang otomatis
    s.players = s.players.map((p, i) => ({ ...p, hand: hands[i] }));
    const starter = startingPlayerIdx(hands, round - 1);
    s.turn = starter;
    s.turnStartedAt = Date.now();
    pushLog(
      s,
      `Ronde ${round} dimulai — ${s.players[starter].name} memegang balak ${balakForRound(round - 1)} dan turun lebih dulu.`,
      "info",
    );
    return s;
  }
  return s;
}

function shuffleDeck<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function legalMoves(state: GameState, idx: number) {
  const ends = boardEnds(state.board);
  const hand = state.players[idx].hand;
  const moves: { tile: Tile; side: "left" | "right" }[] = [];
  const isFirstMove = state.board.left.length === 0 && state.board.right.length === 0;
  for (const tile of playableTiles(hand, isFirstMove ? null : ends)) {
    if (isFirstMove) {
      if (isBalak(tile)) moves.push({ tile, side: "right" });
    } else if (!ends) {
      moves.push({ tile, side: "right" });
    } else {
      if (tile.a === ends[0] || tile.b === ends[0]) moves.push({ tile, side: "left" });
      if (tile.a === ends[1] || tile.b === ends[1]) moves.push({ tile, side: "right" });
    }
  }
  return moves;
}

export function hasLegalMove(state: GameState, idx: number) {
  return legalMoves(state, idx).length > 0;
}

export function botMove(state: GameState): { tile: Tile; side: "left" | "right" } | null {
  return botChooseMove(state, state.turn);
}

/** Pemain menurunkan batu. Mengembalikan state baru. */
export function playTile(
  state: GameState,
  idx: number,
  tile: Tile,
  side: "left" | "right",
): GameState {
  if (state.phase !== "playing" || state.turn !== idx) return state;
  const player = state.players[idx];
  if (!player.hand.some((t) => t.a === tile.a && t.b === tile.b)) return state;
  if (!legalMoves(state, idx).some((m) => m.tile.a === tile.a && m.tile.b === tile.b && m.side === side))
    return state;

  const hand = player.hand.filter((t) => !(t.a === tile.a && t.b === tile.b));
  const players = state.players.map((p) => (p.idx === idx ? { ...p, hand } : p));
  const board = placeTile(state.board, tile, side);
  const endsBefore = boardEnds(state.board);
  const s: GameState = {
    ...state,
    players,
    board,
    passStreak: 0,
    lastCloser: idx,
  };
  pushLog(s, `${player.name} menurunkan ${tile.a}-${tile.b}.`, "info");

  if (hand.length === 0) return finishByEmptying(s, idx, tile, endsBefore);
  s.turn = (idx + 1) % 4;
  s.turnStartedAt = Date.now();
  // Jika pemain berikutnya tidak punya langkah, catat pass berantai otomatis
  // hingga ada yang bisa main atau seluruh meja macet (beradu).
  let ns = s;
  for (let guard = 0; guard < 4; guard++) {
    if (hasLegalMove(ns, ns.turn)) break;
    const passer = ns.turn;
    pushLog(ns, `${ns.players[passer].name} pass (tidak punya batu cocok).`, "info");
    ns = { ...ns, passStreak: ns.passStreak + 1, turn: (ns.turn + 1) % 4, turnStartedAt: Date.now() };
  }
  if (ns.passStreak >= 4) return finishByBeradu(ns);
  return ns;
}

export function passTurn(state: GameState, idx: number): GameState {
  if (state.phase !== "playing" || state.turn !== idx) return state;
  if (hasLegalMove(state, idx)) return state; // pass palsu diblokir otomatis
  let s: GameState = {
    ...state,
    passStreak: state.passStreak + 1,
    turn: (idx + 1) % 4,
    turnStartedAt: Date.now(),
  };
  pushLog(s, `${state.players[idx].name} pass.`, "info");
  // Rantai pass otomatis untuk pemain berikutnya yang juga macet.
  for (let guard = 0; guard < 4; guard++) {
    if (hasLegalMove(s, s.turn)) break;
    const passer = s.turn;
    pushLog(s, `${s.players[passer].name} pass (tidak punya batu cocok).`, "info");
    s = { ...s, passStreak: s.passStreak + 1, turn: (s.turn + 1) % 4, turnStartedAt: Date.now() };
  }
  if (s.passStreak >= 4) return finishByBeradu(s);
  return s;
}

/** Ronde berakhir karena pemain menghabiskan batu. */
function finishByEmptying(s: GameState, idx: number, lastTile: Tile, endsBefore: [number, number] | null): GameState {
  const hands = s.players.map((p) => p.hand);
  let kind: RoundEndKind = "habis_normal";
  if (endsBefore) {
    const [e0, e1] = endsBefore;
    if (isBalak(lastTile)) {
      // Habis balak sempurna: balak cocok dengan kedua ujung (kedua ujung bernilai sama).
      if (e0 === lastTile.a && e1 === lastTile.a) kind = "habis_balak_sempurna";
    } else if (
      (lastTile.a === e0 && lastTile.b === e1) ||
      (lastTile.a === e1 && lastTile.b === e0)
    ) {
      // Habis dua ujung cocok: batu terakhir menyambung kedua ujung sekaligus.
      kind = "habis_dua_ujung";
    }
  }
  const res = computeRoundResult({ finisherIdx: idx, kind, hands, board: s.board });
  const ns = { ...s };
  applyRoundPoints(ns, res);
  pushLog(ns, `${s.players[idx].name} habis batu — ${res.detail}.`, "point");
  return endRound(ns, res, true);
}

/** Ronde berakhir karena beradu (empat pemain berturut-turut tidak bisa main). */
function finishByBeradu(state: GameState): GameState {
  const hands = state.players.map((p) => p.hand);
  const pips = hands.map(handPips);
  const closer = state.lastCloser ?? ((state.turn + 3) % 4);
  const closerPips = pips[closer];
  const opponents = [0, 1, 2, 3].filter((i) => i !== closer);
  const minOpp = Math.min(...opponents.map((i) => pips[i]));
  let kind: RoundEndKind;
  if (closerPips < minOpp) kind = "beradu_menang";
  else if (closerPips === minOpp) kind = "beradu_draw";
  else kind = "beradu_kalah";
  const res = computeRoundResult({ finisherIdx: closer, kind, hands, board: state.board });
  const ns = { ...state };
  applyRoundPoints(ns, res);
  pushLog(ns, `Beradu (batu macet) — ${res.detail}.`, kind === "beradu_menang" ? "point" : "warn");
  return endRound(ns, res, true);
}

function applyRoundPoints(s: GameState, res: RoundResult) {
  s.scores = [
    s.scores[0] + res.poinPerTim[0],
    s.scores[1] + res.poinPerTim[1],
  ];
}

function endRound(s: GameState, res: RoundResult, apolloEligible: boolean): GameState {
  s.roundResult = res;
  s.phase = "roundEnd";
  finalizeSet(s, apolloEligible && s.round > 1);
  // Kategori single: maksimal tujuh ronde — poin tertinggi menang bila 101 belum tercapai.
  const stillPlaying = (s.phase as string) === "playing";
  if (stillPlaying && s.round >= 7) {
    const [a, b] = s.scores;
    if (a !== b || s.round > 7) {
      let winnerTeam: 0 | 1;
      let detail: string;
      if (a !== b) {
        winnerTeam = a > b ? 0 : 1;
        detail = `Tujuh ronde berakhir — menang dengan poin tertinggi ${Math.max(a, b)}`;
      } else {
        // Tiebreaker: sisa titik batu tersedikit, lalu jumlah batu tersedikit, lalu seri terkecil.
        const pips = [
          handPips(s.players[0].hand) + handPips(s.players[2].hand),
          handPips(s.players[1].hand) + handPips(s.players[3].hand),
        ];
        const counts = [s.players[0].hand.length + s.players[2].hand.length, s.players[1].hand.length + s.players[3].hand.length];
        const minSuit = [
          Math.min(...[...s.players[0].hand, ...s.players[2].hand].map((t) => Math.min(t.a, t.b)), 7),
          Math.min(...[...s.players[1].hand, ...s.players[3].hand].map((t) => Math.min(t.a, t.b)), 7),
        ];
        if (pips[0] !== pips[1]) {
          winnerTeam = pips[0] < pips[1] ? 0 : 1;
          detail = "Masih seri — diputus sisa titik batu tersedikit";
        } else if (counts[0] !== counts[1]) {
          winnerTeam = counts[0] < counts[1] ? 0 : 1;
          detail = "Masih seri — diputus jumlah batu tersedikit";
        } else {
          winnerTeam = minSuit[0] <= minSuit[1] ? 0 : 1;
          detail = "Masih seri — diputus jenis seri batu terkecil";
        }
      }
      s.phase = "setEnd";
      s.setResult = { apollo: false, winnerTeam, detail };
      s.setsWon = [...s.setsWon] as [number, number];
      s.setsWon[winnerTeam] += 1;
      pushLog(s, detail, "end");
    }
  }
  return s;
}

function finalizeSet(s: GameState, apolloEligible: boolean) {
  const setResult = evaluateSet(s.scores, apolloEligible, s.round === 1);
  if (setResult) {
    s.phase = "setEnd";
    s.setResult = {
      apollo: setResult.apollo,
      winnerTeam: setResult.winnerTeam!,
      detail: setResult.detail,
    };
    s.scores = setResult.scores;
    s.setsWon = [...s.setsWon] as [number, number];
    s.setsWon[setResult.winnerTeam!] += setResult.apollo ? 2 : 1;
    pushLog(s, setResult.detail, "end");
  }
}

/** Lanjut ke ronde berikutnya; bila set sudah berakhir, mulai set baru (reset aturan ronde). */
export function continueGame(state: GameState): GameState {
  if (state.phase === "setEnd") {
    const fresh = createGame(state.players[0].name);
    return { ...fresh, setsWon: state.setsWon };
  }
  return startRound({ ...state, phase: "playing" });
}

/** Penalti melewati 30 detik: tim lawan mendapat +11 poin, lalu giliran pindah. */
export function applyTimeoutPenalty(state: GameState): GameState {
  if (state.phase !== "playing") return state;
  const idx = state.turn;
  const team = (idx % 2) as 0 | 1;
  const opp = (1 - team) as 0 | 1;
  let s: GameState = { ...state, scores: [...state.scores] as [number, number] };
  s.scores[opp] += 11;
  pushLog(s, `${state.players[idx].name} melebihi 30 detik — penalti 11 poin untuk tim lawan.`, "warn");
  finalizeSet(s, true);
  if (s.phase === "setEnd") return s;
  // Lewati giliran pemain yang timeout agar penalti tidak terulang tanpa akhir.
  s.turn = (idx + 1) % 4;
  s.turnStartedAt = Date.now();
  return s;
}

export const turnTimeLimit = TURN_SECONDS;
export { handBalaks, handPips, sevenBalaks, canPlay, boardEnds, isBalak, computeRoundResult };
