import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowRight,
  Bot,
  CalendarDays,
  Crown,
  Gift,
  Globe,
  Newspaper,
  Play,
  Trophy,
  Users,
  UserPlus,
  UserCheck,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { useState } from "react";
import { registrationClosesAt } from "@/lib/domino/tournament-timeline";
import {
  DEFAULT_SITE_THEME_ID,
  getSiteTheme,
  siteHeroStyle,
} from "@/lib/domino/site-themes";
import {
  DEFAULT_LANDING_THEME_ID,
  getLandingTheme,
} from "@/lib/domino/landing-themes";
import { LandingThemeSurface } from "@/components/landing/LandingThemeSurface";
import { getSelectedLogoSrc } from "@/lib/branding";
import { DominoTile } from "@/lib/domino/DominoTile";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AvatarPicker } from "@/components/AvatarPicker";
import { FullscreenButton } from "@/components/FullscreenButton";
import { LandscapeHint } from "@/components/LandscapeHint";
import { cn } from "@/lib/utils";

/**
 * CATATAN: halaman ini TIDAK lagi dipakai dalam alur aplikasi — semua tautan
 * "ke lobby" sudah diarahkan ke beranda/landing `"/"`. File ini sengaja
 * dipertahankan (beserta rutenya) agar bisa dibuka langsung bila diperlukan.
 */
const CATEGORY_EMOJI: Record<string, string> = {
  Turnamen: "🏆",
  Event: "🎉",
  Pengumuman: "📢",
  Tips: "💡",
};

