import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useSingleGame } from "@/hooks/use-single-game";
import { DominoTile } from "@/lib/domino/DominoTile";
import { BoardView } from "@/lib/domino/BoardView";
import { useDominoTheme } from "@/lib/domino/theme-context";
import { feltStyle, troughStyle, woodStyle } from "@/lib/domino/themes";
import { DominoPageFrame } from "@/lib/domino/DominoPageFrame";
import { TARGET_SCORE, balakForRound, handPips, pip, type Tile } from "@/lib/domino/engine";
import type { SingleState } from "@/lib/domino/single";
import { useAuth } from "@/hooks/use-auth";
import { useRoundEndSequence } from "@/hooks/use-round-end-sequence";
import { RoundCountdown } from "@/components/RoundCountdown";
import { FullscreenButton } from "@/components/FullscreenButton";
import { LandscapeHint } from "@/components/LandscapeHint";
import { ArrowLeft, Crown, LogOut, Trophy } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { cn, safeAreaInsets } from "@/lib/utils";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";

type SeatPosition = "top" | "left" | "right";

export function SingleSeat({
  name,
  isBot,
  avatar,
  tileCount,
  active,
  position,
  score,
  isLeader,
  hand,
  reveal,
  secondsLeft,
}: {
  name: string;
  isBot: boolean;
  /** Foto wajah pemain (opsional) */
  avatar?: string;
  tileCount: number;
  active: boolean;
  position: SeatPosition;
  score: number;
  isLeader: boolean;
  hand?: Tile[];
  reveal?: boolean;
  secondsLeft?: number;
}) {
  const vertical = position !== "top";
  return (
    <div
      className={cn(
        "relative flex max-w-full rounded-2xl border backdrop-blur-sm transition-all duration-200",
        vertical
          ? "flex-row items-center gap-2.5 px-2.5 py-2.5 landscape-tight:gap-2 landscape-tight:py-2"
          : "flex-col items-center gap-2 px-4 py-2.5 landscape-tight:flex-row landscape-tight:items-center landscape-tight:justify-center landscape-tight:gap-2.5 landscape-tight:px-3 landscape-tight:py-1.5",
        active
          ? "border-gold/70 bg-gold/15 shadow-[0_0_26px_rgba(214,175,55,0.45)]"
          : "border-emerald-400/25 bg-emerald-950/30 shadow-[0_0_14px_rgba(16,185,129,0.12)]",
      )}
    >
      {active && (
        <span className="absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-gold px-2 py-0.5 text-[9px] font-bold text-black shadow-[0_0_12px_rgba(214,175,55,0.65)]">
          GILIRAN{typeof secondsLeft === "number" ? ` · ${secondsLeft}s` : ""}
        </span>
      )}
      <div className={cn("flex min-w-0 items-center gap-2.5", vertical && "flex-col text-center")}>
        <Avatar className="size-8 shrink-0 ring-1 ring-white/15 landscape-tight:size-6">
          <AvatarImage src={avatar} alt={name} className="object-cover" />
          <AvatarFallback
            className={cn(
              "text-[10px] font-bold",
              isBot
                ? "bg-muted text-muted-foreground"
                : "bg-emerald-500/25 text-emerald-200",
            )}
          >
            {isBot ? "B" : name.trim().slice(0, 1).toUpperCase() || "A"}
          </AvatarFallback>
        </Avatar>
        <div className={vertical ? "space-y-0.5" : "text-left"}>
          <div className="flex max-w-[7rem] items-center gap-1 truncate text-xs font-semibold text-white/90">
            {name}
            {isLeader && <Crown className="size-3 text-gold" />}
          </div>
          <div className="text-[10px] text-white/50">{tileCount} batu</div>
        </div>
      </div>
      <span
        className={cn(
          "whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold",
          isLeader
            ? "bg-gold text-black shadow-[0_0_10px_rgba(214,175,55,0.5)]"
            : "border border-white/10 bg-black/40 text-white/80",
        )}
      >
        {score}
      </span>
      <div className={cn(vertical ? "flex flex-col gap-0.5" : "flex flex-row flex-wrap justify-center gap-1")}>
        {reveal && hand
          ? hand.map((t, i) => (
              <DominoTile
                key={i}
                tile={t}
                orientation={vertical ? "vertical" : "horizontal"}
                className={
                  vertical
                    ? "h-8 w-6 landscape-tight:h-7 landscape-tight:w-5"
                    : "h-7 w-12 landscape-tight:h-6 landscape-tight:w-10"
                }
              />
            ))
          : Array.from({ length: tileCount }).map((_, i) => (
              <DominoTile
                key={i}
                tile={{ a: 0, b: 0 }}
                faceDown
                orientation={vertical ? "vertical" : "horizontal"}
                className={
                  vertical
                    ? "h-8 w-6 landscape-tight:h-7 landscape-tight:w-5"
                    : "h-7 w-12 landscape-tight:h-6 landscape-tight:w-10"
                }
              />
            ))}
      </div>
    </div>
  );
}

