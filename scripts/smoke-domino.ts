// Smoke test mesin domino: simulasi penuh hingga set berakhir (dijalankan via bun).
import {
  createGame,
  legalMoves,
  playTile,
  passTurn,
  continueGame,
  GameState,
} from "../src/lib/domino/game";
import { botChooseMove } from "../src/lib/domino/bot";

function step(s: GameState): GameState {
  if (s.phase !== "playing") return s;
  const idx = s.turn;
  const move = botChooseMove(s, idx);
  if (move) return playTile(s, idx, move.tile, move.side);
  return passTurn(s, idx);
}

let failures = 0;

for (let sim = 0; sim < 60; sim++) {
  let s = createGame("Tester");
  let turns = 0;
  while (s.phase !== "setEnd" && turns < 5000) {
    s = step(s);
    turns++;
    if (s.phase === "roundEnd") s = continueGame(s);
  }
  if (turns >= 5000) {
    console.log(`SIM ${sim}: STUCK (5000 giliran) — round=${s.round} phase=${s.phase} passStreak=${s.passStreak}`);
    failures++;
    continue;
  }
  const r = s.setResult!;
  const sum = s.setsWon[0] + s.setsWon[1];
  const ok = sum >= 1 && s.scores[0] >= 0 && s.scores[1] >= 0;
  if (!ok) {
    console.log(`SIM ${sim}: hasil aneh`, { setsWon: s.setsWon, scores: s.scores, detail: r.detail });
    failures++;
  }
  if (sim === 0) {
    console.log(`SIM 0 selesai: ${r.detail} | skor ${s.scores[0]}-${s.scores[1]} | set ${s.setsWon[0]}-${s.setsWon[1]}`);
    console.log("Log terakhir:", s.log.slice(-6).map((l) => l.text));
  }
}

console.log(failures === 0 ? "\nSemua simulasi selesai tanpa masalah." : `\n${failures} simulasi bermasalah.`);
process.exit(failures === 0 ? 0 : 1);
