import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/convex/_generated/api";
import { useQuery } from "convex/react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  Clock,
  Crown,
  Gift,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Link, useNavigate } from "react-router";
import { useEffect } from "react";
import { DominoTile } from "@/lib/domino/DominoTile";
import { useDominoTheme } from "@/lib/domino/theme-context";
import { feltStyle, troughStyle, woodStyle } from "@/lib/domino/themes";
import { getLandingTheme, landingTarget } from "@/lib/domino/landing-themes";
import { ORADO_PALETTE } from "@/lib/domino/landing-palettes";
import LandingDashboard from "@/components/landing/LandingDashboard";
import { getSelectedLogoSrc } from "@/lib/branding";
import { playLandingJingleOnce } from "@/lib/landing-jingle";
import { FullscreenButton } from "@/components/FullscreenButton";
import { LandscapeHint } from "@/components/LandscapeHint";

const FEATURES = [
  {
    icon: Bot,
    title: "Lawan Bot 24/7",
    text: "Tiga bot dengan strategi wajar siap duduk di meja — tidak perlu menunggu pemain lain.",
  },
  {
    icon: ShieldCheck,
    title: "Aturan Klasik Otomatis",
    text: "Balak pembuka, beradu, pass palsu diblokir, dan Apollo dieksekusi sistem.",
  },
  {
    icon: Clock,
    title: "Ronde Cepat 30 Detik",
    text: "Timer giliran menjaga permainan hidup — lewat batas, tim lawan dapat +11 poin.",
  },
  {
    icon: Trophy,
    title: "Turnamen & Peringkat",
    text: "Pendaftaran gratis. Peringkat resmi hanya dihitung dari hasil turnamen.",
  },
];

/**
 * Landing page bawaan (tema "Klasik") — tampilan sebelumnya, tetap dipakai bila
 * admin belum memilih tema landing lain di menu Admin → Landing Page.
 */
