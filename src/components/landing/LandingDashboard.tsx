import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/convex/_generated/api";
import { useQuery } from "convex/react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Bot,
  ChevronRight,
  Crown,
  History,
  Play,
  Sparkles,
  Trophy,
  Users,
  Wifi,
} from "lucide-react";
import { Link, useNavigate } from "react-router";
import { DominoTile } from "@/lib/domino/DominoTile";
import { useDominoTheme } from "@/lib/domino/theme-context";
import { feltStyle, troughStyle, woodStyle } from "@/lib/domino/themes";
import { landingTarget } from "@/lib/domino/landing-themes";
import type { LandingPalette } from "@/lib/domino/landing-palettes";
import { FullscreenButton } from "@/components/FullscreenButton";
import { LandscapeHint } from "@/components/LandscapeHint";

/** Perisai lambang — domino kecil di dalam tameng warna primer bertepi aksen. */
function OradoShield({ size = 62, palette }: { size?: number; palette: LandingPalette }) {
  const O = palette;
  return (
    <svg
      width={size}
      height={size * (110 / 100)}
      viewBox="0 0 100 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
    >
      <defs>
        <linearGradient id="oradoShield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={O.blueLight} />
          <stop offset="1" stopColor={O.blueDark} />
        </linearGradient>
      </defs>
      <path
        d="M50 4 L92 18 V54 C92 82 72 98 50 106 C28 98 8 82 8 54 V18 Z"
        fill="url(#oradoShield)"
        stroke={O.gold}
        strokeWidth="3"
      />
      <path
        d="M50 14 L83 25 V54 C83 76 67 89 50 96 C33 89 17 76 17 54 V25 Z"
        fill="none"
        stroke="rgba(242,193,78,0.4)"
        strokeWidth="1.5"
      />
      <path d="M50 26 C56 34 54 40 50 44 C46 40 44 34 50 26 Z" fill={O.gold} />
      <g transform="translate(36,48)">
        <rect x="0" y="0" width="28" height="40" rx="5" fill="#f7f5ef" stroke={O.blueDark} strokeWidth="1.5" />
        <line x1="3" y1="20" x2="25" y2="20" stroke={O.blueDark} strokeWidth="1.5" />
        <circle cx="9" cy="7" r="2.4" fill={O.blueDark} />
        <circle cx="19" cy="7" r="2.4" fill={O.blueDark} />
        <circle cx="9" cy="14" r="2.4" fill={O.blueDark} />
        <circle cx="19" cy="14" r="2.4" fill={O.blueDark} />
        <circle cx="14" cy="31" r="2.4" fill={O.red} />
      </g>
    </svg>
  );
}

/** Panel kaca biru malam khas rujukan (kartu berita, papan juara, turnamen). */
function GlassPanel({
  children,
  className,
  palette,
}: {
  children: React.ReactNode;
  className?: string;
  palette: LandingPalette;
}) {
  const O = palette;
  return (
    <section
      className={`rounded-2xl shadow-xl backdrop-blur-sm ${className ?? ""}`}
      style={{
        background: `linear-gradient(160deg, ${O.panel}f2, ${O.blueDark}f2)`,
        border: "1px solid rgba(242,193,78,0.18)",
      }}
    >
      {children}
    </section>
  );
}

function rankStyle(i: number, palette: LandingPalette) {
  const O = palette;
  if (i === 0) return { background: O.gold, color: O.blueDark };
  if (i === 1) return { background: "#cbd5e1", color: "#334155" };
  if (i === 2) return { background: "#cd7f32", color: "#ffffff" };
  return { background: "rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.8)" };
}

function formatDate(ts?: number) {
  if (!ts) return "";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(ts));
  } catch {
    return "";
  }
}

/**
 * Landing page bergaya "dashboard" (varian Orado Arena & teman-temannya):
 * latar terbelah beludru + pita diagonal, panel kaca, kartu mode, dan mini meja
 * yang mengikuti tema meja aktif. Warna seluruhnya diatur oleh `palette`.
 */
