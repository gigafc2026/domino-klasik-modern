// Bot domino mode TIM (2v2): memakai strategi profesional bersama di strategy.ts.
import { chooseBestMove, type BotContext, type Move } from "./strategy";
import { GameState, legalMoves } from "./game";

/**
 * Strategi bot mode tim: seluruh heuristik (analisis kartu, pelacakan,
 * kontrol meja, umpan, kuncian, dan kerja sama tim 2v2) ada di strategy.ts.
 */
export function botChooseMove(state: GameState, idx: number): Move | null {
  const moves = legalMoves(state, idx);
  if (moves.length === 0) return null;
  const ctx: BotContext = {
    hand: state.players[idx].hand,
    board: state.board,
    round: state.round,
    seat: idx,
    mode: "team",
    passStreak: state.passStreak,
    lastCloser: state.lastCloser,
    names: state.players.map((p) => p.name),
    log: state.log,
    teammate: (idx + 2) % 4, // kursi seberang = rekan satu tim
    passLack: state.passLack,
  };
  return chooseBestMove(ctx, moves);
}
