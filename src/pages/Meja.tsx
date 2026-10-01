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
import { useDominoGame } from "@/hooks/use-domino-game";
import { DominoTile } from "@/lib/domino/DominoTile";
import { BoardView } from "@/lib/domino/BoardView";
import { teamOf, TARGET_SCORE, balakForRound } from "@/lib/domino/engine";
import { useAuth } from "@/hooks/use-auth";
import { ArrowLeft, LogOut, Timer, Trophy } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { cn } from "@/lib/utils";

type SeatPosition = "top" | "left" | "right";

function Seat({
  name,
  isBot,
  tileCount,
  active,
  position,
  team,
}: {
  name: string;
  isBot: boolean;
  tileCount: number;
  active: boolean;
  position: SeatPosition;
  team: 0 | 1;
}) {
  const vertical = position !== "top";
  return (
    <div
      className={cn(
        "flex rounded-2xl border backdrop-blur-sm transition-all duration-200",
        vertical ? "flex-row items-center gap-3 px-3 py-3" : "flex-col items-center gap-2 px-4 py-3",
        active
          ? "border-gold/60 bg-gold/10 shadow-[0_0_22px_rgba(214,175,55,0.3)]"
          : "border-white/10 bg-black/25",
      )}
    >
      <div className={cn("flex items-center gap-2.5", vertical && "flex-col text-center")}>
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ring-1",
            team === 0
              ? "bg-emerald-500/25 text-emerald-200 ring-emerald-300/40"
              : "bg-rose-500/25 text-rose-200 ring-rose-300/40",
          )}
        >
          {isBot ? "B" : "A"}
        </span>
        <div className={vertical ? "space-y-0.5" : "text-left"}>
          <div className="text-xs font-semibold text-white/90">{name}</div>
          <div className="text-[10px] text-white/50">{tileCount} batu</div>
        </div>
      </div>
      <div className={cn("flex", vertical ? "flex-col gap-1" : "flex-row gap-1")}>
        {Array.from({ length: tileCount }).map((_, i) => (
          <DominoTile
            key={i}
            tile={{ a: 0, b: 0 }}
            faceDown
            orientation={vertical ? "vertical" : "horizontal"}
            className={vertical ? "h-8 w-5" : "h-5 w-8"}
          />
        ))}
      </div>
    </div>
  );
}

function CornerGem() {
  return (
    <div className="flex items-center justify-center">
      <span className="size-2 rotate-45 rounded-[2px] bg-gold/40 shadow-[0_0_8px_rgba(214,175,55,0.4)]" />
    </div>
  );
}

