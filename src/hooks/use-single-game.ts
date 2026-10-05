import { useCallback, useEffect, useRef, useState } from "react";
import {
  applySingleTimeoutPenalty,
  continueSingleGame,
  createSingleGame,
  hasSingleLegalMove,
  playSingleTile,
  passSingleTurn,
  singleBotMove,
  singleLegalMoves,
  type SingleState,
} from "@/lib/domino/single";
import { Tile } from "@/lib/domino/engine";
import { avatarGender } from "@/lib/avatars";
import { useBotThinkingMs } from "@/hooks/use-bot-thinking";
import {
  initAudio,
  playCrowdRoar,
  playPass,
  playRoundEnd,
  playShuffle,
  playTick,
  playTilePlace,
  playTurnChime,
  playVictory,
} from "@/lib/domino/sounds";

export function useSingleGame(playerName: string, playerAvatar?: string | null) {
  const [state, setState] = useState<SingleState>(() => createSingleGame(playerName));
  const [secondsLeft, setSecondsLeft] = useState(30);
  const botTimer = useRef<number | null>(null);
  const audioPrev = useRef<{ turn: number; phase: string; count: number; passStreak: number } | null>(null);

  // Waktu berpikir bot — dapat diatur admin (1–30 detik) di dasbor.
  const botDelayMs = useBotThinkingMs();

  // Intro animasi mengacak batu sebelum ronde dimulai (1,6 detik, suara shuffle).
  const [shuffling, setShuffling] = useState(true);
  const shufflePrev = useRef<number | null>(null);
  useEffect(() => {
    setShuffling(true);
    if (shufflePrev.current !== state.round) {
      shufflePrev.current = state.round;
      playShuffle();
    }
    const t = window.setTimeout(() => setShuffling(false), 1600);
    return () => window.clearTimeout(t);
  }, [state.round]);

  const isPlayerTurn = state.turn === 0 && state.phase === "playing";

  // Aktifkan audio pada interaksi pertama (kebijakan autoplay browser).
  useEffect(() => {
    const h = () => initAudio();
    window.addEventListener("pointerdown", h, { once: true });
    window.addEventListener("keydown", h, { once: true });
    return () => {
      window.removeEventListener("pointerdown", h);
      window.removeEventListener("keydown", h);
    };
  }, []);

  // Efek suara: batu diletakkan, pergantian giliran, ronde berakhir, game selesai.
  useEffect(() => {
    const count = state.board.left.length + state.board.right.length;
    const prev = audioPrev.current;
    audioPrev.current = { turn: state.turn, phase: state.phase, count, passStreak: state.passStreak };
    if (!prev) return;
    if (state.phase === "playing") {
      const placed = count !== prev.count;
      const turnChanged = prev.phase === "playing" && prev.turn !== state.turn;
      // Lewat = giliran berpindah tanpa batu baru, atau passStreak bertambah.
      const streakGain = Math.max(0, state.passStreak - prev.passStreak);
      const passes = Math.max(streakGain, turnChanged && !placed ? 1 : 0);
      if (placed) playTilePlace();
      // Saat lewat: "Lewat" diucapkan satu per satu sesuai jumlah pemain,
      // dengan suara sesuai avatar pemain yang lewat (pria serak / wanita lembut).
      const total = state.players.length;
      for (let i = 0; i < passes; i++) {
        const seat = (prev.turn + i) % total;
        const avatar = state.players[seat]?.avatar ?? (seat === 0 ? playerAvatar : undefined);
        playPass(avatarGender(avatar));
      }
      if (passes === 0 && turnChanged) playTurnChime();
    }
    if (state.phase === "roundEnd" && prev.phase === "playing") {
      const special =
        state.roundResult?.kind === "habis_dua_ujung" ||
        state.roundResult?.kind === "habis_balak_sempurna";
      if (special) {
        // Sorak + teriakan "Orado" mengikuti avatar penyelesai batu terakhir:
        // laki-laki → orang tua serak, perempuan → wanita lembut.
        const fin = state.roundResult?.winnerIdx;
        const avatar = state.players[fin ?? -1]?.avatar ?? (fin === 0 ? playerAvatar : undefined);
        playCrowdRoar(avatarGender(avatar));
      } else playRoundEnd();
    }
    if (state.phase === "gameEnd" && prev.phase !== "gameEnd") playVictory();
  }, [state]);

  // Timer giliran 30 detik (batas waktu).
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

  // ── Sadarkan waktu: detikan tegas di 5 detik terakhir giliran pemain ──
  const prevSeconds = useRef(30);
  useEffect(() => {
    const dropped = secondsLeft < prevSeconds.current;
    prevSeconds.current = secondsLeft;
    if (state.phase !== "playing" || !isPlayerTurn) return;
    if (dropped && secondsLeft >= 1 && secondsLeft <= 5) playTick(secondsLeft);
  }, [secondsLeft, state.phase, isPlayerTurn]);

  // Lewat batas waktu → batu rekomendasi versi bot diturunkan otomatis, giliran
  // lanjut ke pemain berikutnya (tanpa penalti poin, tanpa pass).
  const timeoutFired = useRef<number | null>(null);
  useEffect(() => {
    if (state.phase !== "playing" || secondsLeft > 0) return;
    if (timeoutFired.current === state.turnStartedAt) return;
    if (Date.now() - state.turnStartedAt < 29_000) return;
    timeoutFired.current = state.turnStartedAt;
    setState((s) => applySingleTimeoutPenalty(s));
  }, [secondsLeft, state.phase, state.turnStartedAt]);

  // Bot berpikir beberapa detik (dapat diatur admin) sebelum menjalankan batu.
  // Deps [state] (BUKAN turn/phase/round): setelah bot menurunkan batu, pass
  // berantai bisa membuat giliran KEMBALI ke bot yang sama — turn tidak berubah,
  // phase tetap "playing" — sehingga dengan deps lama efek tidak jalan ulang,
  // timer tidak pernah dibuat lagi, dan bot diam sampai auto-buang detik 30.
  useEffect(() => {
    if (state.phase !== "playing" || !state.players[state.turn]?.isBot) return;
    // Batasi di bawah batas timeout (29–30 detik) agar bot selalu bertindak
    // lebih dulu — bukan kalah cepat dengan auto-buang batu di detik 30.
    const delay = Math.min(botDelayMs, 25_000);
    botTimer.current = window.setTimeout(() => {
      setState((s) => {
        if (s.phase !== "playing" || !s.players[s.turn].isBot) return s;
        const move = singleBotMove(s);
        if (move) return playSingleTile(s, s.turn, move.tile, move.side);
        return passSingleTurn(s, s.turn);
      });
    }, delay);
    return () => {
      if (botTimer.current) window.clearTimeout(botTimer.current);
    };
  }, [state, botDelayMs]);

  const play = useCallback((tile: Tile, side: "left" | "right") => {
    setState((s) => (s.turn === 0 ? playSingleTile(s, 0, tile, side) : s));
  }, []);

  const pass = useCallback(() => {
    setState((s) => (s.turn === 0 && !hasSingleLegalMove(s, 0) ? passSingleTurn(s, 0) : s));
  }, []);

  const nextRound = useCallback(() => {
    setState((s) => continueSingleGame(s));
  }, []);

  const restart = useCallback(() => {
    setState(createSingleGame(playerName));
  }, [playerName]);

  // Lewat otomatis: saat pemain tidak punya batu yang cocok, giliran dilewati
  // otomatis (tombol Lewat sudah dibuang dari baris tangan; pass tetap sah —
  // pass palsu tetap diblokir oleh guard di dalam pass()).
  const canPass = isPlayerTurn && !hasSingleLegalMove(state, 0);
  useEffect(() => {
    if (!canPass || shuffling) return;
    const t = window.setTimeout(() => pass(), 1100);
    return () => window.clearTimeout(t);
  }, [canPass, shuffling, pass]);

  const myMoves = state.turn === 0 && state.phase === "playing" ? singleLegalMoves(state, 0) : [];

  return {
    state,
    isPlayerTurn,
    secondsLeft,
    myMoves,
    play,
    pass,
    nextRound,
    restart,
    shuffling,
    canPass,
  };
}
