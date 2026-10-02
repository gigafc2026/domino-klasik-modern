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
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSingleGame } from "@/hooks/use-single-game";
import { DominoTile } from "@/lib/domino/DominoTile";
import { BoardView } from "@/lib/domino/BoardView";
import { useDominoTheme } from "@/lib/domino/theme-context";
import { feltStyle, troughStyle, woodStyle } from "@/lib/domino/themes";
import { TARGET_SCORE, balakForRound, handPips, pip, type Tile } from "@/lib/domino/engine";
import type { SingleState, SingleTimeoutRec } from "@/lib/domino/single";
import { useAuth } from "@/hooks/use-auth";
import { ArrowLeft, Bot, Crown, LogOut, Timer, Trophy, X } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { cn } from "@/lib/utils";
import { useEffect, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";

type SeatPosition = "top" | "left" | "right";

export function SingleSeat({
  name,
  isBot,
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
        vertical ? "flex-row items-center gap-2.5 px-2.5 py-2.5" : "flex-col items-center gap-2 px-4 py-2.5",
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
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ring-1",
            isBot
              ? "bg-muted text-muted-foreground ring-border"
              : "bg-emerald-500/25 text-emerald-200 ring-emerald-300/40",
          )}
        >
          {isBot ? "B" : "A"}
        </span>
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
      <div className={cn("flex", vertical ? "flex-col gap-0.5" : "flex-row gap-1")}>
        {reveal && hand
          ? hand.map((t, i) => (
              <DominoTile
                key={i}
                tile={t}
                orientation={vertical ? "vertical" : "horizontal"}
                className={vertical ? "h-7 w-5" : "h-5 w-8"}
              />
            ))
          : Array.from({ length: tileCount }).map((_, i) => (
              <DominoTile
                key={i}
                tile={{ a: 0, b: 0 }}
                faceDown
                orientation={vertical ? "vertical" : "horizontal"}
                className={vertical ? "h-7 w-5" : "h-5 w-8"}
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
    <div className="grid grid-cols-4 gap-2">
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
              "text-4xl font-black leading-none tabular-nums",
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

/** Semua batu tersisa tiap pemain + besaran titik tiap batu (ditampilkan saat ronde berakhir). */
export function RemainingSingle({ state }: { state: SingleState }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {state.players.map((p) => {
        const total = handPips(p.hand);
        return (
          <div key={p.idx} className="rounded-lg border border-border/60 bg-card/60 p-2">
            <div className="mb-1.5 flex items-center justify-between gap-1 text-[10px] font-semibold text-muted-foreground">
              <span className="truncate">{p.name}</span>
              {p.hand.length === 0 ? (
                <span className="shrink-0 text-emerald-400">habis!</span>
              ) : (
                <span className="shrink-0">
                  {p.hand.length} batu · <b className="text-gold">{total} titik</b>
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-x-1 gap-y-2">
              {p.hand.length === 0 ? (
                <span className="text-[10px] font-medium text-emerald-400">✓ tidak ada batu</span>
              ) : (
                p.hand.map((t, i) => (
                  <div key={i} className="relative">
                    <DominoTile tile={t} orientation="horizontal" className="h-5 w-9" />
                    <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-black/80 px-1 text-[8px] font-bold leading-tight text-gold ring-1 ring-gold/40">
                      {pip(t)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Kartu rekomendasi mode bot — dikeluarkan saat pemain melewati batas waktu
 * 30 detik di mode single. Tanpa penalti poin, giliran tetap dilanjutkan.
 * Dipakai bersama oleh meja single lokal (halaman ini) dan online (MejaOnline).
 */
export function BotRecommendationCard({
  rec,
  names,
}: {
  rec: SingleTimeoutRec | null;
  names: string[];
}) {
  const [hidden, setHidden] = useState<SingleTimeoutRec | null>(null);
  useEffect(() => {
    if (!rec) return;
    const t = window.setTimeout(() => setHidden(rec), 12_000);
    return () => window.clearTimeout(t);
  }, [rec]);
  if (!rec || rec === hidden) return null;

  const who = names[rec.playerIdx] ?? "Pemain";
  const next = names[(rec.playerIdx + 1) % 4] ?? "pemain berikutnya";
  const side = rec.move?.side === "left" ? "kiri" : "kanan";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[45] flex justify-center px-3 sm:justify-end">
      <div className="pointer-events-auto w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-300 rounded-2xl border border-gold/50 bg-card/95 p-3 shadow-[0_18px_44px_rgba(0,0,0,0.55)] backdrop-blur">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold ring-1 ring-gold/40">
            <Bot className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold tracking-wide text-gold">
                  Rekomendasi Mode Bot
                </p>
                <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                  <b className="text-foreground">{who}</b> melewati batas waktu 30 detik — tanpa
                  penalti poin. Giliran dilanjutkan ke <b className="text-foreground">{next}</b>.
                </p>
              </div>
              <button
                aria-label="Tutup rekomendasi"
                onClick={() => setHidden(rec)}
                className="shrink-0 rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
            <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-emerald-400/25 bg-emerald-950/40 px-2.5 py-2">
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                Saran bot
              </span>
              {rec.move ? (
                <>
                  <DominoTile tile={rec.move.tile} orientation="horizontal" className="h-6 w-11" />
                  <span className="text-xs text-white/85">
                    turunkan ke ujung <b className="text-gold">{side}</b>
                  </span>
                </>
              ) : (
                <span className="text-xs text-white/85">
                  tidak ada batu cocok — sebaiknya <b className="text-gold">Lewat (Pass)</b>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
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
  const game = useSingleGame(playerName);
  const { state, isPlayerTurn, secondsLeft, myMoves, play, pass, nextRound, restart, shuffling } = game;
  const me = state.players[0];

  const leaderScore = Math.max(...state.scores);
  const myRank = [0, 1, 2, 3].filter((i) => state.scores[i] > state.scores[0]).length + 1;

  const myTurnPlayable = new Set(myMoves.map((m) => `${m.tile.a}-${m.tile.b}`));
  const revealHands = state.phase !== "playing";

  // ── Drag & drop batu ke ujung pilihan ────────────────────────────────
  const [drag, setDrag] = useState<{ tile: Tile } | null>(null);
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);
  const [hoverSide, setHoverSide] = useState<"left" | "right" | null>(null);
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
    <div className="relative flex min-h-screen flex-col bg-background">
      {/* Header meja */}
      <header className="flex flex-wrap items-center justify-between gap-y-2 border-b border-border/60 px-4 py-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/lobby")}>
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <div className="text-sm font-semibold">Mode Single · 4 Pemain Bebas</div>
            <div className="text-xs text-muted-foreground">
              Ronde {state.round} · {balakLabel(balakForRound(Math.max(0, state.round - 1)))} · Target {TARGET_SCORE} poin
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5 border-gold/40 text-gold">
            <Trophy className="size-3.5" />
            Skor Anda {state.scores[0]} · #{myRank}
          </Badge>
          <Button variant="outline" size="sm" onClick={restart}>
            Main ulang
          </Button>
          <Button
            variant="ghost"
            size="icon"
            title="Keluar dari akun"
            onClick={async () => {
              await signOut();
              navigate("/");
            }}
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </header>

      {/* Klasemen FFA */}
      <div className="border-b border-border/60 bg-card/40 px-4 py-1.5">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-gold">Klasemen</span>
          <div className="flex flex-1 gap-1.5 overflow-x-auto">
            {[0, 1, 2, 3]
              .sort((a, b) => state.scores[b] - state.scores[a])
              .map((i, rank) => (
                <span
                  key={i}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px]",
                    rank === 0
                      ? "border-gold/50 bg-gold/10 text-gold"
                      : "border-border/60 bg-card text-muted-foreground",
                  )}
                >
                  <span className="font-bold">{state.scores[i]}</span>
                  <span className="max-w-24 truncate">{state.players[i].name}</span>
                </span>
              ))}
          </div>
        </div>
      </div>

      {/* Meja persegi: 4 sisi, 4 pemain FFA */}
      <main className="flex flex-1 items-center justify-center px-2 py-3 md:px-4 md:py-3">
        <div className="grid w-full max-w-6xl grid-flow-row-dense grid-cols-2 gap-2 md:grid-flow-row md:grid-cols-[minmax(7rem,auto)_1fr_minmax(7rem,auto)] md:grid-rows-[auto_1fr_auto] md:gap-2">
          {/* Baris atas */}
          <span className="hidden size-2 rotate-45 self-center justify-self-center rounded-[2px] bg-gold/60 shadow-[0_0_10px_rgba(214,175,55,0.6)] md:block" />
          <div className="col-span-2 flex justify-center md:col-span-1">
            <SingleSeat
              {...seatProps(state, 2)}
              position="top"
              score={state.scores[2]}
              isLeader={state.scores[2] === leaderScore && leaderScore > 0}
              reveal={revealHands}
              secondsLeft={state.turn === 2 && state.phase === "playing" ? secondsLeft : undefined}
            />
          </div>
          <span className="hidden size-2 rotate-45 self-center justify-self-center rounded-[2px] bg-gold/60 shadow-[0_0_10px_rgba(214,175,55,0.6)] md:block" />

          {/* Baris tengah: kiri — papan — kanan */}
          <div className="flex items-center justify-start">
            <SingleSeat
              {...seatProps(state, 3)}
              position="left"
              score={state.scores[3]}
              isLeader={state.scores[3] === leaderScore && leaderScore > 0}
              reveal={revealHands}
              secondsLeft={state.turn === 3 && state.phase === "playing" ? secondsLeft : undefined}
            />
          </div>

          <div className="col-span-2 flex flex-col items-center justify-center gap-2 md:col-span-1">
            {/* Meja: bingkai kayu jati + baut kuningan + beludru hijau */}
            <div className="relative w-full rounded-[2.2rem] p-3" style={woodStyle(theme)}>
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
              {/* Semua sisi netral (FFA — tanpa tim) */}
              <div className="pointer-events-none absolute inset-y-4 left-0 w-1.5 rounded-full bg-gold/50 shadow-[0_0_14px_rgba(214,175,55,0.5)]" />
              <div className="pointer-events-none absolute inset-y-4 right-0 w-1.5 rounded-full bg-gold/50 shadow-[0_0_14px_rgba(214,175,55,0.5)]" />
              <div className="pointer-events-none absolute inset-x-4 top-0 h-1.5 rounded-full bg-gold/50 shadow-[0_0_14px_rgba(214,175,55,0.5)]" />
              <div className="pointer-events-none absolute inset-x-4 bottom-0 h-1.5 rounded-full bg-gold/50 shadow-[0_0_14px_rgba(214,175,55,0.5)]" />
              <div
                className="relative overflow-hidden rounded-[1.7rem] border border-black/50"
                style={feltStyle(theme)}
              >
                <div className="pointer-events-none absolute inset-2 rounded-[1.35rem] border border-dashed border-gold/25" />
                <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-white/[0.06] to-transparent" />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="select-none text-4xl font-black uppercase tracking-[0.35em] text-white/[0.045]">
                    Single
                  </span>
                </div>
                <div className="relative px-2 py-4">
                  <BoardView
                    board={state.board}
                    highlightEnds={isPlayerTurn}
                    dropZone={
                      isPlayerTurn
                        ? {
                            openLeft,
                            openRight,
                            legalLeft: myMoves.some((m) => m.side === "left"),
                            legalRight: myMoves.some((m) => m.side === "right"),
                            hoverSide: drag ? hoverSide : null,
                          }
                        : undefined
                    }
                  />
                </div>
              </div>
            </div>

            {/* Timer & status giliran */}
            <div className="flex items-center justify-center gap-3">
              {state.phase === "playing" && (
                <div
                  className={cn(
                    "flex items-center gap-2 rounded-full border px-3 py-1 text-xs",
                    secondsLeft <= 10
                      ? "border-destructive/50 bg-destructive/10 text-destructive"
                      : "border-border bg-card text-muted-foreground",
                  )}
                >
                  <Timer className="size-3.5" />
                  {isPlayerTurn ? (
                    <span>Giliran Anda — {secondsLeft}s</span>
                  ) : (
                    <span className="animate-pulse">{state.players[state.turn].name} berpikir…</span>
                  )}
                  {state.timeoutsThisTurn > 0 && (
                    <span className="font-semibold text-amber-400">· lewat waktu — tanpa penalti</span>
                  )}
                </div>
              )}
              {isPlayerTurn && (
                <Button size="sm" variant="secondary" disabled={!game.canPass} onClick={pass}>
                  Lewat (Pass)
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end">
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
          <span className="hidden size-2 rotate-45 self-center justify-self-center rounded-[2px] bg-gold/60 shadow-[0_0_10px_rgba(214,175,55,0.6)] md:block" />
          <section className="col-span-2 md:col-span-1">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-foreground">Batu Anda ({me.hand.length})</h2>
                {isPlayerTurn && (
                  <span className="rounded-full bg-gold px-2.5 py-0.5 text-[10px] font-bold text-black shadow-[0_0_12px_rgba(214,175,55,0.6)]">
                    GILIRAN ANDA · {secondsLeft}s
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {isPlayerTurn
                  ? "Seret batu ke zona ujung kiri/kanan · batu berbingkai emas bisa di kedua sisi"
                  : `Skor Anda: ${state.scores[0]} · peringkat #${myRank} dari 4`}
              </p>
            </div>
            <div
              className="relative flex flex-wrap items-center justify-center gap-2 rounded-2xl p-3"
              style={troughStyle(theme)}
            >
              <div className="pointer-events-none absolute inset-x-6 top-0 h-0.5 rounded-full bg-gold/50 shadow-[0_0_10px_rgba(214,175,55,0.5)]" />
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
                      "touch-none h-20 w-10",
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
          </section>
          <span className="hidden size-2 rotate-45 self-center justify-self-center rounded-[2px] bg-gold/60 shadow-[0_0_10px_rgba(214,175,55,0.6)] md:block" />
        </div>
      </main>

      {/* Log permainan */}
      <aside className="border-t border-border/60 bg-card/60 px-4 py-2">
        <ScrollArea className="h-16">
          <div className="space-y-0.5 pr-4 text-xs">
            {[...state.log].reverse().slice(0, 8).map((l, i) => (
              <div
                key={i}
                className={
                  l.tone === "point"
                    ? "text-emerald-400"
                    : l.tone === "warn"
                      ? "text-amber-400"
                      : l.tone === "end"
                        ? "font-semibold text-gold"
                        : "text-muted-foreground"
                }
              >
                • {l.text}
              </div>
            ))}
          </div>
        </ScrollArea>
      </aside>

      {/* Kartu rekomendasi mode bot — muncul saat lewat batas waktu 30 detik */}
      <BotRecommendationCard rec={state.timeoutRec} names={state.players.map((p) => p.name)} />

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
      <Dialog open={state.phase === "roundEnd" || state.phase === "gameEnd"}>
        <DialogContent className="sm:max-w-lg">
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
                  <Link to="/lobby">Kembali ke lobby</Link>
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
              <DialogFooter className="flex-row justify-center gap-2">
                <Button onClick={nextRound}>Lanjut ronde {state.round + 1}</Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function seatProps(state: SingleState, idx: 1 | 2 | 3) {
  const p = state.players[idx];
  return {
    name: p.name,
    isBot: p.isBot,
    tileCount: p.hand.length,
    active: state.turn === idx && state.phase === "playing",
    hand: p.hand,
  };
}
