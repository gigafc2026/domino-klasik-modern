import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FullscreenButton } from "@/components/FullscreenButton";
import { LandscapeHint } from "@/components/LandscapeHint";
import { useAuth } from "@/hooks/use-auth";
import { DominoTile } from "@/lib/domino/DominoTile";
import { getSelectedLogoSrc } from "@/lib/branding";
import {
  DEFAULT_SITE_THEME_ID,
  getSiteTheme,
  siteHeroStyle,
} from "@/lib/domino/site-themes";
import { api } from "@/convex/_generated/api";
import { useQuery } from "convex/react";
import {
  buildPredictionBoard,
  dedupeTiles,
  parseTileInput,
  seatsForMode,
  tileDigits,
  tileKey,
  type PlayedStep,
  type PredictMode,
} from "@/lib/domino/predict";
import type { Tile } from "@/lib/domino/engine";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  Info,
  ListChecks,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Target,
  Timer,
  Trash2,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const THINK_SECONDS = 30;

/** Chip deretan batu domino (kecil). */
function TileChips({
  tiles,
  empty,
  className,
}: {
  tiles: Tile[];
  empty?: string;
  className?: string;
}) {
  if (tiles.length === 0)
    return <p className="text-xs italic text-muted-foreground">{empty ?? "—"}</p>;
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {tiles.map((t) => (
        <DominoTile key={tileKey(t)} tile={t} className="h-7 w-14 shrink-0" />
      ))}
    </div>
  );
}

/** Daftar kode 2-digit ringkas, mis. "00 12 34". */
function DigitList({ tiles, className }: { tiles: Tile[]; className?: string }) {
  if (tiles.length === 0) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <div className={cn("flex flex-wrap gap-1", className)}>
      {tiles.map((t) => (
        <span
          key={tileKey(t)}
          className="rounded-md border border-border/60 bg-background px-1.5 py-0.5 font-mono text-[11px] tracking-wider"
        >
          {tileDigits(t)}
        </span>
      ))}
    </div>
  );
}

/** Input prediksi: cukup ketik dua angka per batu (00, 12, 66, …). */
function TileInput({
  id,
  value,
  onChange,
  disabled,
  placeholder,
  onSubmit,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  placeholder?: string;
  onSubmit?: () => void;
}) {
  return (
    <Input
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && onSubmit) onSubmit();
      }}
      disabled={disabled}
      placeholder={placeholder}
      inputMode="numeric"
      autoComplete="off"
      className="font-mono tracking-widest"
    />
  );
}