function LandingKlasik() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const news = useQuery(api.news.latest, { limit: 2 });
  const brandLogo = getSelectedLogoSrc();
  // Contoh meja di hero memakai TEMA MEJA yang aktif (yang kini mengikuti tema web),
  // jadi rel kayu, beludru, nampan, dan batunya sama dengan meja asli.
  const tableTheme = useDominoTheme();
  const feltInk = tableTheme.feltInk ?? "rgba(255,255,255,0.7)";

  // Jingle pembuka: diputar satu kali saat pengunjung membuka tampilan awal.
  useEffect(() => {
    playLandingJingleOnce();
  }, []);

  // Tombol "main" mengarah ke mode utama (2v2 lawan bot). Halaman lobby tidak lagi
  // dipakai, jadi tamu langsung diarahkan ke login dengan `returnTo` meja tersebut.
  const playHref = landingTarget("/meja", isAuthenticated);

  return (
    <div className="min-h-dvh bg-background">
      {/* Navbar */}
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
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
            <span className="text-lg font-bold tracking-tight">Orado Metro</span>
          </div>
          <nav className="flex items-center gap-1">
            <FullscreenButton />
            <a href="#fitur" className="hidden rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground sm:block">
              Fitur
            </a>
            <a href="#aturan" className="hidden rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground sm:block">
              Aturan
            </a>
            <a href="#turnamen" className="hidden rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground sm:block">
              Turnamen
            </a>
            {/* Tinggi ≥40 px agar nyaman disentuh di HP. */}
            <Button variant="ghost" className="h-10 px-3 sm:h-9" asChild>
              <Link to="/berita">Berita</Link>
            </Button>
            <Button className="h-10 px-3 sm:h-9" onClick={() => navigate(playHref)}>
              {isAuthenticated ? "2v2 VS bot" : "Masuk & Main"}
            </Button>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0"
          style={{ background: "radial-gradient(90% 120% at 70% -10%, var(--felt) 0%, transparent 60%)" }}
        />
        <div className="relative mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:gap-10 sm:py-16 landscape-short:gap-5 landscape-short:py-7 landscape:grid-cols-[1.1fr_0.9fr] lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
          <div>
            <Badge variant="outline" className="mb-5 gap-1.5 border-gold/40 bg-gold/10 text-gold landscape-short:mb-3">
              <Sparkles className="size-3" /> Domino gaple 4 pemain · aturan resmi Indonesia
            </Badge>
            <h1 className="text-3xl font-bold leading-[1.1] tracking-tight sm:text-4xl lg:text-6xl">
              Meja domino klasik,{" "}
              <span className="text-primary">elegan</span> di genggaman Anda
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground landscape-short:mt-3 landscape-short:text-sm landscape-short:leading-6">
              Bermain domino gaple dengan aturan lengkap: balak pembuka wajib, beradu, habis dua ujung,
              Apollo, hingga penalti 30 detik. Duduk melawan bot atau daftar turnamen gratis dan
              tempati papan peringkat.
            </p>
            {/* Di HP tombol memenuhi lebar (mudah dijangkau jempol); di layar
                lebar kembali ke ukuran otomatis. */}
            <div className="mt-8 flex flex-wrap items-center gap-3 landscape-short:mt-4">
              <Button
                size="lg"
                className="h-12 flex-1 gap-2 sm:h-11 sm:flex-none"
                onClick={() => navigate(playHref)}
              >
                <Play className="size-4" /> 2v2 VS bot
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-12 flex-1 gap-2 sm:h-11 sm:flex-none"
                onClick={() => navigate("/berita")}
              >
                Baca berita <ArrowRight className="size-4" />
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-6 text-sm text-muted-foreground landscape-short:mt-4 landscape-short:gap-4">
              <div className="flex items-center gap-2">
                <Crown className="size-4 text-gold" /> Gratis 100%
              </div>
              <div className="flex items-center gap-2">
                <Bot className="size-4 text-primary" /> 3 bot pintar
              </div>
              <div className="flex items-center gap-2">
                <Gift className="size-4 text-primary" /> Turnamen gratis
              </div>
            </div>
          </div>

          {/* Hero visual: kartu meja mini */}
          <div className="relative hidden items-center justify-center landscape:flex lg:flex">
            <motion.div
              initial={{ opacity: 0, y: 24, rotate: -2 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="relative w-full max-w-sm rounded-3xl p-3 shadow-soft"
              style={woodStyle(tableTheme)}
            >
              {/* baut kuningan di empat sudut rel */}
              {["left-1.5 top-1.5", "right-1.5 top-1.5", "left-1.5 bottom-1.5", "right-1.5 bottom-1.5"].map(
                (pos) => (
                  <span
                    key={pos}
                    className={`absolute ${pos} z-10 size-2 rounded-full`}
                    style={{ background: tableTheme.bolt }}
                  />
                ),
              )}
              <div
                className="relative overflow-hidden rounded-[1.4rem] border border-black/40 px-4 py-4"
                style={{ ...feltStyle(tableTheme), color: feltInk }}
              >
                <div className="relative flex items-center justify-between text-[11px] uppercase tracking-wider">
                  <span style={{ opacity: 0.75 }}>Meja 042</span>
                  <span className="flex items-center gap-1 text-gold">
                    <Trophy className="size-3" /> 68 : 54
                  </span>
                </div>
                <div className="relative mt-3 flex justify-center gap-1 overflow-hidden rounded-xl bg-black/25 p-3">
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
                <div
                  className="relative mt-3 text-center text-[11px]"
                  style={{ opacity: 0.7 }}
                >
                  Giliran Anda — 3 batu tersisa
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Fitur */}
      <section id="fitur" className="mx-auto w-full max-w-6xl px-4 py-10 sm:py-16 landscape-short:py-8">
        <h2 className="text-center text-3xl font-bold tracking-tight">Semua yang Anda butuhkan di meja</h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-6 text-muted-foreground">
          Dibangun khusus untuk domino klasik gaya Indonesia — bukan port permainan kartu lain.
        </p>
        <div className="mt-8 grid gap-4 sm:mt-10 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08, duration: 0.4 }}
            >
              <Card className="h-full shadow-soft">
                <CardContent className="pt-6">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <f.icon className="size-5" />
                  </div>
                  <h3 className="mt-4 font-semibold">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{f.text}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Aturan */}
      <section id="aturan" className="border-y border-border/60 bg-card/50 py-10 sm:py-16 landscape-short:py-8">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 landscape-short:gap-5 landscape:grid-cols-2 lg:grid-cols-2">
          <div>
            <Badge variant="secondary" className="mb-4">Aturan Resmi</Badge>
            <h2 className="text-3xl font-bold tracking-tight">Dari balak kosong sampai Apollo</h2>
            <p className="mt-4 text-sm leading-7 text-muted-foreground">
              Sistem menerapkan peraturan lengkap: ronde dibuka balak wajib (0-0, lalu 1-1, dan
              seterusnya), shuffle diulang bila ada pemain memegang 5–6 balak, beradu dihakimi
              otomatis, dan skor 101 memenangkan set. Menang 101–0? Itu{" "}
              <b className="text-foreground">Apollo</b> — dua set sekaligus.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm">
              {[
                "Pass palsu diblokir — tombol lewat hanya aktif jika memang tak ada batu cocok.",
                "Habis dua ujung cocok: poin ganda. Habis balak sempurna: bonus +50.",
                "Tujuh balak / satu seri penuh: set langsung berakhir dengan skor 101.",
                "Penalti 30 detik: +11 poin untuk tim lawan.",
              ].map((t) => (
                <li key={t} className="flex gap-2.5 text-muted-foreground">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                  {t}
                </li>
              ))}
            </ul>
            <Button variant="outline" className="mt-7 gap-2" onClick={() => navigate(playHref)}>
              Coba di meja <ArrowRight className="size-4" />
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              { p: "101", t: "Poin memenangkan set" },
              { p: "30s", t: "Batas waktu per giliran" },
              { p: "×2", t: "Bonus habis dua ujung" },
              { p: "+50", t: "Bonus balak sempurna" },
            ].map((s) => (
              <Card key={s.t} className="shadow-soft">
                <CardContent className="pt-6 text-center">
                  <div className="text-3xl font-bold text-primary">{s.p}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{s.t}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Turnamen CTA */}
      <section id="turnamen" className="mx-auto w-full max-w-6xl px-4 py-10 sm:py-16 landscape-short:py-8">
        <div
          className="relative overflow-hidden rounded-3xl border border-border/60 p-6 shadow-soft sm:p-12"
          style={{ background: "radial-gradient(120% 160% at 20% 0%, var(--felt) 0%, var(--felt-deep) 75%)" }}
        >
          <div className="pointer-events-none absolute inset-0 rounded-3xl shadow-[inset_0_2px_30px_rgba(0,0,0,0.45)]" />
          <div className="relative flex flex-col items-start gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <Badge className="mb-3 border-gold/40 bg-gold/15 text-gold" variant="outline">
                <Trophy className="mr-1 size-3" /> Pendaftaran gratis
              </Badge>
              <h2 className="max-w-md text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Tempati papan peringkat turnamen
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-white/70">
                Peringkat hanya berlaku untuk turnamen. Daftar tanpa biaya, kumpulkan poin set,
                dan jadilah juara.
              </p>
            </div>
            <Button
              size="lg"
              className="h-12 w-full gap-2 bg-gold text-emerald-950 hover:bg-gold/90 sm:h-11 sm:w-auto"
              onClick={() => navigate(playHref)}
            >
              Lihat turnamen <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* Berita preview */}
      {news && news.length > 0 && (
        <section className="mx-auto w-full max-w-6xl px-4 pb-10 sm:pb-16 landscape-short:pb-8">
          <div className="mb-5 flex items-center justify-between gap-3 sm:mb-6">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Berita terbaru</h2>
            <Link to="/berita" className="text-sm text-primary hover:underline">
              Semua berita →
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {news.map((n) => (
              <Link key={n._id} to={`/berita/${n._id}`}>
                <Card className="h-full shadow-soft transition-transform hover:-translate-y-0.5">
                  <CardContent className="flex gap-4 pt-6">
                    <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted text-3xl">
                      {n.imageEmoji ?? "📰"}
                    </div>
                    <div>
                      <Badge variant="secondary" className="text-[10px]">{n.category}</Badge>
                      <h3 className="mt-1.5 font-semibold leading-snug">{n.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{n.summary}</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="border-t border-border/60 py-8 pb-safe sm:py-10">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-4 px-4 text-sm text-muted-foreground sm:flex-row sm:justify-end">
          <div className="flex gap-4">
            <Link to="/berita" className="hover:text-foreground">Berita</Link>
            <Link to="/auth?returnTo=%2Fperingkat" className="hover:text-foreground">Peringkat</Link>
            <Link to="/auth?returnTo=%2Faturan" className="hover:text-foreground">Aturan</Link>
            {/* Audisi efek suara meja: dengarkan & pilih suara (tanpa login). */}
            <Link to="/efek-suara" className="hover:text-foreground">Suara Meja</Link>
          </div>
        </div>
      </footer>

      <LandscapeHint />
    </div>
  );
}

/**
 * Halaman depan "/": tampilan ditentukan tema landing page pilihan admin
 * (`layout`): "klasik" = tampilan lama (bawaan), "dashboard" = keluarga
 * Orado Arena & varian warnanya.
 *
 * Tampilan awal TIDAK memakai tema bawaan: selama pilihan admin belum diketahui
 * (query pengaturan masih dimuat) halaman hanya menampilkan latar polos, sehingga
 * yang tampil pertama kali selalu tema pilihan admin — bukan tema default sekejap.
 */
export default function Landing() {
  const appearance = useQuery(api.settings.getSiteAppearance, {});
  if (appearance === undefined) {
    return <div className="min-h-dvh bg-background" aria-busy="true" />;
  }
  const theme = getLandingTheme(appearance.landing);
  if (theme.layout === "dashboard") {
    return (
      <LandingDashboard
        palette={theme.palette ?? ORADO_PALETTE}
        wordmark={theme.wordmark}
      />
    );
  }
  return <LandingKlasik />;
}