export default function Lobby() {
  const { user, signOut } = useAuth();
  // Logo terpilih — sama dengan tampilan halaman utama (landing).
  const brandLogo = getSelectedLogoSrc();
  const navigate = useNavigate();
  const tournaments = useQuery(api.tournaments.listPublic, {});
  const news = useQuery(api.news.latest, { limit: 3 });
  const myRegs = useQuery(api.tournaments.myRegistrations, {});
  const allRegs = useQuery(api.admin.registrationsWithNames, {});
  const stats = useQuery(api.stats.current, {});
  const siteAppearance = useQuery(api.settings.getSiteAppearance, {});
  const register = useMutation(api.tournaments.register);
  const unregister = useMutation(api.tournaments.unregister);
  const enterTournament = useMutation(api.tournaments.enterTournament);

  // ── Tim turnamen partner (2v2) ──────────────────────────────────────
  const myTeam = useQuery(api.teams.myTeam, {});
  const pendingInvites = useQuery(api.teams.pendingInvites, {});
  const sentInvites = useQuery(
    api.teams.sentInvites,
    myTeam ? { teamId: myTeam._id } : "skip",
  );
  const createTeam = useMutation(api.teams.create);
  const sendInvite = useMutation(api.teams.invite);
  const respondInvite = useMutation(api.teams.respond);
  const cancelInvite = useMutation(api.teams.cancelInvite);
  const leaveTeam = useMutation(api.teams.leave);
  const disbandTeam = useMutation(api.teams.disband);

  const [busy, setBusy] = useState<string | null>(null);
  const [teamName, setTeamName] = useState("");
  const [inviteUsername, setInviteUsername] = useState("");
  const [teamBusy, setTeamBusy] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);

  const displayName = user?.name ?? "Pemain";
  const siteTheme = getSiteTheme(siteAppearance?.theme ?? DEFAULT_SITE_THEME_ID);
  // Tema landing page juga berlaku di lobby: aksen, hero, latar, dan panel ikut tema ini.
  const landingTheme = getLandingTheme(siteAppearance?.landing ?? DEFAULT_LANDING_THEME_ID);
  const accent = landingTheme.accent ?? siteTheme.accent;
  const heroStyle = landingTheme.heroBg ? { background: landingTheme.heroBg } : siteHeroStyle(siteTheme);
  const inviteTarget = useQuery(
    api.teams.lookup,
    inviteUsername.trim() ? { username: inviteUsername } : "skip",
  );

  const handleCreateTeam = async () => {
    setTeamBusy(true);
    try {
      await createTeam({
        name: teamName,
        username: inviteUsername.trim() || undefined,
      });
      toast.success(
        inviteUsername.trim()
          ? `Tim “${teamName.trim()}” dibuat — undangan terkirim`
          : `Tim “${teamName.trim()}” dibuat. Anda kaptennya.`,
      );
      setTeamName("");
      setInviteUsername("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal membuat tim");
    } finally {
      setTeamBusy(false);
    }
  };

  const handleSendInvite = async () => {
    if (!myTeam) return;
    setTeamBusy(true);
    try {
      await sendInvite({ teamId: myTeam._id, username: inviteUsername });
      toast.success(`Undangan terkirim ke ${inviteUsername.trim()}`);
      setInviteUsername("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengundang");
    } finally {
      setTeamBusy(false);
    }
  };

  const handleRespond = async (inviteId: string, accept: boolean) => {
    setTeamBusy(true);
    try {
      await respondInvite({ inviteId: inviteId as never, accept });
      toast.success(accept ? "Anda bergabung ke tim" : "Undangan ditolak");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memproses undangan");
    } finally {
      setTeamBusy(false);
    }
  };

  const handleCancelInvite = async (inviteId: string) => {
    setTeamBusy(true);
    try {
      await cancelInvite({ inviteId: inviteId as never });
      toast.success("Undangan dibatalkan");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal membatalkan");
    } finally {
      setTeamBusy(false);
    }
  };

  const handleLeaveTeam = async () => {
    if (!myTeam) return;
    setTeamBusy(true);
    try {
      await leaveTeam({ teamId: myTeam._id });
      toast.success("Anda keluar dari tim");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal keluar tim");
    } finally {
      setTeamBusy(false);
    }
  };

  const handleDisband = async () => {
    if (!myTeam) return;
    setTeamBusy(true);
    try {
      await disbandTeam({ teamId: myTeam._id });
      toast.success("Tim dibubarkan");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal membubarkan tim");
    } finally {
      setTeamBusy(false);
    }
  };

  // Pratinjau hasil pencarian username untuk form undangan.
  const invitePreview = !inviteUsername.trim() ? null : inviteTarget === undefined ? (
    <p className="text-[11px] text-muted-foreground">Memeriksa username…</p>
  ) : inviteTarget === null ? (
    <p className="text-[11px] text-destructive">Username tidak ditemukan.</p>
  ) : inviteTarget.teamId ? (
    <p className="text-[11px] text-muted-foreground">
      {inviteTarget.username} sudah bergabung dengan “{inviteTarget.teamName}”.
    </p>
  ) : (
    <p className="text-[11px] text-primary">
      ✓ {inviteTarget.name ?? inviteTarget.username} (@{inviteTarget.username})
    </p>
  );

  const handleRegister = async (id: string, partner = false) => {
    setBusy(id);
    try {
      await register({ tournamentId: id as never });
      toast.success(
        partner
          ? "Tim berhasil didaftarkan — gratis!"
          : "Pendaftaran berhasil — gratis!",
      );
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

  /** Masuk ke meja turnamen yang sedang berlangsung (auto-buat meja bila perlu). */
  const handleEnterTournament = async (id: string) => {
    setBusy(id);
    try {
      const code = await enterTournament({ tournamentId: id as never });
      navigate(`/latihan-online?kode=${code}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal masuk meja turnamen");
      setBusy(null);
    }
  };

  return (
    <LandingThemeSurface landingId={siteAppearance?.landing}>
    <div
      className={cn(
        "relative min-h-dvh bg-background",
        landingTheme.pageBg && "overflow-x-clip",
      )}
    >
      {/* Pita merah diagonal kiri & kanan (tema landing bergaya arena) */}
      {landingTheme.band && (
        <>
          <div
            className="pointer-events-none absolute -left-20 top-0 h-full w-32 rotate-6 opacity-80"
            style={{ background: landingTheme.band }}
          />
          <div
            className="pointer-events-none absolute -right-20 top-0 h-full w-32 -rotate-6 opacity-80"
            style={{ background: landingTheme.band }}
          />
        </>
      )}
      {/* Latar halaman dari tema landing (mis. beludru Orado) */}
      {landingTheme.pageBg && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: landingTheme.pageBg }}
        />
      )}
      {/* Cahaya latar sesuai tema lobby */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72"
        style={{
          background: `radial-gradient(60% 100% at 50% 0%, ${landingTheme.glow ?? siteTheme.glow} 0%, transparent 70%)`,
        }}
      />
      {/* Isi halaman di atas lapisan latar */}
      <div className="relative z-10">
      {/* Topbar */}
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 pt-safe backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
          <Link to="/" className="flex min-w-0 items-center gap-2">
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
            <span className="truncate font-semibold tracking-tight">Orado Metro</span>
          </Link>
          {/* Di HP navigasi melipat ke baris berikutnya agar tidak terpotong. */}
          <nav className="flex flex-wrap items-center justify-end gap-1 text-sm">
            <FullscreenButton className="size-10" />
            <Button variant="ghost" className="h-10 px-3 sm:h-9" asChild>
              <Link to="/prediksi" className="gap-1.5">
                <Target className="size-4" /> Prediksi
              </Link>
            </Button>
            <Button variant="ghost" className="h-10 px-3 sm:h-9" asChild>
              <Link to="/berita">Berita</Link>
            </Button>
            <Button variant="ghost" className="h-10 px-3 sm:h-9" asChild>
              <Link to="/peringkat">Peringkat</Link>
            </Button>
            <Button variant="ghost" className="h-10 px-3 sm:h-9" asChild>
              <Link to="/aturan">Aturan</Link>
            </Button>
            {user?.role === "admin" && (
              <Button variant="ghost" className="h-10 px-3 sm:h-9" asChild>
                <Link to="/admin">Admin</Link>
              </Button>
            )}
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

      <AvatarPicker
        open={avatarOpen}
        onOpenChange={setAvatarOpen}
        current={user?.image ?? null}
      />

      <main className="mx-auto w-full max-w-6xl px-4 pb-16 landscape-short:pb-8">
        {/* Hero lobby */}
        <section className="mt-8 grid gap-6 landscape-short:mt-4 landscape-short:gap-4 landscape:grid-cols-[1.6fr_1fr] lg:grid-cols-[1.6fr_1fr]">
          <div
            className="relative overflow-hidden rounded-3xl border border-emerald-950/60 p-8 shadow-soft landscape-short:p-5"
            style={heroStyle}
          >
            <div className="pointer-events-none absolute inset-0 rounded-3xl shadow-[inset_0_2px_30px_rgba(0,0,0,0.45)]" />
            <Badge
              className="mb-4 bg-black/20"
              variant="outline"
              style={{ borderColor: accent, color: accent }}
            >
              <Sparkles className="mr-1 size-3" /> Gaple · 3 mode: 2v2, 1v3, Multiplayer
            </Badge>
            <div className="mt-6 flex items-center gap-4 landscape-short:mt-3">
              <button
                type="button"
                onClick={() => setAvatarOpen(true)}
                title="Ganti foto profil"
                className="group relative shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                <Avatar className="size-14 rounded-full ring-2 ring-white/20 transition group-hover:ring-gold landscape-short:size-10">
                  <AvatarImage src={user?.image ?? undefined} alt={displayName} className="object-cover" />
                  <AvatarFallback className="bg-gold/20 text-lg font-bold text-gold">
                    {displayName.trim().slice(0, 1).toUpperCase() || "P"}
                  </AvatarFallback>
                </Avatar>
                <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-gold px-1.5 py-0.5 text-[8px] font-bold text-black opacity-0 transition group-hover:opacity-100">
                  GANTI
                </span>
              </button>
              <h1 className="max-w-md text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Selamat datang di meja, {displayName}
              </h1>
            </div>
            <p className="mt-3 max-w-md text-sm leading-6 text-white/70">
              Domino klasik dengan aturan lengkap: balak pembuka, beradu, Apollo, dan penalti 30 detik.
              Main 2v2, coba mode <b className="text-gold">1v3</b> 4 pemain bebas (pertama capai 101),
              lawan bot atau bergabung dengan pemain lain secara online.
            </p>
            <Tabs defaultValue="bot" className="mt-6 w-full max-w-md landscape-short:mt-4">
              <TabsList className="grid w-full grid-cols-3 bg-black/30">
                <TabsTrigger value="bot" className="gap-1.5 data-[state=active]:bg-gold data-[state=active]:text-emerald-950">
                  <Bot className="size-4" /> 2v2 vs Bot
                </TabsTrigger>
                <TabsTrigger value="single" className="gap-1.5 data-[state=active]:bg-gold data-[state=active]:text-emerald-950">
                  <Trophy className="size-4" /> 1v3 vs Bot
                </TabsTrigger>
                <TabsTrigger value="online" className="gap-1.5 data-[state=active]:bg-gold data-[state=active]:text-emerald-950">
                  <Globe className="size-4" /> Multiplayer
                </TabsTrigger>
              </TabsList>
              <TabsContent value="bot" className="mt-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="lg" className="gap-2 text-emerald-950 hover:brightness-95"
                    style={{ background: accent }} onClick={() => navigate("/meja")}>
                    <Play className="size-4" /> Main melawan bot
                  </Button>
                  <span className="text-xs text-white/60">Anda + 1 bot partner · melawan 2 bot (2v2)</span>
                </div>
              </TabsContent>
              <TabsContent value="single" className="mt-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="lg" className="gap-2 text-emerald-950 hover:brightness-95"
                    style={{ background: accent }} onClick={() => navigate("/single")}>
                    <Trophy className="size-4" /> Main mode 1v3
                  </Button>
                  <span className="text-xs text-white/60">4 pemain bebas (FFA) vs bot · pertama capai 101</span>
                </div>
              </TabsContent>
              <TabsContent value="online" className="mt-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="lg" className="gap-2 text-emerald-950 hover:brightness-95"
                    style={{ background: accent }} onClick={() => navigate("/latihan-online")}>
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

        {/* ── Menu Prediksi (terpisah dari meja permainan) ── */}
        <section className="mt-10 landscape-short:mt-6">
          <Card className="overflow-hidden shadow-soft">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-6">
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                  <Target className="size-6" />
                </span>
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                    Menu Prediksi
                  </h2>
                  <p className="mt-1 max-w-xl text-xs leading-5 text-muted-foreground">
                    Alat bantu terpisah dari meja: masukkan batu Anda, tekan <b>Prediksi</b>, lalu
                    catat batu yang dikeluarkan (termasuk batu Anda sendiri) dan <b>momen lawan pas</b> langkah demi langkah —
                    logika eliminasi angka, analisis pas, dominasi balak, dan pola buangan
                    memperkirakan batu tiap pemain. Untuk meja <b>1v3</b> maupun <b>2v2</b>.
                    Input cukup 2 angka per batu (00 = 0:0, 12 = 1:2).
                  </p>
                </div>
              </div>
              <Button size="lg" className="gap-2" asChild>
                <Link to="/prediksi">
                  Buka menu prediksi <ArrowRight className="size-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </section>

        {/* ── Tim Turnamen Partner (2v2) ── */}
        <section className="mt-10 landscape-short:mt-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <Users className="size-5 text-primary" /> Tim Turnamen Partner
            </h2>
            <Badge variant="secondary" className="text-[10px]">
              Turnamen 2v2 · kapten yang mendaftarkan
            </Badge>
          </div>

          {/* Undangan tim masuk */}
          {pendingInvites && pendingInvites.length > 0 && (
            <Card className="mb-4 border-gold/40 shadow-soft">
              <CardContent className="pt-6">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <UserCheck className="size-4 text-gold" /> Undangan tim masuk
                </h3>
                <div className="mt-3 space-y-2">
                  {pendingInvites.map((inv) => (
                    <div
                      key={inv._id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/40 px-3 py-2"
                    >
                      <div className="text-sm">
                        <span className="font-semibold">{inv.teamName}</span>
                        <span className="text-muted-foreground"> — diundang oleh </span>
                        {inv.inviterName}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          disabled={teamBusy}
                          onClick={() => handleRespond(inv._id, true)}
                        >
                          <UserCheck className="size-3.5" /> Gabung
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={teamBusy}
                          onClick={() => handleRespond(inv._id, false)}
                        >
                          <X className="size-3.5" /> Tolak
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {myTeam === undefined ? (
            <p className="text-sm text-muted-foreground">Memuat tim…</p>
          ) : !myTeam ? (
            /* ── Form buat tim: Nama Tim + invite username ── */
            <Card className="shadow-soft">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2">
                  <UserPlus className="size-5 text-primary" />
                  <h3 className="font-semibold">Buat tim baru</h3>
                </div>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  Untuk turnamen <b className="text-foreground">Partner 2v2</b> Anda perlu tim
                  beranggotakan 2 orang. Pembuat tim otomatis menjadi
                  <b className="text-foreground"> Kapten</b> — satu-satunya yang berwenang
                  mendaftarkan tim ke turnamen partner.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="team-name">Nama Tim</Label>
                    <Input
                      id="team-name"
                      className="mt-1.5"
                      placeholder="Mis. Balak Malam"
                      maxLength={40}
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="team-invite">Invite user lain (username)</Label>
                    <Input
                      id="team-invite"
                      className="mt-1.5"
                      placeholder="username"
                      autoComplete="off"
                      value={inviteUsername}
                      onChange={(e) => setInviteUsername(e.target.value)}
                    />
                    <div className="mt-1 min-h-4">{invitePreview}</div>
                  </div>
                </div>
                <Button
                  className="mt-4 gap-2"
                  disabled={!teamName.trim() || teamBusy}
                  onClick={handleCreateTeam}
                >
                  <UserPlus className="size-4" /> Buat tim & undang
                </Button>
              </CardContent>
            </Card>
          ) : (
            /* ── Detail tim saya ── */
            <Card className="shadow-soft">
              <CardContent className="pt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="size-5 text-primary" />
                    <h3 className="font-semibold">{myTeam.name}</h3>
                    {myTeam.isCaptain && (
                      <Badge className="gap-1 text-[10px]">
                        <Crown className="size-3" /> Kapten
                      </Badge>
                    )}
                  </div>
                  <Badge variant="secondary" className="text-[10px]">
                    {myTeam.memberCount}/2 anggota
                  </Badge>
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {myTeam.members.map((m) => (
                    <div
                      key={m._id}
                      className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/40 px-3 py-2"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                        {m.isCaptain ? <Crown className="size-4" /> : <Users className="size-4" />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">
                          {m.name ?? m.username ?? "Pemain"}
                        </div>
                        <div className="truncate text-[11px] text-muted-foreground">
                          @{m.username ?? "-"}
                        </div>
                      </div>
                    </div>
                  ))}
                  {Array.from({ length: Math.max(0, 2 - myTeam.memberCount) }).map((_, i) => (
                    <div
                      key={`slot-${i}`}
                      className="flex items-center justify-center rounded-xl border border-dashed border-border px-3 py-2 text-xs text-muted-foreground"
                    >
                      Slot kosong
                    </div>
                  ))}
                </div>

                {/* Undang sisa slot (hanya kapten) */}
                {myTeam.isCaptain && !myTeam.full && (
                  <div className="mt-4 rounded-xl border border-border/60 p-3">
                    <p className="text-xs text-muted-foreground">
                      Undang pemain lain berdasarkan username untuk melengkapi tim.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Input
                        placeholder="username"
                        autoComplete="off"
                        className="h-9 max-w-[240px] flex-1"
                        value={inviteUsername}
                        onChange={(e) => setInviteUsername(e.target.value)}
                      />
                      <Button
                        size="sm"
                        className="h-9 gap-1.5"
                        disabled={!inviteUsername.trim() || teamBusy}
                        onClick={handleSendInvite}
                      >
                        <UserPlus className="size-3.5" /> Kirim undangan
                      </Button>
                    </div>
                    <div className="mt-1 min-h-4">{invitePreview}</div>
                  </div>
                )}

                {/* Undangan keluar yang menunggu jawaban */}
                {myTeam.isCaptain && sentInvites && sentInvites.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-semibold">Undangan menunggu jawaban</p>
                    <div className="mt-2 space-y-1.5">
                      {sentInvites.map((s) => (
                        <div
                          key={s._id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border/60 px-3 py-1.5 text-xs"
                        >
                          <span className="truncate">@{s.username ?? s.name}</span>
                          <button
                            className="shrink-0 text-muted-foreground hover:text-destructive disabled:opacity-50"
                            disabled={teamBusy}
                            onClick={() => handleCancelInvite(s._id)}
                          >
                            Batalkan
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!myTeam.full && !myTeam.isCaptain && (
                  <p className="mt-4 text-xs text-gold">
                    Tim belum lengkap — menunggu kapten mengundang pemain lain.
                  </p>
                )}

                <div className="mt-5 flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={teamBusy}
                    onClick={handleLeaveTeam}
                  >
                    {myTeam.isCaptain ? "Bubarkan tim" : "Keluar tim"}
                  </Button>
                  {myTeam.isCaptain && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      disabled={teamBusy}
                      onClick={handleDisband}
                    >
                      Hapus tim permanen
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </section>

        {/* Turnamen */}
        <section className="mt-10 landscape-short:mt-6">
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
              const isPartner = t.type === "partner";
              const registered = myRegs?.some((r) => r.tournamentId === t._id);
              const regs = allRegs?.filter((r) => r.tournamentId === t._id) ?? [];
              const bots = t.bots ?? 0;
              // Turnamen partner dihitung per tim, bukan per pemain.
              const count =
                (isPartner
                  ? new Set(regs.map((r) => r.teamId ?? r.userId)).size
                  : regs.length) + bots;
              const full = count >= t.maxPlayers;
              const isCaptain = myTeam?.isCaptain ?? false;
              const teamReady = myTeam != null && isCaptain && myTeam.memberCount >= 2;

              const regClosed = Date.now() >= registrationClosesAt(t.startsAt);
              let label: string;
              let hint: string | null = null;
              let disabled: boolean;
              let onClick: () => void;
              let label2: string | null = null;
              let onClick2: (() => void) | null = null;
              let disabled2 = false;
              if (t.status === "completed") {
                label = "Turnamen selesai";
                disabled = true;
                onClick = () => {};
              } else if (t.status === "cancelled") {
                // Otomatis dibatalkan saat tutup pendaftaran: kuota kurang.
                label = "Turnamen Dibatalkan";
                disabled = true;
                onClick = () => {};
                hint = "Kuota peserta (user/bot) tidak mencukupi saat pendaftaran ditutup — 5 menit sebelum jadwal mulai.";
              } else if (t.status === "ongoing") {
                // Turnamen berjalan — peserta masuk ke meja hasil pembagian bagan.
                if (registered) {
                  label = busy === t._id ? "Membuka meja…" : "Masuk Ke Pertandingan";
                  disabled = busy === t._id;
                  onClick = () => handleEnterTournament(t._id);
                  hint = "Turnamen sedang berlangsung — Anda akan masuk ke meja pertandingan.";
                } else {
                  label = "Bukan peserta";
                  disabled = true;
                  onClick = () => {};
                  hint = "Anda tidak terdaftar di turnamen ini — pendaftaran sudah ditutup.";
                }
              } else if (registered) {
                // Masih "open": pra-bagan → ruang tunggu (seluruh peserta & bot);
                // sesudah bagan dibagi (T-5 menit) → langsung ke meja pertandingan.
                const bracketReady = (t.bracket?.length ?? 0) > 0;
                label =
                  busy === t._id
                    ? "Membuka meja…"
                    : bracketReady
                      ? "Masuk Ke Pertandingan"
                      : "Masuk Ruang Tunggu";
                disabled = busy === t._id;
                onClick = bracketReady
                  ? () => handleEnterTournament(t._id)
                  : () => navigate(`/turnamen/${t._id}`);
                hint = bracketReady
                  ? "Bagan sudah dibagi — masuk ke meja pertandingan Anda."
                  : "Anda terdaftar — masuk ruang tunggu untuk melihat seluruh peserta & bagan.";
                if (!isPartner || isCaptain) {
                  label2 = isPartner ? "Batalkan pendaftaran tim" : "Batal daftar";
                  disabled2 = busy === t._id || regClosed;
                  onClick2 = () => handleUnregister(t._id);
                }
                if (regClosed && !bracketReady)
                  hint = "Pendaftaran ditutup (5 menit sebelum mulai) — bagan sedang dibagi, tunggu sebentar.";
              } else if (isPartner) {
                if (regClosed) {
                  label = "Pendaftaran ditutup";
                  disabled = true;
                  onClick = () => {};
                  hint = "Pendaftaran ditutup 5 menit sebelum turnamen dimulai.";
                } else {
                  label = "Daftarkan tim";
                  disabled = busy === t._id || full || !teamReady;
                  onClick = () => handleRegister(t._id, true);
                  if (full) hint = "Kuota penuh — pendaftaran ditutup.";
                  else if (!myTeam)
                    hint = "Buat tim terlebih dulu di bagian Tim Turnamen Partner.";
                  else if (!isCaptain)
                    hint = "Hanya kapten tim yang dapat mendaftarkan tim.";
                  else if (myTeam.memberCount < 2)
                    hint = "Tim belum lengkap — butuh 2 orang anggota.";
                }
              } else {
                if (regClosed) {
                  label = "Pendaftaran ditutup";
                  disabled = true;
                  onClick = () => {};
                  hint = "Pendaftaran ditutup 5 menit sebelum turnamen dimulai.";
                } else {
                  label = full ? "Kuota penuh" : "Daftar gratis";
                  disabled = busy === t._id || full;
                  onClick = () => handleRegister(t._id);
                }
              }
              return (
                <Card key={t._id} className="flex flex-col shadow-soft">
                  <CardContent className="flex flex-1 flex-col pt-6">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold leading-tight">{t.name}</h3>
                      <Badge
                        variant={
                          t.status === "cancelled"
                            ? "destructive"
                            : t.status === "open"
                              ? "secondary"
                              : "outline"
                        }
                        className="shrink-0 text-[10px]"
                      >
                        {t.status === "open"
                          ? "Dibuka"
                          : t.status === "ongoing"
                            ? "Berlangsung"
                            : t.status === "cancelled"
                              ? "Dibatalkan"
                              : "Selesai"}
                      </Badge>
                    </div>
                    <div className="mt-2">
                      <Badge
                        variant={isPartner ? "default" : "secondary"}
                        className="gap-1 text-[10px]"
                      >
                        {isPartner ? <Users className="size-3" /> : <Bot className="size-3" />}
                        {isPartner ? "Partner 2v2 — lewat tim" : "Single 1v3 — daftar mandiri"}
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
                        <Users className="size-3.5" /> {count}/{t.maxPlayers}{" "}
                        {isPartner ? "tim" : "pemain"}
                        {bots > 0 && (
                          <span className="text-gold">
                            · {bots} {isPartner ? "tim bot" : "bot"}
                          </span>
                        )}
                      </div>
                    </div>
                    <Button
                      className="mt-4 w-full"
                      variant={disabled ? "outline" : "default"}
                      disabled={disabled}
                      onClick={onClick}
                    >
                      {label}
                    </Button>
                    {label2 && (
                      <Button
                        className="mt-2 w-full"
                        variant="outline"
                        size="sm"
                        disabled={disabled2}
                        onClick={() => onClick2?.()}
                      >
                        {label2}
                      </Button>
                    )}
                    {hint && (
                      <p className="mt-2 text-center text-[11px] leading-4 text-muted-foreground">
                        {hint}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Berita */}
        <section className="mt-10 landscape-short:mt-6">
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
        <section className="mt-12 rounded-2xl border border-border/60 bg-card/60 p-6 text-center landscape-short:mt-6 landscape-short:p-4">
          <ShieldCheck className="mx-auto size-6 text-primary" />
          <h3 className="mt-2 font-semibold">Aturan klasik ditegakkan otomatis</h3>
          <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">
            Balak pembuka wajib, 5–6 balak otomatis di-shuffle ulang, pass palsu diblokir, dan batas waktu 30
            detik ditegakkan sistem: +11 poin untuk tim lawan di mode 2v2, serta langkah otomatis versi bot
            tanpa penalti poin di mode single. Pendaftaran turnamen selalu gratis.
          </p>
        </section>
      </main>

      <LandscapeHint />
      </div>
    </div>
    </LandingThemeSurface>
  );
}
