// Bot domino: memilih batu & sisi dengan heuristik sederhana namun wajar.
import { boardEnds, isBalak, pip, Tile } from "./engine";
import { GameState, legalMoves } from "./game";

type Move = { tile: Tile; side: "left" | "right" };

/**
 * Strategi bot:
 * 1. Langkah pertama ronde: wajib balak — pilih balak dengan pip terkecil.
 * 2. Pertahankan balak selama bisa (sisa balak menambah poin lawan bila tertahan).
 * 3. Buang batu ber-pip besar lebih awal agar tidak jadi beban saat beradu.
 * 4. Bila kedua sisi bisa, pilih sisi yang menjaga variasi ujung (tidak menutup pilihan sendiri).
 * 5. Sedikit variasi acak agar bot tidak monoton.
 */
export function botChooseMove(state: GameState, idx: number): Move | null {
  const moves = legalMoves(state, idx);
  if (moves.length === 0) return null;
  const hand = state.players[idx].hand;

  const scored = moves.map((m) => {
    let score = 0;
    // buang pip besar lebih dulu
    score += pip(m.tile) * 1.2;
    // pertahankan balak
    if (isBalak(m.tile)) score -= 9;
    // pertahankan balak kosong khusus (balak kosong mati berisiko)
    if (isBalak(m.tile) && m.tile.a === 0) score -= 4;
    // bila tangan hampir habis, prioritas habis batu
    if (hand.length <= 2) score += 6;
    // bila batu bisa dimainkan di kedua sisi (fleksibel), nilai ekstra kecil
    const ends = boardEnds(state.board);
    if (
      ends &&
      (m.tile.a === ends[0] || m.tile.b === ends[0]) &&
      (m.tile.a === ends[1] || m.tile.b === ends[1])
    ) {
      score += 3;
    }
    score += Math.random() * 4;
    return { m, score };
  });

  scored.sort((x, y) => y.score - x.score);
  return scored[0].m;
}
