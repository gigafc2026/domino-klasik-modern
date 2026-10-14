import { useMemo, useState } from "react";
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
  buildReport,
  dedupeTiles,
  parseEndsInput,
  parseTileInput,
  remainingOwn,
  seatsForMode,
  tileDigits,
  tileKey,
  type LogEntry,
  type Note,
  type PredictMode,
} from "@/lib/domino/predict";
import type { Tile } from "@/lib/domino/engine";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Eye,
  Info,
  ListChecks,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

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

const NOTE_STYLE: Record<Note["kind"], { label: string; cls: string }> = {
  eliminasi: { label: "Eliminasi angka", cls: "border-primary/40 bg-primary/5 text-primary" },
  pas: { label: "Logika pas", cls: "border-gold/50 bg-gold/10 text-gold" },
  balak: { label: "Dominasi balak", cls: "border-amber-500/50 bg-amber-500/10 text-amber-500" },
  pola: { label: "Pola serangan", cls: "border-sky-500/40 bg-sky-500/10 text-sky-500" },
  umum: { label: "Catatan", cls: "border-border/60 bg-muted/40 text-muted-foreground" },
};

export default function Prediksi() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const brandLogo = getSelectedLogoSrc();
  const siteAppearance = useQuery(api.settings.getSiteAppearance, {});
  const siteTheme = getSiteTheme(siteAppearance?.theme ?? DEFAULT_SITE_THEME_ID);

  const [mode, setMode] = useState<PredictMode>("single");
  const [ownInput, setOwnInput] = useState("");
  const [phase, setPhase] = useState<"setup" | "predicting">("setup");
  const [log, setLog] = useState<LogEntry[]>([]);
  const [stepKind, setStepKind] = useState<"play" | "pass">("play");
  const [stepSlot, setStepSlot] = useState(1);
  const [stepValue, setStepValue] = useState("");
  const [stepError, setStepError] = useState<string | null>(null);

  const own = useMemo(() => dedupeTiles(parseTileInput(ownInput).tiles), [ownInput]);
  const ownErr = useMemo(() => parseTileInput(ownInput).error, [ownInput]);
  const seats = useMemo(() => seatsForMode(mode), [mode]);

  const report = useMemo(() => buildReport({ mode, own, log }), [mode, own, log]);
  // Sisa batu di tangan Anda (berkurang bila Anda ikut membuang di simulasi).
  const ownRemaining = useMemo(() => remainingOwn(own, log), [own, log]);
  // Kursi pada form langkah: termasuk kursi Anda sendiri (0) agar bisa ikut membuang.
  const stepSeats = useMemo(
    () => [{ idx: 0, label: "Bawah (Anda)" }, ...seats.map((s) => ({ idx: s.idx, label: s.label }))],
    [seats],
  );
  const seatLabel = (slot: number) =>
    stepSeats.find((s) => s.idx === slot)?.label ?? `Kursi ${slot}`;

  const beginPrediction = () => {
    setPhase("predicting");
    setLog([]);
    setStepKind("play");
    setStepSlot(1);
    setStepValue("");
    setStepError(null);
  };

  const resetAll = () => {
    setPhase("setup");
    setLog([]);
    setStepValue("");
    setStepError(null);
    setOwnInput("");
  };

  const addStep = () => {
    if (stepKind === "play") {
      const parsed = parseTileInput(stepValue);
      if (parsed.error) return setStepError(parsed.error);
      if (parsed.tiles.length !== 1)
        return setStepError("Masukkan tepat satu batu (2 angka), contoh 00 atau 12.");
      const tile = parsed.tiles[0]!;
      const already = log.some(
        (e) => e.kind === "play" && tileKey(e.tile) === tileKey(tile),
      );
      if (already) return setStepError(`Batu ${tileDigits(tile)} sudah dicatat sebelumnya.`);
      if (stepSlot === 0) {
        // Anda ikut membuang: batu harus masih ada di sisa batu Anda.
        if (!ownRemaining.some((t) => tileKey(t) === tileKey(tile)))
          return setStepError("Batu itu bukan sisa batu Anda (mungkin sudah dibuang).");
      } else if (ownRemaining.some((t) => tileKey(t) === tileKey(tile))) {
        return setStepError("Batu itu masih di tangan Anda — tidak mungkin dibuang pemain lain.");
      }
      setStepError(null);
      setLog((prev) => [...prev, { kind: "play", slot: stepSlot, tile }]);
    } else {
      const parsed = parseEndsInput(stepValue);
      if (parsed.error) return setStepError(parsed.error);
      if (!parsed.ends) return setStepError("Isi 2 angka ujung meja (contoh 46, atau 44 bila sama).");
      setStepError(null);
      setLog((prev) => [...prev, { kind: "pass", slot: stepSlot, ends: parsed.ends! }]);
    }
    setStepValue("");
  };

  const predicting = phase === "predicting";

  return (
    <div className="relative min-h-dvh bg-background">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72"
        style={{
          background: `radial-gradient(60% 100% at 50% 0%, ${siteTheme.glow} 0%, transparent 70%)`,
        }}
      />

      {/* Topbar */}
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 pt-safe backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
          <Link to="/" className="flex min-w-0 items-center gap-2">
            {brandLogo ? (
              <img src={brandLogo} alt="Logo Orado Metro" className="size-8 rounded-xl object-cover" />
            ) : (
              <span className="flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <DominoTile tile={{ a: 6, b: 6 }} className="h-4 w-7 border-0 bg-transparent shadow-none" />
              </span>
            )}
            <span className="truncate font-semibold tracking-tight">Orado Metro</span>
          </Link>
          <nav className="flex flex-wrap items-center gap-1 text-sm">
            <FullscreenButton className="size-10" />
            <Button variant="ghost" className="h-10 px-3 sm:h-9" asChild>
              <Link to="/">
                <ArrowLeft className="size-4" /> Kembali
              </Link>
            </Button>
            <Button
              variant="outline"
              className="h-10 px-3 sm:h-9"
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

      <main className="mx-auto w-full max-w-6xl px-3 pb-12 sm:px-4 sm:pb-16">
        {/* Hero */}
        <section
          className="relative mt-5 overflow-hidden rounded-3xl border border-border/60 p-5 shadow-soft sm:mt-8 sm:p-8"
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
            Menu terpisah dari meja permainan. Masukkan <b className="text-gold">batu Anda</b>, lalu
            catat <b className="text-gold">batu yang dikeluarkan</b> (termasuk batu Anda sendiri) dan{" "}
            <b className="text-gold">momen lawan pas</b> langkah demi langkah. Sistem menghitung
            kemungkinan batu tiap pemain dengan logika eliminasi angka, analisis pas, dominasi balak,
            dan pola buangan.
          </p>
          <p className="mt-2 text-xs text-white/50">
            Aturan orado: set 28 batu (0–6), tiap angka muncul 7×, 7 batu per pemain.
          </p>
        </section>

        {/* Pilih mode */}
        <section className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <Tabs value={mode} onValueChange={(v) => setMode(v as PredictMode)} className="w-full max-w-md">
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
                <div className="mt-4 space-y-2">
                  <TileChips tiles={ownRemaining} empty="Semua batu Anda sudah dibuang." />
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-[11px] text-muted-foreground">
                      Sisa {ownRemaining.length} dari {own.length} batu di tangan Anda.
                    </span>
                    <Button variant="ghost" size="sm" className="gap-2" onClick={() => setPhase("setup")}>
                      <Pencil className="size-3.5" /> Ubah batu Anda
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 max-w-md">
                  <Input
                    id="own"
                    value={ownInput}
                    onChange={(e) => setOwnInput(e.target.value)}
                    placeholder="Contoh: 00 12 34 55 66 03 24"
                    inputMode="numeric"
                    autoComplete="off"
                    className="font-mono tracking-widest"
                  />
                  {ownErr ? (
                    <p className="mt-1 text-[11px] text-destructive">{ownErr}</p>
                  ) : (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Ketik 2 angka per batu, dipisah spasi. 00 = batu 0:0, 12 = batu 1:2.
                    </p>
                  )}
                  <TileChips tiles={own} className="mt-2" />
                  <Button className="mt-4 gap-2" disabled={own.length === 0} onClick={beginPrediction}>
                    <Play className="size-4" /> Prediksi
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {predicting && (
          <>
            {/* Langkah 2 — catat langkah meja */}
            <section className="mt-6">
              <Card className="shadow-soft">
                <CardContent className="pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-semibold">
                      <ListChecks className="size-4 text-primary" /> Langkah 2 · Catat langkah di meja
                    </h2>
                    <Badge variant="secondary" className="text-[10px]">
                      {log.length} langkah tercatat
                    </Badge>
                  </div>
                  <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                    Pilih pemain <b>Bawah (Anda)</b> bila Anda sendiri yang membuang — sisa batu Anda
                    ikut berkurang sehingga perkiraan makin akurat.
                  </p>

                  <div className="mt-4 flex flex-wrap items-end gap-3">
                    <div>
                      <label className="text-xs font-medium">Jenis langkah</label>
                      <div className="mt-1 flex gap-1">
                        <Button
                          size="sm"
                          variant={stepKind === "play" ? "default" : "outline"}
                          className="h-9 gap-1.5"
                          onClick={() => {
                            setStepKind("play");
                            setStepValue("");
                            setStepError(null);
                          }}
                        >
                          <Plus className="size-3.5" /> Buang batu
                        </Button>
                        <Button
                          size="sm"
                          variant={stepKind === "pass" ? "default" : "outline"}
                          className="h-9 gap-1.5"
                          onClick={() => {
                            setStepKind("pass");
                            setStepValue("");
                            setStepError(null);
                          }}
                        >
                          <Ban className="size-3.5" /> Pas
                        </Button>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-medium">Pemain</label>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {stepSeats.map((s) => (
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
                      <label htmlFor="step-value" className="text-xs font-medium">
                        {stepKind === "play" ? "Batu (contoh 12)" : "Ujung meja (contoh 46)"}
                      </label>
                      <Input
                        id="step-value"
                        value={stepValue}
                        onChange={(e) => {
                          setStepValue(e.target.value);
                          setStepError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") addStep();
                        }}
                        placeholder={stepKind === "play" ? "00" : "46"}
                        inputMode="numeric"
                        autoComplete="off"
                        className="font-mono tracking-widest"
                      />
                    </div>

                    <Button className="gap-1.5" onClick={addStep}>
                      <Plus className="size-4" /> Tambah langkah
                    </Button>
                  </div>
                  {stepError && <p className="mt-2 text-[11px] text-destructive">{stepError}</p>}

                  {log.length > 0 && (
                    <div className="mt-4 space-y-1.5">
                      {log.map((e, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-1.5 text-xs"
                        >
                          <span className="flex items-center gap-2">
                            <span className="w-6 text-muted-foreground">{i + 1}.</span>
                            <span className="font-medium">{seatLabel(e.slot)}</span>
                            {e.kind === "play" ? (
                              <span className="font-mono tracking-widest text-muted-foreground">
                                buang {tileDigits(e.tile)}
                              </span>
                            ) : (
                              <span className="font-mono tracking-widest text-gold">
                                pas (ujung {e.ends[0]}
                                {e.ends[0] === e.ends[1] ? "" : ` & ${e.ends[1]}`})
                              </span>
                            )}
                          </span>
                          <button
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => setLog((prev) => prev.filter((_, j) => j !== i))}
                            title="Hapus langkah"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </section>

            {/* Ringkasan + catatan penalaran */}
            <section className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
              <Card className="shadow-soft">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-semibold">
                      <ListChecks className="size-4 text-primary" /> Eliminasi angka (0–6)
                    </h2>
                    <Badge variant="secondary" className="text-[10px]">
                      7 kemunculan/angka
                    </Badge>
                  </div>
                  <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                    Sisa = 7 − (angka terlihat di tangan Anda + di meja). Sisa ini dipegang pemain lain.
                  </p>
                  <div className="mt-3 space-y-1.5">
                    {report.numbers.map((s) => (
                      <div key={s.n} className="flex items-center gap-3 text-xs">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted font-bold">
                          {s.n}
                        </span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              s.remaining === 0 ? "bg-muted-foreground/40" : "bg-primary",
                            )}
                            style={{ width: `${(s.remaining / 7) * 100}%` }}
                          />
                        </div>
                        <span className="w-24 shrink-0 text-right text-muted-foreground">
                          lihat {s.seen} · sisa{" "}
                          <b className={s.remaining === 0 ? "text-muted-foreground" : "text-foreground"}>
                            {s.remaining}
                          </b>
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card className="shadow-soft">
                <CardContent className="pt-6">
                  <h2 className="flex items-center gap-2 text-sm font-semibold">
                    <Info className="size-4 text-primary" /> Logika berpikir
                  </h2>
                  {report.notes.length === 0 ? (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Catat langkah di meja untuk mulai membaca kartu lawan.
                    </p>
                  ) : (
                    <div className="mt-3 max-h-80 space-y-1.5 overflow-y-auto pr-1">
                      {report.notes.map((n, i) => {
                        const st = NOTE_STYLE[n.kind];
                        return (
                          <div key={i} className={cn("rounded-lg border px-2.5 py-1.5 text-[11px] leading-5", st.cls)}>
                            <span className="mr-1 font-semibold">{st.label}:</span>
                            {n.text}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </section>

            {/* Balak */}
            <section className="mt-6">
              <Card className="shadow-soft">
                <CardContent className="pt-6">
                  <h2 className="flex items-center gap-2 text-sm font-semibold">
                    <AlertTriangle className="size-4 text-amber-500" /> Dominasi balak
                  </h2>
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                    {report.balaks.map((b) => (
                      <div
                        key={b.n}
                        className={cn(
                          "rounded-xl border p-2 text-center text-[11px]",
                          b.out
                            ? "border-border/60 bg-muted/30"
                            : b.seen >= 4
                              ? "border-amber-500/60 bg-amber-500/10"
                              : "border-border/60",
                        )}
                      >
                        <DominoTile
                          tile={b.tile}
                          className="mx-auto h-7 w-14"
                          faceDown={false}
                        />
                        <div className="mt-1.5 font-medium">
                          {b.out ? "sudah keluar" : "belum keluar"}
                        </div>
                        <div className="text-muted-foreground">angka {b.n} lihat {b.seen}×</div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </section>

            {/* Kolom prediksi per pemain */}
            <section className="mt-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                  <Target className="size-5 text-gold" /> Perkiraan batu tiap pemain
                </h2>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="secondary" className="text-[10px]">
                    {report.pool.length} batu belum terlihat
                  </Badge>
                  {report.unassigned.length > 0 && (
                    <Badge variant="outline" className="text-[10px]">
                      {report.unassigned.length} belum teralokasi
                    </Badge>
                  )}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {report.seats.map((seat) => (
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
                        <span className="font-semibold text-foreground">{seat.remainingCount} batu</span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Sudah membuang</span>
                        <span>{seat.playedCount} batu</span>
                      </div>
                      {(() => {
                        const top = seat.pattern
                          .map((c, n) => ({ c, n }))
                          .filter((x) => x.c >= 1)
                          .sort((a, b) => b.c - a.c)
                          .slice(0, 3);
                        return top.length > 0 ? (
                          <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                            <span>Pola angka:</span>
                            {top.map((x) => (
                              <span key={x.n} className="rounded-md bg-muted px-1.5 py-0.5 font-mono">
                                {x.n}×{x.c}
                              </span>
                            ))}
                          </div>
                        ) : null;
                      })()}

                      <div className="mt-3">
                        <p className="text-[11px] font-medium text-muted-foreground">
                          Perkiraan batu (terurut prioritas)
                        </p>
                        <TileChips
                          tiles={seat.predicted}
                          className="mt-1"
                          empty="Belum ada perkiraan."
                        />
                      </div>

                      <div className="mt-3 flex-1 rounded-xl border border-dashed border-border/70 bg-muted/20 p-2.5">
                        <p className="text-[11px] font-medium text-muted-foreground">
                          Semua batu yang mungkin ia pegang
                        </p>
                        <DigitList tiles={seat.candidates} className="mt-1.5" />
                        {seat.eliminated.length > 0 && (
                          <p className="mt-2 text-[11px] text-gold">
                            {seat.eliminated.length} batu dicoret karena pernah pas.
                          </p>
                        )}
                        {seat.inconsistent && (
                          <p className="mt-2 flex items-start gap-1.5 text-[11px] text-destructive">
                            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                            Wajib sisa {seat.remainingCount} batu, tapi hanya {seat.candidates.length}{" "}
                            kemungkinan — periksa catatan langkah.
                          </p>
                        )}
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
