import { useEffect, useMemo, useRef, useState } from "react";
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
  analyzePredictions,
  dedupeTiles,
  parseTileInput,
  seatsForMode,
  tileDigits,
  tileKey,
  unseenPool,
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
  Play,
  RotateCcw,
  Target,
  Timer,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const THINK_SECONDS = 30;

/** Chip deretan batu domino (kecil) untuk pratinjau hasil input. */
function TileChips({
  tiles,
  empty = "Belum ada batu.",
  className,
}: {
  tiles: Tile[];
  empty?: string;
  className?: string;
}) {
  if (tiles.length === 0)
    return <p className="text-xs italic text-muted-foreground">{empty}</p>;
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {tiles.map((t) => (
        <DominoTile key={tileKey(t)} tile={t} className="h-7 w-14 shrink-0" />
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
  const [playedInput, setPlayedInput] = useState("");
  const [predInputs, setPredInputs] = useState<Record<number, string>>({ 1: "", 2: "", 3: "" });
  const [phase, setPhase] = useState<"setup" | "predicting" | "done">("setup");
  const [secondsLeft, setSecondsLeft] = useState(THINK_SECONDS);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const timerRef = useRef<number | null>(null);

  const own = useMemo(() => dedupeTiles(parseTileInput(ownInput).tiles), [ownInput]);
  const played = useMemo(() => dedupeTiles(parseTileInput(playedInput).tiles), [playedInput]);
  const ownErr = useMemo(() => parseTileInput(ownInput).error, [ownInput]);
  const playedErr = useMemo(() => parseTileInput(playedInput).error, [playedInput]);

  const seats = useMemo(() => seatsForMode(mode), [mode]);
  const pool = useMemo(() => unseenPool(own, played), [own, played]);

  const predictions = useMemo(() => {
    const out: Record<number, Tile[]> = {};
    for (const seat of seats) {
      out[seat.idx] = dedupeTiles(parseTileInput(predInputs[seat.idx] ?? "").tiles);
    }
    return out;
  }, [predInputs, seats]);

  const analysis = useMemo(
    () => analyzePredictions({ pool, predictions }),
    [pool, predictions],
  );

  // ── Hitung mundur 30 detik (waktu berpikir). Habis → prediksi dikunci. ──
  useEffect(() => {
    if (phase !== "predicting") return;
    timerRef.current = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          setPhase("done");
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [phase]);

  const beginPrediction = () => {
    setSecondsLeft(THINK_SECONDS);
    setStartedAt(Date.now());
    setPhase("predicting");
  };

  const resetAll = () => {
    setPhase("setup");
    setSecondsLeft(THINK_SECONDS);
    setStartedAt(null);
    setOwnInput("");
    setPlayedInput("");
    setPredInputs({ 1: "", 2: "", 3: "" });
  };

  const predicting = phase === "predicting";
  const locked = phase === "done";
  const progress = Math.max(0, Math.min(100, (secondsLeft / THINK_SECONDS) * 100));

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
            Menu terpisah dari meja permainan. Masukkan <b className="text-gold">batu Anda</b> dan{" "}
            <b className="text-gold">batu yang sudah turun ke meja</b>, lalu tebak batu yang dipegang
            setiap pemain lain. Perhitungan mengikuti aturan orado: satu set 28 batu (0–6), 7 batu per
            pemain, batu yang belum terlihat itulah yang mungkin dipegang lawan.
          </p>
          <p className="mt-2 text-xs text-white/50">
            Mode 1v3 (single) memprediksi 3 lawan · mode 2v2 (ganda) juga memprediksi partner di kursi
            atas.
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
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary" className="text-[10px]">
              {mode === "single" ? "4 pemain bebas (FFA)" : "Berpasangan (0+2 vs 1+3)"}
            </Badge>
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          {/* ── Kolom kiri: input ── */}
          <div className="space-y-6">
            {/* Langkah 1 & 2 */}
            <Card className="shadow-soft">
              <CardContent className="pt-6">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Eye className="size-4 text-primary" /> Langkah 1 · Yang sudah terlihat
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="own" className="text-xs font-medium">
                      Batu Anda (7 batu)
                    </label>
                    <TileInput
                      id="own"
                      value={ownInput}
                      onChange={setOwnInput}
                      disabled={predicting || locked}
                      placeholder="Contoh: 00 12 34 55 66 03 24"
                    />
                    {ownErr ? (
                      <p className="mt-1 text-[11px] text-destructive">{ownErr}</p>
                    ) : (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {own.length}/7 batu terisi
                      </p>
                    )}
                    <TileChips tiles={own} className="mt-2" empty="Belum ada batu Anda." />
                  </div>
                  <div>
                    <label htmlFor="played" className="text-xs font-medium">
                      Batu yang sudah turun di meja (opsional)
                    </label>
                    <TileInput
                      id="played"
                      value={playedInput}
                      onChange={setPlayedInput}
                      disabled={predicting || locked}
                      placeholder="Contoh: 06 11 25 33"
                    />
                    {playedErr ? (
                      <p className="mt-1 text-[11px] text-destructive">{playedErr}</p>
                    ) : (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {played.length} batu sudah turun
                      </p>
                    )}
                    <TileChips tiles={played} className="mt-2" empty="Belum ada batu turun." />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Kontrol waktu berpikir */}
            <Card className="shadow-soft">
              <CardContent className="pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-sm font-semibold">
                    <Timer className="size-4 text-primary" /> Langkah 2 · Waktu berpikir 30 detik
                  </h2>
                  <Badge
                    variant={predicting ? "default" : "secondary"}
                    className="text-[10px]"
                  >
                    {phase === "setup"
                      ? "Siap"
                      : predicting
                        ? `Sisa ${secondsLeft}s`
                        : "Waktu habis"}
                  </Badge>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-1000 ease-linear",
                      secondsLeft <= 10 ? "bg-destructive" : "bg-primary",
                    )}
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="mt-3 text-xs leading-5 text-muted-foreground">
                  Tekan mulai lalu isi prediksi secepat mungkin — persis seperti batas 30 detik saat
                  bermain.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {phase === "setup" && (
                    <Button className="gap-2" onClick={beginPrediction}>
                      <Play className="size-4" /> Mulai prediksi (30 detik)
                    </Button>
                  )}
                  {predicting && (
                    <Button
                      className="gap-2"
                      variant="outline"
                      onClick={() => setPhase("done")}
                    >
                      <CheckCircle2 className="size-4" /> Selesai lebih awal
                    </Button>
                  )}
                  <Button variant="ghost" className="gap-2" onClick={resetAll}>
                    <RotateCcw className="size-4" /> Reset
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Langkah 3: prediksi tiap pemain */}
            <Card className="shadow-soft">
              <CardContent className="pt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-semibold">
                    <ListChecks className="size-4 text-primary" /> Langkah 3 · Prediksi tiap pemain
                  </h2>
                  <span className="text-[11px] text-muted-foreground">
                    Ketik 2 angka per batu · 00 = 0:0 · 12 = 1:2
                  </span>
                </div>

                <div className="mt-4 space-y-4">
                  {seats.map((seat) => {
                    const value = predInputs[seat.idx] ?? "";
                    const err = parseTileInput(value).error;
                    const tiles = predictions[seat.idx] ?? [];
                    return (
                      <div
                        key={seat.idx}
                        className="rounded-xl border border-border/60 bg-muted/30 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="flex size-7 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                              {seat.idx + 1}
                            </span>
                            <span className="text-sm font-medium">{seat.label}</span>
                            <Badge
                              variant={seat.role === "partner" ? "default" : "secondary"}
                              className="text-[10px]"
                            >
                              {seat.role === "partner" ? "Partner" : "Lawan"}
                            </Badge>
                          </div>
                          <span className="text-[11px] text-muted-foreground">
                            {tiles.length} batu
                          </span>
                        </div>
                        <TileInput
                          value={value}
                          onChange={(v) =>
                            setPredInputs((prev) => ({ ...prev, [seat.idx]: v }))
                          }
                          disabled={phase !== "predicting"}
                          placeholder="Contoh: 00 12 34 55 66 03"
                          onSubmit={() => setPhase("done")}
                        />
                        {err && <p className="mt-1 text-[11px] text-destructive">{err}</p>}
                        <TileChips
                          tiles={tiles}
                          className="mt-2"
                          empty={
                            phase === "predicting"
                              ? "Belum ada prediksi untuk kursi ini."
                              : "Menunggu waktu prediksi dimulai."
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── Kolom kanan: pool & analisis ── */}
          <div className="space-y-6 lg:sticky lg:top-20 lg:self-start">
            <Card className="shadow-soft">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-semibold">
                    <Eye className="size-4 text-gold" /> Batu belum terlihat
                  </h2>
                  <Badge variant="secondary" className="text-[10px]">
                    28 − {own.length} − {played.length} = {pool.length}
                  </Badge>
                </div>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  Hanya batu ini yang mungkin dipegang pemain lain. Pakai sebagai bahan prediksi.
                </p>
                <TileChips tiles={pool} className="mt-3" empty="Semua batu sudah terlihat." />
              </CardContent>
            </Card>

            <Card
              className={cn(
                "shadow-soft",
                locked && (analysis.complete ? "border-emerald-500/40" : "border-gold/40"),
              )}
            >
              <CardContent className="pt-6">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <ListChecks className="size-4 text-primary" /> Analisis prediksi
                </h2>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  {seats.map((seat) => (
                    <div
                      key={seat.idx}
                      className="rounded-xl border border-border/60 bg-muted/40 p-2 text-center"
                    >
                      <div className="text-lg font-bold">{analysis.perSeatCount[seat.idx] ?? 0}</div>
                      <div className="truncate text-[10px] text-muted-foreground">{seat.label}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Total diprediksi</span>
                    <span className="font-semibold">{analysis.totalPredicted} batu</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Sisa belum dialokasikan</span>
                    <span className="font-semibold">{analysis.unassigned} batu</span>
                  </div>
                </div>

                {locked && analysis.complete && (
                  <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                    <span>
                      Prediksi lengkap & konsisten — seluruh {pool.length} batu belum-terlihat sudah
                      terbagi ke ketiga pemain tanpa duplikat.
                    </span>
                  </div>
                )}

                {analysis.warnings.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {analysis.warnings.map((w, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-2 rounded-xl border border-gold/40 bg-gold/10 p-3 text-xs"
                      >
                        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-gold" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}

                {analysis.warnings.length === 0 && analysis.totalPredicted === 0 && (
                  <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
                    <Info className="mt-0.5 size-4 shrink-0" />
                    Belum ada prediksi. Mulai waktu berpikir lalu isi batu tebakan untuk tiap pemain.
                  </p>
                )}

                {locked && (
                  <div className="mt-4 rounded-xl border border-border/60 bg-muted/30 p-3">
                    <p className="text-[11px] font-semibold text-muted-foreground">
                      Rekap prediksi (dicatat {startedAt ? new Date(startedAt).toLocaleTimeString("id-ID") : "-"})
                    </p>
                    <div className="mt-2 space-y-2">
                      {seats.map((seat) => (
                        <div key={seat.idx} className="text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{seat.label}</span>
                            <span className="text-muted-foreground">
                              {tileDigitsList(predictions[seat.idx] ?? []) || "—"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <p className="mx-auto mt-8 max-w-2xl text-center text-[11px] leading-5 text-muted-foreground">
          Alat bantu ini tidak mengubah jalannya permainan maupun peringkat — murni untuk melatih
          insting membaca batu lawan sesuai aturan orado.
        </p>
      </main>

      <LandscapeHint />
    </div>
  );
}

/** Daftar kode 2-digit untuk rekap, mis. [0:0, 1:2] → "00 12". */
function tileDigitsList(tiles: Tile[]): string {
  return tiles.map(tileDigits).join(" ");
}
