import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowRight,
  Bot,
  CalendarDays,
  Gift,
  Globe,
  Newspaper,
  Play,
  Trophy,
  Users,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { useState } from "react";
import {
  DEFAULT_SITE_THEME_ID,
  getSiteTheme,
  siteHeroStyle,
} from "@/lib/domino/site-themes";

const CATEGORY_EMOJI: Record<string, string> = {
  Turnamen: "🏆",
  Event: "🎉",
  Pengumuman: "📢",
  Tips: "💡",
};

export default function Lobby() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const tournaments = useQuery(api.tournaments.listPublic, {});
  const news = useQuery(api.news.latest, { limit: 3 });
  const myRegs = useQuery(api.tournaments.myRegistrations, {});
  const allRegs = useQuery(api.admin.registrationsWithNames, {});
  const stats = useQuery(api.stats.current, {});
  const siteAppearance = useQuery(api.settings.getSiteAppearance, {});
  const register = useMutation(api.tournaments.register);
  const unregister = useMutation(api.tournaments.unregister);
  const [busy, setBusy] = useState<string | null>(null);

  const displayName = user?.name ?? "Pemain";
  const siteTheme = getSiteTheme(siteAppearance?.theme ?? DEFAULT_SITE_THEME_ID);

  const handleRegister = async (id: string) => {
    setBusy(id);
    try {
      await register({ tournamentId: id as never });
      toast.success("Pendaftaran berhasil — gratis!");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mendaftar");
    } finally {
      setBusy(null);
    }
  };

  const handleUnregister = async (id: string) => {
    setBusy(id);
    try {
      await unregister({ tournamentId: id as never });
      toast.success("Pendaftaran dibatalkan");
    } catch {
      toast.error("Gagal membatalkan");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="relative min-h-screen bg-background">
      {/* Cahaya latar sesuai tema lobby */}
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
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground text-xs font-black">
              DK
            </span>
            <span className="font-semibold tracking-tight">Orado Metro</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/berita">Berita</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/peringkat">Peringkat</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/aturan">Aturan</Link>
            </Button>
            {user?.role === "admin" && (
              <Button variant="ghost" size="sm" asChild>
                <Link to="/admin">Admin</Link>
              </Button>
            )}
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
        {/* Hero lobby */}
        <section className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div
            className="relative overflow-hidden rounded-3xl border border-emerald-950/60 p-8 shadow-soft"
            style={siteHeroStyle(siteTheme)}
          >
            <div className="pointer-events-none absolute inset-0 rounded-3xl shadow-[inset_0_2px_30px_rgba(0,0,0,0.45)]" />
            <Badge
              className="mb-4 bg-black/20"
              variant="outline"
              style={{ borderColor: siteTheme.accent, color: siteTheme.accent }}
            >
              <Sparkles className="mr-1 size-3" /> Gaple · 3 mode: 2v2, Single, Online
            </Badge>
            <h1 className="max-w-md text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Selamat datang di meja, {displayName}
            </h1>
            <p className="mt-3 max-w-md text-sm leading-6 text-white/70">
              Domino klasik dengan aturan lengkap: balak pembuka, beradu, Apollo, dan penalti 30 detik.
              Main 2v2, coba mode <b className="text-gold">Single</b> 4 pemain bebas (pertama capai 101),
              lawan bot atau bergabung dengan pemain lain secara online.
            </p>
            <Tabs defaultValue="bot" className="mt-6 w-full max-w-md">
              <TabsList className="grid w-full grid-cols-3 bg-black/30">
                <TabsTrigger value="bot" className="gap-1.5 data-[state=active]:bg-gold data-[state=active]:text-emerald-950">
                  <Bot className="size-4" /> vs Bot <span className="text-xs font-normal text-emerald-950/70">(2v2)</span>
                </TabsTrigger>
                <TabsTrigger value="single" className="gap-1.5 data-[state=active]:bg-gold data-[state=active]:text-emerald-950">
                  <Trophy className="size-4" /> vs Bot <span className="text-xs font-normal text-emerald-950/70">(1v3)</span>
                </TabsTrigger>
                <TabsTrigger value="online" className="gap-1.5 data-[state=active]:bg-gold data-[state=active]:text-emerald-950">
                  <Globe className="size-4" /> Online
                </TabsTrigger>
              </TabsList>
              <TabsContent value="bot" className="mt-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="lg" className="gap-2 text-emerald-950 hover:brightness-95"
                    style={{ background: siteTheme.accent }} onClick={() => navigate("/meja")}>
                    <Play className="size-4" /> Main melawan bot
                  </Button>
                  <span className="text-xs text-white/60">Anda + 1 bot partner · melawan 3 bot (2v2)</span>
                </div>
              </TabsContent>
              <TabsContent value="single" className="mt-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="lg" className="gap-2 text-emerald-950 hover:brightness-95"
                    style={{ background: siteTheme.accent }} onClick={() => navigate("/single")}>
                    <Trophy className="size-4" /> Main mode Single
                  </Button>
                  <span className="text-xs text-white/60">4 pemain bebas (FFA) vs bot · pertama capai 101</span>
                </div>
              </TabsContent>
              <TabsContent value="online" className="mt-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="lg" className="gap-2 text-emerald-950 hover:brightness-95"
                    style={{ background: siteTheme.accent }} onClick={() => navigate("/latihan-online")}>
                    <Users className="size-4" /> Latihan dengan pemain lain
                  </Button>
                  <span className="text-xs text-white/60">Pilih ruang buatan admin · slot kosong jadi bot</span>
                </div>
              </TabsContent>
            </Tabs>
            <Button size="lg" variant="outline" className="mt-4 border-white/25 bg-white/10 text-white hover:bg-white/20" asChild>
              <Link to="/aturan">
                Pelajari aturan <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>

          {/* Kartu statistik pemain */}
          <Card className="shadow-soft">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Statistik Anda</h2>
                <Badge variant="secondary" className="text-[10px]">
                  Peringkat hanya di turnamen
                </Badge>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {[
                  { label: "Ronde menang", value: stats?.roundsWon ?? 0 },
                  { label: "Ronde kalah", value: stats?.roundsLost ?? 0 },
                  { label: "Set menang", value: stats?.setsWon ?? 0 },
                  { label: "Apollo", value: stats?.apolloCount ?? 0 },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl border border-border/60 bg-muted/40 p-3 text-center">
                    <div className="text-2xl font-bold">{s.value}</div>
                    <div className="text-[11px] text-muted-foreground">{s.label}</div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs leading-5 text-muted-foreground">
                Hasil lawan bot tidak mengubah peringkat. Daftar turnamen gratis untuk masuk papan peringkat.
              </p>
            </CardContent>
          </Card>
        </section>

        {/* Turnamen */}
        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <Trophy className="size-5 text-gold" /> Turnamen Aktif
            </h2>
            <Link to="/peringkat" className="text-sm text-primary hover:underline">
              Lihat peringkat →
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {tournaments === undefined && (
              <p className="text-sm text-muted-foreground">Memuat turnamen…</p>
            )}
            {tournaments?.length === 0 && (
              <p className="text-sm text-muted-foreground">Belum ada turnamen aktif.</p>
            )}
            {tournaments?.map((t) => {
              const registered = myRegs?.some((r) => r.tournamentId === t._id);
              const count = allRegs?.filter((r) => r.tournamentId === t._id).length ?? 0;
              const full = count >= t.maxPlayers;
              return (
                <Card key={t._id} className="flex flex-col shadow-soft">
                  <CardContent className="flex flex-1 flex-col pt-6">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold leading-tight">{t.name}</h3>
                      <Badge variant={t.status === "open" ? "secondary" : "outline"} className="shrink-0 text-[10px]">
                        {t.status === "open" ? "Dibuka" : t.status === "ongoing" ? "Berlangsung" : "Selesai"}
                      </Badge>
                    </div>
                    <p className="mt-2 flex-1 text-xs leading-5 text-muted-foreground">{t.description}</p>
                    <div className="mt-4 space-y-1.5 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <Gift className="size-3.5 text-gold" /> Hadiah: <b className="text-foreground">{t.prizePool}</b>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <CalendarDays className="size-3.5" />
                        {new Date(t.startsAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users className="size-3.5" /> {count}/{t.maxPlayers} pemain
                      </div>
                    </div>
                    <Button
                      className="mt-4 w-full"
                      variant={registered ? "outline" : "default"}
                      disabled={busy === t._id || full}
                      onClick={() => (registered ? handleUnregister(t._id) : handleRegister(t._id))}
                    >
                      {registered ? "Batal daftar" : full ? "Kuota penuh" : "Daftar gratis"}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Berita */}
        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <Newspaper className="size-5 text-primary" /> Berita Terbaru
            </h2>
            <Link to="/berita" className="text-sm text-primary hover:underline">
              Semua berita →
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {news === undefined && <p className="text-sm text-muted-foreground">Memuat berita…</p>}
            {news?.length === 0 && (
              <p className="text-sm text-muted-foreground">Belum ada berita.</p>
            )}
            {news?.map((n) => (
              <Link key={n._id} to={`/berita/${n._id}`}>
                <Card className="h-full shadow-soft transition-transform hover:-translate-y-0.5">
                  <CardContent className="pt-6">
                    <div className="text-2xl">{n.imageEmoji ?? CATEGORY_EMOJI[n.category] ?? "📰"}</div>
                    <Badge variant="secondary" className="mt-3 text-[10px]">{n.category}</Badge>
                    <h3 className="mt-2 font-semibold leading-snug">{n.title}</h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted-foreground">{n.summary}</p>
                    <p className="mt-3 text-[11px] text-muted-foreground/70">
                      {new Date(n.publishedAt ?? n.createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "long" })}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>

        {/* Info footer */}
        <section className="mt-12 rounded-2xl border border-border/60 bg-card/60 p-6 text-center">
          <ShieldCheck className="mx-auto size-6 text-primary" />
          <h3 className="mt-2 font-semibold">Aturan klasik ditegakkan otomatis</h3>
          <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">
            Balak pembuka wajib, 5–6 balak otomatis di-shuffle ulang, pass palsu diblokir, dan penalti 30 detik
            (+11 poin) diberlakukan sistem. Pendaftaran turnamen selalu gratis.
          </p>
        </section>
      </main>
    </div>
  );
}