export default function Meja() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const playerName = user?.name ?? "Anda";
  const game = useDominoGame(playerName);
  const { state, isPlayerTurn, secondsLeft, myMoves, play, pass, nextRound, restart } = game;
  const me = state.players[0];
  const partner = state.players[2];

  const myTurnPlayable = new Set(myMoves.map((m) => `${m.tile.a}-${m.tile.b}`));

  return (
    <div className="relative flex min-h-screen flex-col bg-background">
      {/* Header meja */}
      <header className="flex items-center justify-between border-b border-border/60 px-4 py-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/lobby")}>
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <div className="text-sm font-semibold">Meja Domino Klasik</div>
            <div className="text-xs text-muted-foreground">
              Ronde {state.round} · {balakLabel(balakForRound(Math.max(0, state.round - 1)))} · Target {TARGET_SCORE} poin
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5 border-gold/40 text-gold">
            <Trophy className="size-3.5" />
            Set {state.setsWon[0]}–{state.setsWon[1]}
          </Badge>
          <Button variant="outline" size="sm" onClick={restart}>
            Ulangi set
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

      {/* Meja persegi: 4 sisi, 4 pemain */}
      <main className="flex flex-1 items-center justify-center px-4 py-6">
        <div className="grid w-full max-w-6xl grid-cols-[minmax(7rem,auto)_1fr_minmax(7rem,auto)] grid-rows-[auto_1fr_auto] gap-3">
          {/* Baris atas: sudut — partner — sudut */}
          <CornerGem />
          <div className="flex justify-center">
            <Seat {...seatProps(state, 2)} position="top" team={teamOf(2)} />
          </div>
          <CornerGem />

          {/* Baris tengah: lawan kiri — papan — lawan kanan */}
          <div className="flex items-center justify-start">
            <Seat {...seatProps(state, 3)} position="left" team={teamOf(3)} />
          </div>

          <div className="flex flex-col items-center justify-center gap-3">
            {/* Meja: bingkai kayu jati + baut kuningan + beludru hijau bertekstur */}
            <div
              className="relative w-full rounded-[2.2rem] p-3"
              style={{
                background:
                  "repeating-linear-gradient(93deg, #4a331d 0px, #5a3f24 3px, #3e2a16 6px, #553b21 9px), linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(0,0,0,0.25) 100%)",
                backgroundBlendMode: "overlay, normal",
                boxShadow:
                  "0 0 0 1px rgba(214,175,55,0.45), 0 2px 2px rgba(255,255,255,0.12) inset, 0 -3px 8px rgba(0,0,0,0.5) inset, 0 34px 80px -24px rgba(0,0,0,0.8), 0 12px 26px -12px rgba(0,0,0,0.65)",
              }}
            >
              {/* baut kuningan di empat sudut bingkai */}
              {["left-2 top-2", "right-2 top-2", "left-2 bottom-2", "right-2 bottom-2"].map((pos) => (
                <span
                  key={pos}
                  className={`absolute ${pos} z-10 size-2.5 rounded-full`}
                  style={{
                    background:
                      "radial-gradient(circle at 35% 30%, #f7ecc8 0%, #c9a84c 55%, #7c6122 100%)",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.7), inset 0 -1px 1px rgba(0,0,0,0.4)",
                  }}
                />
              ))}
              <div
                className="relative overflow-hidden rounded-[1.7rem] border border-black/50"
                style={{
                  background:
                    "radial-gradient(120% 140% at 50% 30%, var(--felt) 0%, var(--felt-deep) 78%), repeating-linear-gradient(45deg, rgba(255,255,255,0.014) 0px, rgba(255,255,255,0.014) 2px, transparent 2px, transparent 4px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.02) 0px, rgba(0,0,0,0.02) 2px, transparent 2px, transparent 4px)",
                  boxShadow:
                    "inset 0 3px 34px rgba(0,0,0,0.55), inset 0 0 90px rgba(0,0,0,0.35), inset 0 0 0 2px rgba(214,175,55,0.28)",
                }}
              >
                {/* jahitan emas keliling beludru */}
                <div className="pointer-events-none absolute inset-2 rounded-[1.35rem] border border-dashed border-gold/25" />
                {/* kilau cahaya dari atas */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-white/[0.06] to-transparent" />
                {/* watermark tengah meja */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="select-none text-4xl font-black uppercase tracking-[0.35em] text-white/[0.045]">
                    Gaple
                  </span>
                </div>
                <div className="relative px-2 py-4">
                  <BoardView board={state.board} highlightEnds={isPlayerTurn} />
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
                    <span>{state.players[state.turn].name} berpikir…</span>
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
            <Seat {...seatProps(state, 1)} position="right" team={teamOf(1)} />
          </div>

          {/* Baris bawah: sudut — tangan pemain — sudut */}
          <CornerGem />
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
                Batu Anda ({me.hand.length})
              </h2>
              <p className="text-xs text-muted-foreground">
                Partner: {partner.name} · Skor tim Anda: {state.scores[0]}
              </p>
            </div>
            <div
              className="relative flex flex-wrap items-center justify-center gap-2 rounded-2xl p-4"
              style={{
                background:
                  "repeating-linear-gradient(93deg, #43301c 0px, #523924 3px, #382613 6px, #4a3420 9px), linear-gradient(180deg, rgba(255,255,255,0.09) 0%, rgba(0,0,0,0.28) 100%)",
                backgroundBlendMode: "overlay, normal",
                boxShadow:
                  "0 0 0 1px rgba(214,175,55,0.35), 0 10px 26px -10px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.09), inset 0 -6px 14px rgba(0,0,0,0.45)",
              }}
            >
              {me.hand.map((t, i) => {
                const playable = myTurnPlayable.has(`${t.a}-${t.b}`);
                return (
                  <DominoTile
                    key={`${t.a}-${t.b}-${i}`}
                    tile={t}
                    orientation="horizontal"
                    playable={playable}
                    disabled={!isPlayerTurn}
                    onClick={
                      isPlayerTurn && playable
                        ? () => {
                            const sides = myMoves.filter((m) => m.tile.a === t.a && m.tile.b === t.b);
                            if (sides.length === 1) play(t, sides[0].side);
                            else {
                              // sisi ditentukan otomatis: kiri dulu bila cocok
                              const left = sides.find((m) => m.side === "left");
                              play(t, left ? "left" : sides[0].side);
                            }
                          }
                        : undefined
                    }
                  />
                );
              })}
            </div>
          </section>
          <CornerGem />
        </div>
      </main>

      {/* Log permainan */}
      <aside className="border-t border-border/60 bg-card/60 px-4 py-2">
        <ScrollArea className="h-20">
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

      {/* Dialog akhir ronde */}
      <Dialog open={state.phase === "roundEnd" || state.phase === "setEnd"}>
        <DialogContent className="sm:max-w-md">
          {state.phase === "setEnd" && state.setResult ? (
            <>
              <DialogHeader>
                <DialogTitle className={state.setResult.winnerTeam === 0 ? "text-emerald-400" : "text-rose-400"}>
                  {state.setResult.apollo ? "✨ APOLLO!" : "Set Berakhir"}
                </DialogTitle>
                <DialogDescription>{state.setResult.detail}</DialogDescription>
              </DialogHeader>
              <div className="flex items-center justify-center gap-6 py-4">
                <div className="text-center">
                  <div className="text-3xl font-bold text-emerald-400">{state.scores[0]}</div>
                  <div className="text-xs text-muted-foreground">Tim Anda</div>
                </div>
                <div className="text-muted-foreground">:</div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-rose-400">{state.scores[1]}</div>
                  <div className="text-xs text-muted-foreground">Tim Lawan</div>
                </div>
              </div>
              <DialogFooter className="flex-row justify-center gap-2">
                <Button onClick={nextRound}>Set berikutnya</Button>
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
              <div className="grid grid-cols-2 gap-3 py-2">
                <div className="rounded-xl border border-border/60 bg-card p-3 text-center">
                  <div className="text-2xl font-bold text-emerald-400">{state.scores[0]}</div>
                  <div className="text-xs text-muted-foreground">Tim Anda</div>
                </div>
                <div className="rounded-xl border border-border/60 bg-card p-3 text-center">
                  <div className="text-2xl font-bold text-rose-400">{state.scores[1]}</div>
                  <div className="text-xs text-muted-foreground">Tim Lawan</div>
                </div>
              </div>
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

function balakLabel(n: number) {
  return n === 0 ? "Balak Kosong" : `Balak ${n}`;
}

function seatProps(state: ReturnType<typeof useDominoGame>["state"], idx: 1 | 2 | 3) {
  const p = state.players[idx];
  return {
    name: p.name,
    isBot: p.isBot,
    tileCount: p.hand.length,
    active: state.turn === idx && state.phase === "playing",
  };
}