/** Klasemen FFA — diurutkan dari skor tertinggi. */
export function Standings({ state }: { state: SingleState }) {
  const order = [0, 1, 2, 3].sort((a, b) => state.scores[b] - state.scores[a]);
  const leader = order[0];
  return (
    // Di HP dialog menyempit — 2×2 lebih lega dibaca, 4 kolom saat layar lebar.
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {order.map((i, rank) => (
        <div
          key={i}
          className={cn(
            "rounded-xl border p-2 text-center",
            rank === 0 && state.scores[i] > 0
              ? "border-gold/50 bg-gold/10"
              : "border-border/60 bg-card",
          )}
        >
          <div
            className={cn(
              "text-3xl font-black leading-none tabular-nums sm:text-4xl",
              rank === 0 && state.scores[i] > 0 ? "text-gold" : "text-foreground",
            )}
          >
            {state.scores[i]}
          </div>
          <div className="truncate text-[10px] text-muted-foreground">
            {i === leader ? "👑 " : ""}
            {state.players[i].name}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Daftar SKOR seluruh pemain (mode single/FFA) beserta batu yang belum diturunkan.
 * Tiap baris: nama, skor pemain, poin perolehan ronde ini (`roundResult.points`),
 * lalu batu yang masih dipegang; pemain yang batunya sudah HABIS ditandai tulisan
 * "HABIS" tepat di sisi skornya (tanpa daftar batu).
 */
export function RemainingSingle({ state }: { state: SingleState }) {
  const gained = state.roundResult?.points ?? null;
  return (
    <div className="grid grid-cols-2 gap-2">
      {state.players.map((p) => {
        const total = handPips(p.hand);
        const gain = gained?.[p.idx] ?? 0;
        const score = state.scores[p.idx] ?? 0;
        const empty = p.hand.length === 0;
        return (
          <div key={p.idx} className="rounded-lg border border-border/60 bg-card/60 p-2">
            {/* Baris skor pemain: HABIS muncul persis di sisi skornya. */}
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-[11px] font-semibold text-foreground/90">
                {p.name}
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {empty && (
                  <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-400">
                    HABIS
                  </span>
                )}
                <span className="text-sm font-black tabular-nums text-gold">
                  {score}
                  <span className="ml-0.5 text-[9px] font-semibold text-muted-foreground">
                    poin
                  </span>
                </span>
                {gain > 0 && (
                  <span className="rounded-full bg-gold px-1.5 py-0.5 text-[9px] font-bold text-black">
                    +{gain}
                  </span>
                )}
              </span>
            </div>
            {/* Batu yang belum diturunkan (tidak ada bila sudah HABIS). */}
            {!empty && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-2">
                {p.hand.map((t, i) => (
                  <div key={i} className="relative">
                    <DominoTile tile={t} orientation="horizontal" className="h-5 w-9" />
                    <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-black/80 px-1 text-[8px] font-bold leading-tight text-gold ring-1 ring-gold/40">
                      {pip(t)}
                    </span>
                  </div>
                ))}
                <span className="ml-1 shrink-0 text-[10px] font-semibold text-muted-foreground">
                  {p.hand.length} batu · <b className="text-gold">{total} titik</b>
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function balakLabel(n: number) {
  return n === 0 ? "Balak Kosong" : `Balak ${n}`;
}

export default function Single() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const playerName = user?.name ?? "Anda";
  const theme = useDominoTheme();
  // Mode layar penuh (tema immersive, mis. "Kasino Hijau Emas"): dimensi & layout
  // halaman /single disamakan dengan /meja — meja memakai seluruh layar,
  // padding dirapatkan, dan batu tangan/meja lebih besar.
  const wide = theme.immersive === true;
  const game = useSingleGame(playerName, user?.image);
  const { state, isPlayerTurn, secondsLeft, myMoves, play, nextRound, restart, shuffling } = game;
  const me = state.players[0];
  const roundEnded = state.phase === "roundEnd" || state.phase === "gameEnd";
  // Permainan selesai (ada yang menembus 101) → hasil akhir tanpa hitung mundur.
  const gameFinished = state.phase === "gameEnd";
  // Urutan: batu terakhir → hasil skor muncul → hitung mundur 10 detik tampil →
  // ronde berikutnya mulai otomatis (hanya bila belum ada yang mencapai 101).
  const { show: showScore, remaining: nextIn } = useRoundEndSequence({
    ended: roundEnded,
    final: gameFinished,
  });

  // Ronde berikutnya dimulai TEPAT setelah hitung mundur habis (sekali saja).
  const advancedRef = useRef(false);
  useEffect(() => {
    if (nextIn === null) {
      advancedRef.current = false;
      return;
    }
    if (nextIn === 0 && !advancedRef.current) {
      advancedRef.current = true;
      void nextRound();
    }
  }, [nextIn, nextRound]);

  const leaderScore = Math.max(...state.scores);
  const myRank = [0, 1, 2, 3].filter((i) => state.scores[i] > state.scores[0]).length + 1;

  const myTurnPlayable = new Set(myMoves.map((m) => `${m.tile.a}-${m.tile.b}`));
  const revealHands = state.phase !== "playing";

  // ── Drag & drop batu ke ujung pilihan ────────────────────────────────
  const [drag, setDrag] = useState<{ tile: Tile } | null>(null);
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);
  const [hoverSide, setHoverSide] = useState<"left" | "right" | null>(null);
  const dragSides = drag
    ? myMoves.filter((m) => m.tile.a === drag.tile.a && m.tile.b === drag.tile.b).map((m) => m.side)
    : [];
  // Batu contoh untuk bentuk slot drop (batu yang ditarik bila cocok, else langkah pertama).
  const leftPreview = drag && dragSides.includes("left")
    ? drag.tile
    : myMoves.find((m) => m.side === "left")?.tile ?? null;
  const rightPreview = drag && dragSides.includes("right")
    ? drag.tile
    : myMoves.find((m) => m.side === "right")?.tile ?? null;
  const openLeft = state.board.left[0]?.a ?? state.board.right[0]?.a;
  const openRight =
    state.board.right[state.board.right.length - 1]?.b ?? state.board.left[state.board.left.length - 1]?.b;

  useEffect(() => {
    if (!drag) return;
    const onMove = (e: PointerEvent) => {
      setGhostPos({ x: e.clientX, y: e.clientY });
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const zone = el?.closest?.("[data-drop-side]");
      setHoverSide(zone ? (zone.getAttribute("data-drop-side") as "left" | "right") : null);
    };
    const onUp = (e: PointerEvent) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const zone = el?.closest?.("[data-drop-side]");
      const side = zone ? (zone.getAttribute("data-drop-side") as "left" | "right") : null;
      if (side && myMoves.some((m) => m.tile.a === drag.tile.a && m.tile.b === drag.tile.b && m.side === side)) {
        play(drag.tile, side);
      }
      setDrag(null);
      setGhostPos(null);
      setHoverSide(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [drag, myMoves, play]);

  const startDrag = (t: Tile) => (e: ReactPointerEvent) => {
    if (!isPlayerTurn || !myTurnPlayable.has(`${t.a}-${t.b}`)) return;
    e.preventDefault();
    setDrag({ tile: t });
    setGhostPos({ x: e.clientX, y: e.clientY });
  };

  return (
    <DominoPageFrame>
      {/* Header meja */}
      <header className={cn(
        "flex flex-wrap items-center justify-between gap-y-2 border-b border-border/60",
        wide ? "px-3 py-1.5 landscape-tight:py-1" : "px-4 py-3 landscape-tight:py-1",
      )}>
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="size-10 shrink-0"
            onClick={() => navigate("/")}
          >
            <ArrowLeft className="size-5" />
          </Button>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">Mode Single · 4 Pemain Bebas</div>
            <div className="text-xs text-muted-foreground">
              Ronde {state.round} · {balakLabel(balakForRound(Math.max(0, state.round - 1)))} · Target {TARGET_SCORE} poin
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <Badge variant="outline" className="gap-1.5 border-gold/40 text-gold">
            <Trophy className="size-3.5" />
            Skor Anda {state.scores[0]} · #{myRank}
          </Badge>
          <Button variant="outline" className="h-10 px-3 sm:h-9 sm:px-4" onClick={restart}>
            Main ulang
          </Button>
          <FullscreenButton className="size-10" />
          <Button
            variant="ghost"
            size="icon"
            className="size-10"
            title="Keluar dari akun"
            onClick={async () => {
              await signOut();
              navigate("/");
            }}
          >
            <LogOut className="size-5" />
          </Button>
        </div>
      </header>

      {/* Meja persegi: 4 sisi, 4 pemain FFA */}
      <main
        className={cn(
          "flex flex-1 items-center justify-center",
          wide
            ? "px-0.5 py-1 landscape-tight:px-2 landscape-tight:py-0.5 md:px-3 md:py-2"
            : "px-2 py-4 landscape-tight:px-3 landscape-tight:py-0.5 md:px-4 md:py-6",
        )}
      >
        <div
          className={cn(
            "grid w-full grid-flow-row-dense grid-cols-2 gap-2 landscape:grid-flow-row landscape:grid-cols-[minmax(7rem,auto)_1fr_minmax(7rem,auto)] landscape:grid-rows-[auto_1fr_auto] landscape:gap-3 landscape-tight:gap-1.5 md:grid-flow-row md:grid-cols-[minmax(7rem,auto)_1fr_minmax(7rem,auto)] md:grid-rows-[auto_1fr_auto] md:gap-3",
            wide ? "max-w-none" : "max-w-6xl",
          )}
          /* Sisakan ruang poni (atas) & bilah gestur HP (bawah); 0 di desktop. */
          style={safeAreaInsets}
        >
          {/* Baris atas */}
          <span className="hidden size-2 rotate-45 self-center justify-self-center rounded-[2px] bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.65)] landscape:block md:block" />
          <div className="col-span-2 flex justify-center landscape:-mb-9 landscape:col-span-1 landscape:z-10 md:col-span-1">
            <SingleSeat
              {...seatProps(state, 2)}
              position="top"
              score={state.scores[2]}
              isLeader={state.scores[2] === leaderScore && leaderScore > 0}
              reveal={revealHands}
              secondsLeft={state.turn === 2 && state.phase === "playing" ? secondsLeft : undefined}
            />
          </div>
          <span className="hidden size-2 rotate-45 self-center justify-self-center rounded-[2px] bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.65)] landscape:block md:block" />

          {/* Baris tengah: kiri — papan — kanan */}
          <div className="flex items-center justify-start landscape:-mr-6 landscape:z-10">
            <SingleSeat
              {...seatProps(state, 3)}
              position="left"
              score={state.scores[3]}
              isLeader={state.scores[3] === leaderScore && leaderScore > 0}
              reveal={revealHands}
              secondsLeft={state.turn === 3 && state.phase === "playing" ? secondsLeft : undefined}
            />
          </div>

          <div className="col-span-2 flex flex-col items-center justify-center gap-2 landscape-tight:gap-1.5 landscape:col-span-1 md:col-span-1">
            {/* Meja: bingkai kayu jati + baut kuningan + beludru hijau */}
            <div
              className={cn(
                "relative w-full rounded-[2.2rem]",
                wide ? "p-2.5 landscape-tight:p-1.5" : "p-3 landscape-tight:p-2",
              )}
              style={woodStyle(theme)}
            >
              {["left-2 top-2", "right-2 top-2", "left-2 bottom-2", "right-2 bottom-2"].map((pos) => (
                <span
                  key={pos}
                  className={`absolute ${pos} z-10 size-2.5 rounded-full`}
                  style={{
                    background: theme.bolt,
                    boxShadow: "0 1px 2px rgba(0,0,0,0.7), inset 0 -1px 1px rgba(0,0,0,0.4)",
                  }}
                />
              ))}
              {/* Aksen sisi meja: kiri & kanan BIRU, atas & bawah MERAH */}
              <div className="pointer-events-none absolute inset-y-4 left-0 w-1.5 rounded-full bg-sky-400/70 shadow-[0_0_14px_rgba(56,189,248,0.6)]" />
              <div className="pointer-events-none absolute inset-y-4 right-0 w-1.5 rounded-full bg-sky-400/70 shadow-[0_0_14px_rgba(56,189,248,0.6)]" />
              <div className="pointer-events-none absolute inset-x-4 top-0 h-1.5 rounded-full bg-rose-400/70 shadow-[0_0_14px_rgba(244,63,94,0.6)]" />
              <div className="pointer-events-none absolute inset-x-4 bottom-0 h-1.5 rounded-full bg-rose-400/70 shadow-[0_0_14px_rgba(244,63,94,0.6)]" />
              <div
                className="relative overflow-hidden rounded-[1.7rem] border border-black/50"
                style={feltStyle(theme)}
              >
                <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-white/[0.06] to-transparent" />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="select-none text-4xl font-black uppercase tracking-[0.35em] text-white/[0.045]">
                    {theme.watermark ?? "Single"}
                  </span>
                </div>
                <div
                  className={cn(
                    "relative",
                    wide ? "px-1.5 py-3 landscape-tight:py-1" : "px-2 py-4 landscape-tight:py-1",
                  )}
                >
                  <BoardView
                    board={state.board}
                    highlightEnds={isPlayerTurn}
                    highlightLast={roundEnded}
                    dropZone={
                      isPlayerTurn
                        ? {
                            openLeft,
                            openRight,
                            legalLeft: myMoves.some((m) => m.side === "left"),
                            legalRight: myMoves.some((m) => m.side === "right"),
                            hoverSide: drag ? hoverSide : null,
                            leftTile: leftPreview,
                            rightTile: rightPreview,
                          }
                        : undefined
                    }
                  />
                </div>
              </div>
            </div>

            {/* Baris timer dihapus — info giliran & hitung mundur ada di badge kursi, tombol pass di baris tangan */}
          </div>

          <div className="flex items-center justify-end landscape:-ml-6 landscape:z-10">
            <SingleSeat
              {...seatProps(state, 1)}
              position="right"
              score={state.scores[1]}
              isLeader={state.scores[1] === leaderScore && leaderScore > 0}
              reveal={revealHands}
              secondsLeft={state.turn === 1 && state.phase === "playing" ? secondsLeft : undefined}
            />
          </div>

          {/* Baris bawah: tangan pemain */}
          <span className="hidden size-2 rotate-45 self-center justify-self-center rounded-[2px] bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.65)] landscape:block md:block" />
          <section className="col-span-2 landscape:-mt-3 landscape:col-span-1 landscape:z-10 md:col-span-1">
            <div className="flex items-center gap-2">
              <Avatar className="size-8 shrink-0 ring-1 ring-white/15 landscape-tight:size-7">
                <AvatarImage src={user?.image ?? undefined} alt="Anda" className="object-cover" />
                <AvatarFallback className="bg-primary/20 text-[10px] font-bold text-primary">
                  {(user?.name ?? "A").trim().slice(0, 1).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div
                className={cn(
                  "relative flex flex-1 flex-wrap items-center justify-center gap-2 rounded-2xl",
                  wide ? "p-3 landscape-tight:p-2" : "p-4 landscape-tight:p-2",
                )}
                style={troughStyle(theme)}
              >
              <div className="pointer-events-none absolute inset-x-6 top-0 h-0.5 rounded-full bg-rose-400/50 shadow-[0_0_10px_rgba(244,63,94,0.5)]" />
              {me.hand.map((t, i) => {
                const playable = myTurnPlayable.has(`${t.a}-${t.b}`);
                const sides = myMoves.filter((m) => m.tile.a === t.a && m.tile.b === t.b);
                const bothSides = sides.length > 1;
                return (
                  <DominoTile
                    key={`${t.a}-${t.b}-${i}`}
                    tile={t}
                    orientation="vertical"
                    playable={playable}
                    disabled={!isPlayerTurn}
                    onPointerDown={startDrag(t)}
                    className={cn(
                      wide
                        ? "touch-none h-[6.25rem] w-[3rem] landscape-tight:h-[4.5rem] landscape-tight:w-9"
                        : "touch-none h-[5.5rem] w-[2.75rem] landscape-tight:h-[4.5rem] landscape-tight:w-9",
                      drag && drag.tile.a === t.a && drag.tile.b === t.b && "opacity-30",
                      bothSides && playable && isPlayerTurn && "ring-1 ring-gold/50",
                    )}
                    onClick={
                      isPlayerTurn && playable && !bothSides ? () => play(t, sides[0].side) : undefined
                    }
                  />
                );
              })}
            </div>
            </div>
          </section>
          <span className="hidden size-2 rotate-45 self-center justify-self-center rounded-[2px] bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.65)] landscape:block md:block" />
        </div>
      </main>

      {/* Intro animasi mengacak batu */}
      {shuffling && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="relative h-40 w-64">
            {Array.from({ length: 10 }).map((_, i) => {
              const rot = (i % 5) * 14 - 28;
              const dx = (i % 5) * 10 - 20;
              const dy = Math.floor(i / 5) * 12 - 6;
              return (
                <div
                  key={i}
                  className="animate-shuffle-toss absolute left-1/2 top-1/2"
                  style={
                    {
                      animationDelay: `${i * 90}ms`,
                      "--sx": `${dx}px`,
                      "--sy": `${dy}px`,
                      "--sr": `${rot}deg`,
                    } as CSSProperties
                  }
                >
                  <DominoTile tile={{ a: 0, b: 0 }} faceDown />
                </div>
              );
            })}
            <div className="absolute inset-x-0 -bottom-9 text-center text-sm font-semibold tracking-wide text-gold">
              Mengacak batu… Ronde {state.round}
            </div>
          </div>
        </div>
      )}

      {/* Batu bayangan mengikuti kursor */}
      {drag && ghostPos && (
        <div
          className="pointer-events-none fixed z-[70] -translate-x-1/2 -translate-y-1/2 rotate-3 scale-110 opacity-90 drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]"
          style={{ left: ghostPos.x, top: ghostPos.y }}
        >
          <DominoTile tile={drag.tile} />
        </div>
      )}

      {/* Dialog akhir ronde / akhir game */}
      <Dialog open={showScore}>
        <DialogContent className="max-h-[86dvh] overflow-y-auto sm:max-w-lg">
          {state.phase === "gameEnd" && state.gameEnd ? (
            <>
              <DialogHeader>
                <DialogTitle className="text-gold">
                  🏆 {state.gameEnd.winnerIdx === 0 ? "Anda Menang!" : `${state.players[state.gameEnd.winnerIdx].name} Menang`}
                </DialogTitle>
                <DialogDescription>{state.gameEnd.detail}</DialogDescription>
              </DialogHeader>
              <Standings state={state} />
              {state.roundResult && (
                <p className="text-center text-xs text-muted-foreground">{state.roundResult.detail}</p>
              )}
              <RemainingSingle state={state} />
              <DialogFooter className="flex-row justify-center gap-2">
                <Button onClick={restart}>Main lagi</Button>
                <Button variant="outline" asChild>
                  <Link to="/">Kembali ke beranda</Link>
                </Button>
              </DialogFooter>
            </>
          ) : state.roundResult ? (
            <>
              <DialogHeader>
                <DialogTitle>Ronde {state.round} Berakhir</DialogTitle>
                <DialogDescription>{state.roundResult.detail}</DialogDescription>
              </DialogHeader>
              <Standings state={state} />
              <RemainingSingle state={state} />
              {nextIn !== null && <RoundCountdown seconds={nextIn} />}
              <DialogFooter className="flex-row justify-center gap-2">
                <Button variant="outline" asChild>
                  <Link to="/">Kembali ke beranda</Link>
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <LandscapeHint />
    </DominoPageFrame>
  );
}

function seatProps(state: SingleState, idx: 1 | 2 | 3) {
  const p = state.players[idx];
  return {
    name: p.name,
    isBot: p.isBot,
    avatar: p.avatar,
    tileCount: p.hand.length,
    active: state.turn === idx && state.phase === "playing",
    hand: p.hand,
  };
}
