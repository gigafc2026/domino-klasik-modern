// Uji cepat aturan penalti timeout: +11 lalu timer reset; timeout ke-2 → 101.
import { applyTimeoutPenalty, createGame } from "../src/lib/domino/game";

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exit(1);
  }
  console.log("OK:", msg);
}

const base = createGame("Anda");
// Giliran pemain 0 (tim 0) → lawan = tim 1
let s = { ...base, phase: "playing" as const, turn: 0, scores: [0, 0] as [number, number] };

// ── Timeout pertama ──
const t0 = s.turnStartedAt;
const s1 = applyTimeoutPenalty(s);
assert(s1.scores[1] === 11, "timeout pertama: tim lawan +11");
assert(s1.scores[0] === 0, "timeout pertama: skor tim sendiri tetap");
assert(s1.turn === 0, "timeout pertama: giliran TETAP di pemain yang sama");
assert(s1.turnStartedAt >= t0, "timeout pertama: timer direset");
assert(s1.timeoutsThisTurn === 1, "timeout pertama: penanda 1× tercatat");
assert(s1.phase === "playing", "timeout pertama: permainan lanjut");

// ── Timeout kedua (giliran sama) ──
const s2 = applyTimeoutPenalty(s1);
assert(s2.scores[1] === 101, "timeout kedua: tim lawan menang 101");
assert(s2.phase === "setEnd", "timeout kedua: set berakhir");
assert(s2.setResult?.winnerTeam === 1, "timeout kedua: pemenang tim lawan");

// ── Reset penanda setelah giliran pindah (playTile/pass simulasi) ──
const s3 = applyTimeoutPenalty({ ...base, turn: 1, scores: [0, 0] as [number, number], timeoutsThisTurn: 0 });
assert(s3.scores[0] === 11 && s3.turn === 1, "giliran tim 1: penalti +11 ke tim 0, giliran tetap");

// ── Timeout ke-101 tidak melewati target bila skor sudah tinggi ──
const s4 = applyTimeoutPenalty({
  ...base,
  turn: 0,
  scores: [95, 90] as [number, number],
  timeoutsThisTurn: 1,
});
assert(s4.scores[1] === 101 && s4.phase === "setEnd", "timeout ke-2: skor disetel tepat 101 (bukan 112)");

console.log("\nSemua uji penalti timeout lulus.");
