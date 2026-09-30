import { useCallback, useEffect, useRef, useState } from "react";
import {
  applyTimeoutPenalty,
  botMove,
  continueGame,
  createGame,
  GameState,
  hasLegalMove,
  legalMoves,
  passTurn,
  playTile,
} from "@/lib/domino/game";
import { Tile } from "@/lib/domino/engine";

export function useDominoGame(playerName: string) {
  const [state, setState] = useState<GameState>(() => createGame(playerName));
  const [secondsLeft, setSecondsLeft] = useState(30);
  const botTimer = useRef<number | null>(null);

  const isPlayerTurn = state.turn === 0 && state.phase === "playing";

  // Timer giliran 30 detik (aturan penalti).
  useEffect(() => {
    if (state.phase !== "playing") return;
    setSecondsLeft(30);
    const start = state.turnStartedAt;
    const interval = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - start) / 1000);
      setSecondsLeft(Math.max(0, 30 - elapsed));
    }, 250);
    return () => window.clearInterval(interval);
  }, [state.turn, state.turnStartedAt, state.phase]);

  // Penalti bila waktu habis.
  useEffect(() => {
    if (state.phase !== "playing" || secondsLeft > 0) return;
    setState((s) => applyTimeoutPenalty(s));
  }, [secondsLeft, state.phase]);

  // Bot bermain satu per satu dengan jeda agar terasa hidup.
  useEffect(() => {
    if (state.phase !== "playing" || !state.players[state.turn]?.isBot) return;
    const delay = 650 + Math.random() * 500;
    botTimer.current = window.setTimeout(() => {
      setState((s) => {
        if (s.phase !== "playing" || !s.players[s.turn].isBot) return s;
        const move = botMove(s);
        if (move) return playTile(s, s.turn, move.tile, move.side);
        return passTurn(s, s.turn);
      });
    }, delay);
    return () => {
      if (botTimer.current) window.clearTimeout(botTimer.current);
    };
  }, [state.turn, state.phase, state.round]);

  const play = useCallback(
    (tile: Tile, side: "left" | "right") => {
      setState((s) => (s.turn === 0 ? playTile(s, 0, tile, side) : s));
    },
    [],
  );

  const pass = useCallback(() => {
    setState((s) => (s.turn === 0 && !hasLegalMove(s, 0) ? passTurn(s, 0) : s));
  }, []);

  const nextRound = useCallback(() => {
    setState((s) => continueGame(s));
  }, []);

  const restart = useCallback(() => {
    setState(createGame(playerName));
  }, [playerName]);

  const myMoves = state.turn === 0 && state.phase === "playing" ? legalMoves(state, 0) : [];

  return {
    state,
    isPlayerTurn,
    secondsLeft,
    myMoves,
    play,
    pass,
    nextRound,
    restart,
    canPass: isPlayerTurn && !hasLegalMove(state, 0),
  };
}
