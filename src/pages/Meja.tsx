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
  position: "top" | "left" | "right";
  team: 0 | 1;
}) {
  return (
    <div
      className={`flex flex-col items-center gap-1.5 rounded-xl border px-3 py-2 backdrop-blur-sm transition-all ${
        active
          ? "border-gold/60 bg-gold/10 shadow-[0_0_18px_rgba(214,175,55,0.25)]"
          : "border-white/10 bg-black/20"
      }`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`flex size-7 items-center justify-center rounded-full text-[10px] font-bold ${
            team === 0 ? "bg-emerald-500/25 text-emerald-200" : "bg-rose-500/25 text-rose-200"
          }`}
        >
          {isBot ? "B" : "A"}
        </span>
        <div className="text-left">
          <div className="text-xs font-semibold text-white/90">{name}</div>
          <div className="text-[10px] text-white/50">{tileCount} batu</div>
        </div>
      </div>
      <div className="flex gap-0.5">
        {Array.from({ length: tileCount }).map((_, i) => (
          <DominoTile
            key={i}
            tile={{ a: 0, b: 0 }}
            faceDown
            orientation={position === "top" ? "horizontal" : "vertical"}
            className={position === "top" ? "h-4 w-7" : "h-7 w-4"}
          />
        ))}
      </div>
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
              Ronde {state.round} · Balak {balakForRound(Math.max(0, state.round - 1))} · Target {TARGET_SCORE} poin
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

      {/* Meja hijau */}
      <main className="flex flex-1 flex-col items-center justify-between gap-4 px-4 py-6">
        {/* Lawan atas */}
        <Seat {...seatProps(state, 2)} position="top" team={2 % 2 as 0 | 1} />

        {/* Papan tengah */}
        <div className="relative w-full max-w-4xl">
          <div
            className="relative overflow-hidden rounded-3xl border border-emerald-950/60 p-1 shadow-[0_24px_60px_-18px_rgba(0,0,0,0.7)]"
            style={{
              background:
                "radial-gradient(120% 140% at 50% 30%, var(--felt) 0%, var(--felt-deep) 78%)",
            }}
          >
            <div className="pointer-events-none absolute inset-0 rounded-3xl shadow-[inset_0_2px_24px_rgba(0,0,0,0.45)]" />
            <div className="relative min-h-[150px] py-3">
              <BoardView board={state.board} highlightEnds={isPlayerTurn} />
            </div>
            {/* Ujung meja */}
            <div className="relative flex items-center justify-between px-4 pb-2 text-[10px] uppercase tracking-wider text-white/60">
              <span>
                Ujung kiri: <b className="text-white/90">{state.board.left[0]?.a ?? "–"}</b>
              </span>
              <span>
                Ujung kanan: <b className="text-white/90">{state.board.right[state.board.right.length - 1]?.b ?? "–"}</b>
              </span>
            </div>
          </div>

          {/* Timer & status giliran */}
          <div className="mt-3 flex items-center justify-center gap-3">
            {state.phase === "playing" && (
              <div
                className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${
                  secondsLeft <= 10
                    ? "border-destructive/50 bg-destructive/10 text-destructive"
                    : "border-border bg-card text-muted-foreground"
                }`}
              >
                <Timer className="size-3.5" />
                {isPlayerTurn ? (
                  <span>
                    Giliran Anda — {secondsLeft}s
                  </span>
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

        {/* Lawan kiri & kanan */}
        <div className="flex w-full max-w-4xl items-start justify-between">
          <Seat {...seatProps(state, 3)} position="left" team={3 % 2 as 0 | 1} />
          <Seat {...seatProps(state, 1)} position="right" team={1 as 0 | 1} />
        </div>

        {/* Tangan pemain */}
        <section className="w-full max-w-4xl">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Batu Anda ({me.hand.length})</h2>
            <p className="text-xs text-muted-foreground">
              Partner: {partner.name} · Skor tim Anda: {state.scores[0]}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-border/60 bg-card/80 p-4 shadow-soft backdrop-blur">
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

function seatProps(state: ReturnType<typeof useDominoGame>["state"], idx: 1 | 2 | 3) {
  const p = state.players[idx];
  return {
    name: p.name,
    isBot: p.isBot,
    tileCount: p.hand.length,
    active: state.turn === idx && state.phase === "playing",
  };
}
