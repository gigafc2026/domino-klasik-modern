// Cek cepat: batu pertama tiap ronde harus tepat balak wajib ronde tsb.
import { createGame, continueGame, legalMoves, passTurn, playTile } from "../src/lib/domino/game";
import { botChooseMove } from "../src/lib/domino/bot";

let failures = 0;

for (let sim = 0; sim < 10; sim++) {
  let s = createGame("Tester");
  const firsts: string[] = [];
  let guard = 0;
  while (s.phase !== "setEnd" && guard++ < 8000) {
    if (s.phase === "roundEnd") {
      s = continueGame(s);
      continue;
    }
    const i = s.turn;
    const onBoard = s.board.left.length + s.board.right.length;
    if (onBoard === 0) {
      const legal = legalMoves(s, i);
      const expected = (s.round - 1) % 7;
      const ok =
        legal.length === 1 && legal[0].tile.a === expected && legal[0].tile.b === expected;
      if (!ok) {
        console.log(`SIM ${sim} GAGAL: R${s.round} wajib ${expected}-${expected}, legal=`, legal);
        failures++;
      }
      firsts.push(`R${s.round}:${legal[0]?.tile.a ?? "?"}-${legal[0]?.tile.b ?? "?"}`);
    }
    const mv = botChooseMove(s, i);
    s = mv ? playTile(s, i, mv.tile, mv.side) : passTurn(s, i);
  }
  if (sim === 0) console.log(firsts.join(" | "));
}

console.log(failures === 0 ? "OK: semua ronde dibuka balak wajib yang tepat." : `${failures} pelanggaran aturan balak.`);
process.exit(failures === 0 ? 0 : 1);