export default function LandingDashboard({
  palette,
  wordmark = "ORADO",
}: {
  palette: LandingPalette;
  /** Kata merek tampilan (judul header, hero, watermark, footer). */
  wordmark?: string;
}) {
  const O = palette;
  /** Beludru latar (kiri & panel hero) sesuai palet varian ini. */
  const FELT = palette.felt;
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  // Contoh meja di hero memakai TEMA MEJA yang aktif (yang kini mengikuti tema web),
  // sehingga rel, beludru, nampan, dan batunya sama dengan meja sesungguhnya.
  const tableTheme = useDominoTheme();
  const feltInk = tableTheme.feltInk ?? "rgba(255,255,255,0.8)";
  const news = useQuery(api.news.latest, { limit: 3 });
  const leaders = useQuery(api.stats.leaderboard, {});
  const tournaments = useQuery(api.tournaments.listPublic, {});
  const rooms = useQuery(api.practice.listOpen, {});

  // Halaman lobby tidak lagi dipakai: tombol "main" mengarah ke mode utama
  // (2v2 lawan bot), sementara tamu diarahkan ke login dengan `returnTo` meja itu.
  const playHref = landingTarget("/meja", isAuthenticated);
  const singleHref = landingTarget("/single", isAuthenticated);
  const onlineHref = landingTarget("/latihan-online", isAuthenticated);
  const aturanHref = landingTarget("/aturan", isAuthenticated);
  const peringkatHref = landingTarget("/peringkat", isAuthenticated);

  const topLeaders = (leaders ?? []).slice(0, 5);
  const openRooms = (rooms ?? []).slice(0, 3);
  const upcoming = (tournaments ?? []).slice(0, 2);
  const headline = news?.[0];

  return (
    <div className="relative min-h-dvh overflow-hidden" style={{ background: O.blueDark }}>
      {/* Latar terbelah: beludru hijau (kiri) + pita merah (kanan) */}
      <div className="pointer-events-none absolute inset-0 grid grid-cols-1 lg:grid-cols-2">
        <div className="h-full w-full" style={{ background: FELT }} />
        <div
          className="h-full w-full"
          style={{ background: `linear-gradient(135deg, ${O.redLight} 0%, ${O.redDark} 100%)` }}
        />
      </div>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(130% 110% at 50% -10%, rgba(10,47,92,0.35) 0%, rgba(8,32,60,0.82) 52%, rgba(5,16,32,0.96) 100%)",
        }}
      />
      {/* garis diagonal emas tipis sebagai aksen */}
      <div className="pointer-events-none absolute -left-24 top-0 h-full w-24 rotate-6 bg-gradient-to-b from-white/5 to-transparent" />
      <div className="pointer-events-none absolute -right-24 top-0 h-full w-24 -rotate-6 bg-gradient-to-b from-white/5 to-transparent" />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[1400px] flex-col">
        {/* ── Header ─────────────────────────────────────────────── */}
        <header className="flex items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-5">
          <Link to="/" className="flex min-w-0 items-center gap-2 select-none sm:gap-3">
            {/* Ukuran perisai & nama merek mengecil di HP 320–360 px agar baris
                header tidak terpotong oleh tombol aksi. */}
            <span className="hidden sm:block">
              <OradoShield size={46} palette={palette} />
            </span>
            <span className="sm:hidden">
              <OradoShield size={34} palette={palette} />
            </span>
            <div className="min-w-0 leading-tight">
              <div className="truncate font-display text-base font-bold tracking-wide text-white sm:text-xl">
                {wordmark}<span className="text-gold"> METRO</span>
              </div>
              <div className="font-display text-[11px] tracking-[0.28em] text-white/60">
                DOMINO GAPLE 101
              </div>
            </div>
          </Link>
          <nav className="flex items-center gap-2">
            <FullscreenButton />
            <Link
              to="/berita"
              className="hidden rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20 sm:block"
            >
              Berita
            </Link>
            <Button
              className="h-10 shrink-0 gap-1.5 px-3 font-display text-xs font-bold tracking-wide sm:h-9 sm:px-4 sm:text-sm"
              style={{ background: O.gold, color: O.blueDark }}
              onClick={() => navigate(playHref)}
            >
              <Play className="size-4" />
              {isAuthenticated ? "2V2 VS BOT" : "MASUK & MAIN"}
            </Button>
          </nav>
        </header>

        <main className="flex-1 space-y-4 px-3 pb-6 sm:px-5">
          {/* ── Hero ─────────────────────────────────────────────── */}
          <section className="relative overflow-hidden rounded-3xl px-5 py-8 shadow-2xl sm:px-8 sm:py-10">
            <div className="absolute inset-0" style={{ background: FELT }} />
            <div
              className="absolute inset-0"
              style={{
                background:
                  `linear-gradient(115deg, ${O.panel}eb 0%, ${O.blueDark}b8 45%, ${O.redDark}8c 100%)`,
              }}
            />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="select-none font-display text-[5rem] font-black tracking-[0.3em] text-white/[0.05] sm:text-[7rem]">
                {wordmark}
              </span>
            </div>
            <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <Badge
                  className="mb-4 gap-1.5 border-transparent font-display text-[11px] tracking-widest"
                  style={{ background: O.gold, color: O.blueDark }}
                >
                  <Sparkles className="size-3" /> ATURAN RESMI INDONESIA · TARGET 101
                </Badge>
                <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-wide text-white drop-shadow sm:text-5xl lg:text-6xl">
                  MEJA DOMINO {""}
                  <span style={{ color: O.gold }}>{wordmark}</span>
                </h1>
                <p className="mt-4 max-w-xl text-sm leading-7 text-white/75 sm:text-base">
                  Balak pembuka wajib, beradu dihakimi otomatis, pass palsu diblokir, penalti 30
                  detik, dan Apollo dua set. Lawan bot kapan saja atau cari lawan sungguhan —
                  semuanya gratis.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate(playHref)}
                    className="group inline-flex items-center gap-2 rounded-xl px-6 py-3 font-display text-base font-bold tracking-wide shadow-lg transition-transform hover:scale-[1.03]"
                    style={{ background: O.gold, color: O.blueDark }}
                  >
                    <Play className="size-4" /> 2V2 VS BOT
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(singleHref)}
                    className="group inline-flex items-center gap-2 rounded-xl px-6 py-3 font-display text-base font-bold tracking-wide text-white shadow-lg backdrop-blur transition-transform hover:scale-[1.03]"
                    style={{ background: "rgba(30,111,192,0.85)" }}
                  >
                    <Bot className="size-4" /> LATIHAN VS BOT
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(aturanHref)}
                    className="group inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-3 font-display text-base font-bold tracking-wide text-white backdrop-blur transition-colors hover:bg-white/20"
                  >
                    <BookOpen className="size-4" /> ATURAN 101
                  </button>
                </div>
              </div>

              {/* kartu meja mini bergaya rujukan */}
              <motion.div
                initial={{ opacity: 0, y: 22, rotate: -1.5 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                className="w-full max-w-sm shrink-0 rounded-3xl p-3 shadow-2xl landscape-short:hidden"
                style={woodStyle(tableTheme)}
              >
                <div
                  className="relative overflow-hidden rounded-[1.6rem] border border-black/40 px-4 py-5"
                  style={{ ...feltStyle(tableTheme), color: feltInk }}
                >
                  <div className="relative flex items-center justify-between text-[11px] uppercase tracking-wider" style={{ opacity: 0.8 }}>
                    <span>Meja {wordmark} #101</span>
                    <span className="flex items-center gap-1 font-bold" style={{ color: O.gold }}>
                      <Trophy className="size-3" /> 68 : 54
                    </span>
                  </div>
                  <div className="relative mt-3 flex justify-center gap-1 rounded-xl bg-black/25 p-3">
                    <DominoTile tile={{ a: 6, b: 6 }} orientation="vertical" />
                    <DominoTile tile={{ a: 6, b: 3 }} orientation="vertical" />
                    <DominoTile tile={{ a: 3, b: 5 }} orientation="vertical" />
                    <DominoTile tile={{ a: 5, b: 5 }} orientation="vertical" />
                    <DominoTile tile={{ a: 5, b: 2 }} orientation="vertical" />
                  </div>
                  <div
                    className="relative mt-3 flex justify-center gap-1.5 rounded-2xl p-2"
                    style={troughStyle(tableTheme)}
                  >
                    <DominoTile tile={{ a: 1, b: 4 }} className="translate-y-1.5" />
                    <DominoTile tile={{ a: 2, b: 6 }} />
                    <DominoTile tile={{ a: 0, b: 3 }} className="translate-y-1.5" />
                    <DominoTile tile={{ a: 4, b: 4 }} />
                  </div>
                  <div className="relative mt-3 text-center text-[11px]" style={{ opacity: 0.7 }}>
                    Giliran Anda — 3 batu tersisa
                  </div>
                </div>
              </motion.div>
            </div>

            {/* chip statistik aturan */}
            <div className="relative mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { p: "101", t: "Poin memenangkan set" },
                { p: "30s", t: "Batas waktu per giliran" },
                { p: "×2", t: "Bonus habis dua ujung" },
                { p: "+50", t: "Bonus balak sempurna" },
              ].map((s) => (
                <div
                  key={s.t}
                  className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-center backdrop-blur"
                >
                  <div className="font-display text-2xl font-bold" style={{ color: O.gold }}>
                    {s.p}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-4 text-white/70">{s.t}</div>
                </div>
              ))}
            </div>
          </section>

          {/* ── Grid dashboard: berita & juara | mode | turnamen & meja ── */}
          <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)_320px]">
            {/* Kolom kiri */}
            <div className="flex flex-col gap-4">
              {headline && (
                <Link to={`/berita/${headline._id}`} className="block">
                  <GlassPanel palette={palette} className="overflow-hidden transition-transform hover:-translate-y-0.5">
                    <div
                      className="p-4"
                      style={{ background: `linear-gradient(90deg, ${O.blue}, ${O.blueDark})` }}
                    >
                      <span
                        className="inline-block rounded px-2 py-0.5 font-display text-[10px] font-bold tracking-widest"
                        style={{ background: O.gold, color: O.blueDark }}
                      >
                        BERITA
                      </span>
                      <p className="mt-2 text-xs text-white/60">
                        {formatDate(headline.publishedAt ?? headline.createdAt)}
                      </p>
                      <p className="mt-1 line-clamp-2 font-display text-lg font-semibold leading-tight text-white">
                        {headline.title}
                      </p>
                    </div>
                  </GlassPanel>
                </Link>
              )}

              <GlassPanel palette={palette} className="flex-1 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Crown className="size-5" style={{ color: O.gold }} />
                    <h2 className="font-display text-xl font-bold text-white">Master {wordmark}</h2>
                  </div>
                  <Link to={peringkatHref} aria-label="Papan peringkat">
                    <ChevronRight className="size-5" style={{ color: O.gold }} />
                  </Link>
                </div>
                <ul className="mt-3 space-y-2">
                  {topLeaders.length === 0 && (
                    <li className="rounded-xl bg-white/5 px-3 py-3 text-xs text-white/60">
                      Belum ada hasil turnamen. Jadilah yang pertama di papan juara!
                    </li>
                  )}
                  {topLeaders.map((l, i) => (
                    <li key={l.userId} className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2">
                      <div
                        className="flex h-7 w-7 items-center justify-center rounded-lg font-display text-sm font-bold"
                        style={rankStyle(i, palette)}
                      >
                        {i + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-white">{l.name}</div>
                        <span className="text-xs text-white/50">
                          {l.tournamentsWon} juara · {l.setsWon} set
                        </span>
                      </div>
                      <span className="font-display text-sm font-bold" style={{ color: O.gold }}>
                        {l.roundsWon}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => navigate(peringkatHref)}
                    className="flex flex-col items-center gap-1 rounded-2xl bg-white/95 py-4 text-[#0a2f5c] shadow-lg transition-transform hover:scale-[1.03]"
                  >
                    <History className="size-5" />
                    <span className="font-display text-sm font-bold">Peringkat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(aturanHref)}
                    className="flex flex-col items-center gap-1 rounded-2xl bg-white/95 py-4 text-[#0a2f5c] shadow-lg transition-transform hover:scale-[1.03]"
                  >
                    <BookOpen className="size-5" />
                    <span className="font-display text-sm font-bold">Aturan 101</span>
                  </button>
                </div>
              </GlassPanel>
            </div>

            {/* Kolom tengah: dua kartu mode besar */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <button
                type="button"
                onClick={() => navigate(singleHref)}
                className="group relative flex min-h-[300px] flex-col justify-end overflow-hidden rounded-3xl text-left shadow-2xl transition-transform hover:scale-[1.01]"
              >
                <div
                  className="absolute inset-0"
                  style={{ background: `linear-gradient(160deg, ${O.blueLight}, ${O.blueDark})` }}
                />
                <div
                  className="absolute inset-0"
                  style={{ background: FELT, opacity: 0.55 }}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(to top, rgba(10,47,92,0.95), rgba(18,74,134,0.55), rgba(30,111,192,0.1))",
                  }}
                />
                <Bot className="absolute right-6 top-6 size-14 text-white/20" />
                <div className="relative z-10 p-6">
                  <p className="text-xs font-semibold tracking-widest text-white/70">
                    ASAH STRATEGI &amp; TAKTIK
                  </p>
                  <h3 className="font-display text-4xl font-bold tracking-wide text-white drop-shadow sm:text-5xl">
                    LATIHAN
                  </h3>
                  <span className="mt-4 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 font-display text-base font-bold tracking-wide text-white shadow-lg transition-transform group-hover:translate-x-1"
                    style={{ background: O.blueLight }}>
                    <Wifi className="size-4" /> LAWAN KOMPUTER
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate(onlineHref)}
                className="group relative flex min-h-[300px] flex-col justify-end overflow-hidden rounded-3xl text-left shadow-2xl transition-transform hover:scale-[1.01]"
              >
                <div
                  className="absolute inset-0"
                  style={{ background: `linear-gradient(160deg, ${O.redLight}, ${O.redDark})` }}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(to top, rgba(142,31,22,0.96), rgba(192,57,43,0.7), rgba(192,57,43,0.2))",
                  }}
                />
                <Trophy className="absolute right-6 top-6 size-14 text-white/20" />
                <div className="relative z-10 p-6">
                  <p className="text-xs font-semibold tracking-widest text-white/70">
                    BERTANDING JADI JUARA
                  </p>
                  <h3 className="font-display text-4xl font-bold tracking-wide text-white drop-shadow sm:text-5xl">
                    MAIN ONLINE
                  </h3>
                  <span className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white/20 px-5 py-2.5 font-display text-base font-bold tracking-wide text-white shadow-lg backdrop-blur transition-transform group-hover:translate-x-1">
                    <Wifi className="size-4" /> CARI LAWAN
                  </span>
                </div>
              </button>
            </div>

            {/* Kolom kanan: turnamen + meja terbuka */}
            <div className="flex flex-col gap-4">
              <GlassPanel palette={palette} className="p-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-white">Turnamen Harian</h2>
                  <Link to={playHref} aria-label="Ke lobi turnamen">
                    <ChevronRight className="size-5" style={{ color: O.gold }} />
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(playHref)}
                  className="mt-3 flex w-full items-center gap-3 rounded-xl p-3 text-left transition-transform hover:scale-[1.02]"
                  style={{ background: `linear-gradient(90deg, ${O.redLight}, ${O.redDark})` }}
                >
                  <Trophy className="size-8 shrink-0" style={{ color: O.gold }} />
                  <div className="min-w-0">
                    <div className="font-display text-lg font-bold leading-tight text-white">
                      Cari Turnamen
                    </div>
                    <div className="text-xs text-white/70">Raih poin bonus &amp; gelar juara</div>
                  </div>
                </button>
                <div className="mt-3 space-y-3">
                  {upcoming.length === 0 && (
                    <div className="rounded-xl bg-white/5 px-3 py-3 text-xs text-white/60">
                      Belum ada turnamen dibuka. Nantikan jadwal berikutnya di lobi.
                    </div>
                  )}
                  {upcoming.map((t) => (
                    <div key={t._id} className="rounded-xl bg-white p-3 shadow">
                      <div className="flex items-center justify-between">
                        <span
                          className="rounded px-2 py-0.5 font-display text-[10px] font-bold tracking-widest text-white"
                          style={{ background: O.blue }}
                        >
                          {t.type === "partner" ? "PARTNER 2V2" : "KLASIK 101"}
                        </span>
                        <span className="flex items-center gap-1 text-xs font-semibold text-slate-600">
                          <Users className="size-3.5" /> {t.maxPlayers} kursi
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[#0a2f5c]">
                          {t.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate(playHref)}
                          className="flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 font-display text-xs font-bold text-white transition-colors"
                          style={{ background: O.red }}
                        >
                          Gabung <ChevronRight className="size-3.5" />
                        </button>
                      </div>
                      {t.prizePool && (
                        <div className="mt-1.5 text-[11px] font-semibold text-slate-500">
                          Hadiah: {t.prizePool}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </GlassPanel>

              <GlassPanel palette={palette} className="p-4">
                <h2 className="font-display text-xl font-bold text-white">Meja Terbuka</h2>
                <ul className="mt-3 space-y-2">
                  {openRooms.length === 0 && (
                    <li className="rounded-xl bg-white/5 px-3 py-3 text-xs text-white/60">
                      Tidak ada meja menunggu. Buat meja sendiri di lobi.
                    </li>
                  )}
                  {openRooms.map((r) => (
                    <li
                      key={r._id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-white">
                          {r.title ?? `Meja ${r.code}`}
                        </div>
                        <div className="text-[11px] text-white/50">
                          {r.names.filter(Boolean).length}/{r.playerIds.length} pemain ·{" "}
                          {r.mode === "single" ? "1v3" : "2v2"}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(playHref)}
                        className="shrink-0 rounded-lg px-3 py-1.5 font-display text-xs font-bold text-white"
                        style={{ background: O.red }}
                      >
                        Gabung
                      </button>
                    </li>
                  ))}
                </ul>
              </GlassPanel>
            </div>
          </div>

          {/* ── CTA penutup ───────────────────────────────────────── */}
          <section
            className="relative overflow-hidden rounded-3xl px-6 py-8 shadow-2xl sm:px-10 sm:py-10"
            style={{ background: `linear-gradient(120deg, ${O.blueDark}, ${O.blue} 55%, ${O.redDark})` }}
          >
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="select-none font-display text-[4rem] font-black tracking-[0.25em] text-white/[0.05] sm:text-[6rem]">
                GAPLE
              </span>
            </div>
            <div className="relative flex flex-col items-start gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <Badge
                  className="mb-3 border-transparent font-display tracking-widest"
                  style={{ background: O.gold, color: O.blueDark }}
                >
                  GRATIS 100%
                </Badge>
                <h2 className="font-display text-3xl font-bold tracking-wide text-white sm:text-4xl">
                  DUDUK DI MEJA, KALAHKAN SEMUA
                </h2>
                <p className="mt-2 max-w-xl text-sm text-white/70">
                  {user?.name ? `Selamat datang kembali, ${user.name}. ` : ""}
                  Tiga bot siap menantang Anda 24/7, dan turnamen gratis menanti untuk menguji
                  strategi Anda.
                </p>
              </div>
              <Button
                size="lg"
                className="gap-2 font-display text-base font-bold tracking-wide"
                style={{ background: O.gold, color: O.blueDark }}
                onClick={() => navigate(playHref)}
              >
                {isAuthenticated ? "Masuk lobi" : "Daftar & main"} <ArrowRight className="size-4" />
              </Button>
            </div>
          </section>
        </main>

        {/* ── Footer ───────────────────────────────────────────── */}
        <footer className="border-t border-white/10 px-4 py-6 pb-safe">
          <div className="flex flex-col items-center justify-between gap-3 text-sm text-white/60 sm:flex-row">
            <div className="flex min-w-0 items-center gap-2 text-center sm:text-left">
              <OradoShield size={26} palette={palette} />
              <span className="font-display tracking-wide">
                {wordmark} METRO · DOMINO GAPLE 101
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              <Link to="/berita" className="hover:text-white">
                Berita
              </Link>
              <Link to={peringkatHref} className="hover:text-white">
                Peringkat
              </Link>
              <Link to={aturanHref} className="hover:text-white">
                Aturan
              </Link>
              {/* Audisi efek suara meja — dengarkan lalu pilih (tanpa login). */}
              <Link to="/efek-suara" className="hover:text-white">
                Suara Meja
              </Link>
            </div>
          </div>
        </footer>
      </div>

      <LandscapeHint />
    </div>
  );
}