export default function Prediksi() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const brandLogo = getSelectedLogoSrc();
  const siteAppearance = useQuery(api.settings.getSiteAppearance, {});
  const siteTheme = getSiteTheme(siteAppearance?.theme ?? DEFAULT_SITE_THEME_ID);

  const [mode, setMode] = useState<PredictMode>("single");
  const [ownInput, setOwnInput] = useState("");
  const [phase, setPhase] = useState<"setup" | "predicting">("setup");
  const [steps, setSteps] = useState<PlayedStep[]>([]);
  const [stepSlot, setStepSlot] = useState(1);
  const [stepTile, setStepTile] = useState("");
  const [stepError, setStepError] = useState<string | null>(null);
  const [predInputs, setPredInputs] = useState<Record<number, string>>({ 1: "", 2: "", 3: "" });
  const [secondsLeft, setSecondsLeft] = useState(THINK_SECONDS);

  const own = useMemo(() => dedupeTiles(parseTileInput(ownInput).tiles), [ownInput]);
  const ownErr = useMemo(() => parseTileInput(ownInput).error, [ownInput]);
  const seats = useMemo(() => seatsForMode(mode), [mode]);

  const predictions = useMemo(() => {
    const out: Record<number, Tile[]> = {};
    for (const seat of seats) {
      out[seat.idx] = dedupeTiles(parseTileInput(predInputs[seat.idx] ?? "").tiles);
    }
    return out;
  }, [predInputs, seats]);

  const board = useMemo(
    () => buildPredictionBoard({ mode, own, steps, predictions }),
    [mode, own, steps, predictions],
  );
  const anyConflict = board.seats.some(
    (s) => s.conflicts.length > 0 || s.sharedWithOthers.length > 0,
  );

  // ── Waktu berpikir 30 detik: reset tiap ada langkah / isian baru. ──
  useEffect(() => {
    if (phase !== "predicting") return;
    setSecondsLeft(THINK_SECONDS);
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, steps.length, predInputs]);

  const beginPrediction = () => {
    setPhase("predicting");
    setStepSlot(1);
    setStepTile("");
    setPredInputs({ 1: "", 2: "", 3: "" });
    setSteps([]);
  };

  const editOwnTiles = () => {
    setPhase("setup");
  };

  const resetAll = () => {
    setPhase("setup");
    setSteps([]);
    setStepTile("");
    setStepError(null);
    setPredInputs({ 1: "", 2: "", 3: "" });
    setOwnInput("");
  };

  const addStep = () => {
    const parsed = parseTileInput(stepTile);
    if (parsed.error) {
      setStepError(parsed.error);
      return;
    }
    if (parsed.tiles.length !== 1) {
      setStepError("Masukkan tepat satu batu (2 angka), contoh 00 atau 12.");
      return;
    }
    const tile = parsed.tiles[0]!;
    if (own.some((t) => tileKey(t) === tileKey(tile))) {
      setStepError("Batu itu milik Anda — batu yang dikeluarkan pemain lain saja.");
      return;
    }
    if (steps.some((s) => tileKey(s.tile) === tileKey(tile))) {
      setStepError(`Batu ${tileDigits(tile)} sudah dicatat sebelumnya.`);
      return;
    }
    setStepError(null);
    setSteps((prev) => [...prev, { slot: stepSlot, tile }]);
    setStepTile("");
  };

  const predicting = phase === "predicting";
  const progress = Math.max(0, Math.min(100, (secondsLeft / THINK_SECONDS) * 100));
  const stepSeatLabel = (slot: number) => seats.find((s) => s.idx === slot)?.label ?? `Kursi ${slot}`;

  return (
    <div className="relative min-h-dvh bg-background">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72"
        style={{
          background: `radial-gradient(60% 100% at 50% 0%, ${siteTheme.glow} 0%, transparent 70%)`,
        }}
      />

      {/* Topbar */}
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
          <Link to="/lobby" className="flex items-center gap-2">
            {brandLogo ? (
              <img
                src={brandLogo}
                alt="Logo Orado Metro"
                className="size-8 rounded-xl object-cover"
              />
            ) : (
              <span className="flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <DominoTile tile={{ a: 6, b: 6 }} className="h-4 w-7 border-0 bg-transparent shadow-none" />
              </span>
            )}
            <span className="font-semibold tracking-tight">Orado Metro</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <FullscreenButton />
            <Button variant="ghost" size="sm" asChild>
              <Link to="/lobby">
                <ArrowLeft className="size-4" /> Kembali
              </Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="ml-1"
              onClick={async () => {
                await signOut();
                navigate("/");
              }}
            >
              Keluar
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-16">
        {/* Hero */}
        <section
          className="relative mt-8 overflow-hidden rounded-3xl border border-border/60 p-8 shadow-soft"
          style={siteHeroStyle(siteTheme)}
        >
          <Badge
            className="bg-black/20"
            variant="outline"
            style={{ borderColor: siteTheme.accent, color: siteTheme.accent }}
          >
            <Target className="mr-1 size-3" /> Menu Prediksi · alat bantu berpikir
          </Badge>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Prediksi batu pemain lain
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70">
            Menu terpisah dari meja permainan. Masukkan <b className="text-gold">batu Anda</b>, tekan{" "}
            <b className="text-gold">Prediksi</b>, lalu catat <b className="text-gold">batu yang
            dikeluarkan pemain lain langkah demi langkah</b>. Kolom tiap pemain otomatis diperbarui
            memperkirakan batu apa saja yang masih mereka pegang.
          </p>
          <p className="mt-2 text-xs text-white/50">
            Aturan orado: satu set 28 batu (0–6), 7 batu per pemain, sisa batu tiap pemain = 7 − batu
            yang sudah ia keluarkan.
          </p>
        </section>

        {/* Pilih mode */}
        <section className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={mode}
            onValueChange={(v) => setMode(v as PredictMode)}
            className="w-full max-w-md"
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="single" className="gap-1.5">
                <Users className="size-4" /> 1v3 · Single
              </TabsTrigger>
              <TabsTrigger value="ganda" className="gap-1.5">
                <Users className="size-4" /> 2v2 · Ganda
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <Badge variant="secondary" className="text-[10px]">
            {mode === "single" ? "4 pemain bebas (FFA)" : "Berpasangan (0+2 vs 1+3)"}
          </Badge>
        </section>

        {/* Langkah 1 — batu Anda */}
        <section className="mt-6">
          <Card className="shadow-soft">
            <CardContent className="pt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Eye className="size-4 text-primary" /> Langkah 1 · Batu Anda (7 batu)
                </h2>
                <Badge variant={own.length === 7 ? "default" : "secondary"} className="text-[10px]">
                  {own.length}/7 batu
                </Badge>
              </div>
              {predicting ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <TileChips tiles={own} empty="Belum ada batu." />
                  <Button variant="ghost" size="sm" className="gap-2" onClick={editOwnTiles}>
                    <Pencil className="size-3.5" /> Ubah batu Anda
                  </Button>
                </div>
              ) : (
                <div className="mt-4 max-w-md">
                  <TileInput
                    id="own"
                    value={ownInput}
                    onChange={setOwnInput}
                    placeholder="Contoh: 00 12 34 55 66 03 24"
                  />
                  {ownErr ? (
                    <p className="mt-1 text-[11px] text-destructive">{ownErr}</p>
                  ) : (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Ketik 2 angka per batu, dipisah spasi. 00 = batu 0:0, 12 = batu 1:2.
                    </p>
                  )}
                  <TileChips tiles={own} className="mt-2" />
                  <Button
                    className="mt-4 gap-2"
                    disabled={own.length === 0}
                    onClick={beginPrediction}
                  >
                    <Play className="size-4" /> Prediksi
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {predicting && (
          <>
            {/* Langkah 2 — catat batu yang dikeluarkan */}
            <section className="mt-6">
              <Card className="shadow-soft">
                <CardContent className="pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-semibold">
                      <ListChecks className="size-4 text-primary" /> Langkah 2 · Catat batu yang
                      dikeluarkan pemain lain
                    </h2>
                    <Badge variant="secondary" className="text-[10px]">
                      {steps.length} langkah tercatat
                    </Badge>
                  </div>

                  <div className="mt-4 flex flex-wrap items-end gap-2">
                    <div>
                      <label className="text-xs font-medium">Pemain</label>
                      <div className="mt-1 flex gap-1">
                        {seats.map((s) => (
                          <Button
                            key={s.idx}
                            size="sm"
                            variant={stepSlot === s.idx ? "default" : "outline"}
                            className="h-9"
                            onClick={() => setStepSlot(s.idx)}
                          >
                            {s.label}
                          </Button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label htmlFor="step-tile" className="text-xs font-medium">
                        Batu (contoh 12)
                      </label>
                      <TileInput
                        id="step-tile"
                        value={stepTile}
                        onChange={(v) => {
                          setStepTile(v);
                          setStepError(null);
                        }}
                        onSubmit={addStep}
                        placeholder="00"
                      />
                    </div>
                    <Button className="gap-1.5" onClick={addStep}>
                      <Plus className="size-4" /> Tambah langkah
                    </Button>
                  </div>
                  {stepError && <p className="mt-2 text-[11px] text-destructive">{stepError}</p>}

                  {steps.length > 0 && (
                    <div className="mt-4 space-y-1.5">
                      {steps.map((s, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-1.5 text-xs"
                        >
                          <span className="flex items-center gap-2">
                            <span className="w-6 text-muted-foreground">{i + 1}.</span>
                            <span className="font-medium">{stepSeatLabel(s.slot)}</span>
                            <span className="font-mono tracking-widest text-muted-foreground">
                              {tileDigits(s.tile)}
                            </span>
                          </span>
                          <button
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => setSteps((prev) => prev.filter((_, j) => j !== i))}
                            title="Hapus langkah"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Waktu berpikir */}
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 text-xs font-medium">
                      <Timer className="size-4 text-primary" /> Waktu berpikir 30 detik
                    </div>
                    <div className="h-1.5 w-40 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-1000 ease-linear",
                          secondsLeft <= 10 ? "bg-destructive" : "bg-primary",
                        )}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <Badge
                      variant={secondsLeft <= 10 ? "destructive" : "secondary"}
                      className="text-[10px]"
                    >
                      {secondsLeft > 0 ? `Sisa ${secondsLeft}s` : "Waktu habis"}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">
                      Reset otomatis tiap ada langkah/isian baru.
                    </span>
                  </div>
                </CardContent>
              </Card>
            </section>

            {/* Langkah 3 — kolom prediksi per pemain */}
            <section className="mt-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                  <Target className="size-5 text-gold" /> Langkah 3 · Prediksi tiap pemain
                </h2>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="secondary" className="text-[10px]">
                    {board.pool.length} batu belum terlihat
                  </Badge>
                  {board.complete ? (
                    <Badge className="gap-1 bg-emerald-500/15 text-[10px] text-emerald-500">
                      <CheckCircle2 className="size-3" /> Lengkap
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[10px]">
                      {board.unassigned.length} belum ditebak
                    </Badge>
                  )}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {board.seats.map((seat) => (
                  <Card key={seat.idx} className="flex flex-col shadow-soft">
                    <CardContent className="flex flex-1 flex-col pt-6">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex size-7 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                            {seat.idx + 1}
                          </span>
                          <span className="text-sm font-semibold">{seat.label}</span>
                        </div>
                        <Badge
                          variant={seat.role === "partner" ? "default" : "secondary"}
                          className="text-[10px]"
                        >
                          {seat.role === "partner" ? "Partner" : "Lawan"}
                        </Badge>
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Sisa batu dipegang</span>
                        <span className="font-semibold text-foreground">
                          {seat.remainingCount} batu
                        </span>
                      </div>

                      <div className="mt-3">
                        <label htmlFor={`pred-${seat.idx}`} className="text-xs font-medium">
                          Prediksi batu pemain ini
                        </label>
                        <TileInput
                          id={`pred-${seat.idx}`}
                          value={predInputs[seat.idx] ?? ""}
                          onChange={(v) =>
                            setPredInputs((prev) => ({ ...prev, [seat.idx]: v }))
                          }
                          placeholder="Contoh: 00 12 34 55 66"
                        />
                      </div>

                      <div className="mt-3">
                        <p className="text-[11px] font-medium text-muted-foreground">
                          Tebakan Anda
                        </p>
                        <TileChips
                          tiles={seat.valid}
                          className="mt-1"
                          empty="Belum ada tebakan valid."
                        />
                        {seat.conflicts.length > 0 && (
                          <p className="mt-2 flex items-start gap-1.5 text-[11px] text-destructive">
                            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                            Sudah terlihat (tidak mungkin): {seat.conflicts.map(tileDigits).join(", ")}
                          </p>
                        )}
                        {seat.sharedWithOthers.length > 0 && (
                          <p className="mt-1 flex items-start gap-1.5 text-[11px] text-gold">
                            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                            Juga ditebak untuk pemain lain:{" "}
                            {seat.sharedWithOthers.map(tileDigits).join(", ")}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex-1 rounded-xl border border-dashed border-border/70 bg-muted/20 p-2.5">
                        <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                          <Info className="size-3.5" /> Masih mungkin dipegang pemain ini
                        </p>
                        <DigitList tiles={seat.candidates} className="mt-1.5" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <Button variant="ghost" className="gap-2" onClick={resetAll}>
                <RotateCcw className="size-4" /> Reset semua
              </Button>
              {board.unassigned.length > 0 && !anyConflict && (
                <span className="text-[11px] text-muted-foreground">
                  Sisa {board.unassigned.length} batu belum ditebak — bagi ke kolom tiap pemain
                  sesuai sisa batu mereka.
                </span>
              )}
            </div>
          </>
        )}

        <p className="mx-auto mt-8 max-w-2xl text-center text-[11px] leading-5 text-muted-foreground">
          Alat bantu ini tidak mengubah jalannya permainan maupun peringkat — murni untuk melatih
          insting membaca batu lawan sesuai aturan orado.
        </p>
      </main>

      <LandscapeHint />
    </div>
  );
}
