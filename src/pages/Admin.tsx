import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { useAuth } from "@/hooks/use-auth";
import { DominoTile } from "@/lib/domino/DominoTile";
import { DominoThemeProvider } from "@/lib/domino/theme-context";
import { DEFAULT_THEME_ID, THEMES, feltStyle, getTheme, woodStyle } from "@/lib/domino/themes";
import {
  DEFAULT_TILE_SIZE_ID,
  DEFAULT_TILE_STYLE_ID,
  TILE_SIZES,
  TILE_STYLES,
  getTileSize,
  getTileStyle,
} from "@/lib/domino/tile-styles";
import { DominoTileStyleProvider } from "@/lib/domino/tile-context";
import {
  DEFAULT_SITE_THEME_ID,
  SITE_THEMES,
  getSiteTheme,
  siteHeroStyle,
} from "@/lib/domino/site-themes";
import {
  DEFAULT_LANDING_THEME_ID,
  LANDING_THEMES,
  getLandingTheme,
} from "@/lib/domino/landing-themes";
import { cn } from "@/lib/utils";
import {
  BOT_THINKING_MAX_SECONDS,
  BOT_THINKING_MIN_SECONDS,
} from "@/lib/bot-timing";
import {
  ArrowLeft,
  Bot,
  Copy,
  Dices,
  LayoutDashboard,
  Minus,
  Newspaper,
  Palette,
  Plus,
  ShieldCheck,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useMutation, useQuery } from "convex/react";

type NewsDoc = Doc<"news">;
type TournamentDoc = Doc<"tournaments">;

const EMPTY_NEWS = {
  title: "",
  summary: "",
  content: "",
  category: "Pengumuman",
  author: "Admin",
  imageEmoji: "📰",
  published: true,
};

const EMPTY_TOURNAMENT = {
  name: "",
  description: "",
  prizePool: "Rp 0",
  startsAt: "",
  maxPlayers: "32",
  type: "single" as "single" | "partner",
};

export default function Admin() {
  const { user } = useAuth();
  const users = useQuery(api.adminUsers.listAll, {});
  const news = useQuery(api.news.list, {});
  const tournaments = useQuery(api.tournaments.listAll, {});
  const allRegs = useQuery(api.admin.registrationsWithNames, {});

  const setRole = useMutation(api.adminUsers.setRole);
  const removeUser = useMutation(api.adminUsers.remove);
  const adminExists = useQuery(api.adminUsers.adminExists, {});
  const claimAdmin = useMutation(api.adminUsers.claimAdmin);
  const createNews = useMutation(api.admin.createNews);
  const updateNews = useMutation(api.admin.updateNews);
  const deleteNews = useMutation(api.admin.deleteNews);
  const createTournament = useMutation(api.tournaments.create);
  const updateTournament = useMutation(api.tournaments.update);
  const removeTournament = useMutation(api.tournaments.remove);
  const setWinner = useMutation(api.tournaments.setWinner);
  const setTournamentBots = useMutation(api.tournaments.setBots);
  const rooms = useQuery(api.practice.listAll, {});
  const createRoom = useMutation(api.practice.createRoom);
  const removeRoom = useMutation(api.practice.removeRoom);
  const appearance = useQuery(api.settings.getAppearance, {});
  const setAppearance = useMutation(api.settings.setAppearance);
  // Menu "Tema Batu": tema batu domino + ukuran batu, terpisah dari tema meja.
  const setTileAppearance = useMutation(api.settings.setTileAppearance);
  const siteAppearance = useQuery(api.settings.getSiteAppearance, {});
  const setSiteAppearance = useMutation(api.settings.setSiteAppearance);
  // Waktu berpikir bot (1–30 detik) — dipakai semua mode permainan.
  const botThinking = useQuery(api.settings.getBotThinking, {});
  const setBotThinking = useMutation(api.settings.setBotThinking);
  const [botDraft, setBotDraft] = useState<number | null>(null);
  const botSeconds = botDraft ?? botThinking?.seconds ?? 5;
  const [botBusy, setBotBusy] = useState(false);

  const [newsForm, setNewsForm] = useState({ ...EMPTY_NEWS, id: null as string | null });
  const [newsDialog, setNewsDialog] = useState(false);
  const [roomTitle, setRoomTitle] = useState("");
  const [roomMode, setRoomMode] = useState<"ganda" | "single">("ganda");
  const [tForm, setTForm] = useState({ ...EMPTY_TOURNAMENT, id: null as string | null });
  const [tDialog, setTDialog] = useState(false);
  const [busy, setBusy] = useState(false);

  // Turnamen partner dihitung per tim, turnamen single per pemain.
  const regCount = (t: TournamentDoc) => {
    const regs = allRegs?.filter((r) => r.tournamentId === t._id) ?? [];
    const human =
      t.type === "partner"
        ? new Set(regs.map((r) => r.teamId ?? r.userId)).size
        : regs.length;
    return { human, bots: t.bots ?? 0, total: human + (t.bots ?? 0) };
  };

  const applyBots = async (t: TournamentDoc, bots: number) => {
    try {
      const capped = await setTournamentBots({ id: t._id, bots });
      toast.success(
        capped > (t.bots ?? 0)
          ? `+1 bot ditambahkan ke “${t.name}”`
          : `Bot dikurangi — “${t.name}” kini ${capped} bot`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengubah jumlah bot");
    }
  };

  const handleSaveNews = async () => {
    if (!newsForm.title || !newsForm.summary) {
      toast.error("Judul dan ringkasan wajib diisi");
      return;
    }
    setBusy(true);
    try {
      if (newsForm.id) {
        const { id, ...rest } = newsForm;
        await updateNews({ id: id as never, ...rest });
      } else {
        const { id: _drop, ...rest } = newsForm;
        await createNews(rest);
      }
      toast.success(newsForm.id ? "Berita diperbarui" : "Berita dibuat");
      setNewsDialog(false);
      setNewsForm({ ...EMPTY_NEWS, id: null });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTournament = async () => {
    if (!tForm.name) {
      toast.error("Nama turnamen wajib diisi");
      return;
    }
    setBusy(true);
    try {
      const startsAt = tForm.startsAt ? new Date(tForm.startsAt).getTime() : Date.now() + 86400000;
      if (tForm.id) {
        await updateTournament({
          id: tForm.id as never,
          name: tForm.name,
          description: tForm.description,
          prizePool: tForm.prizePool,
          startsAt,
          maxPlayers: Number(tForm.maxPlayers) || 16,
          type: tForm.type,
          status: "open",
        });
      } else {
        await createTournament({
          name: tForm.name,
          description: tForm.description,
          prizePool: tForm.prizePool,
          startsAt,
          maxPlayers: Number(tForm.maxPlayers) || 16,
          type: tForm.type,
        });
      }
      toast.success(tForm.id ? "Turnamen diperbarui" : "Turnamen dibuat");
      setTDialog(false);
      setTForm({ ...EMPTY_TOURNAMENT, id: null });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setBusy(false);
    }
  };

  const isAdmin = user?.role === "admin";
  const activeThemeId = appearance?.theme ?? DEFAULT_THEME_ID;
  const activeTableTheme = getTheme(activeThemeId);
  const activeTileStyleId = appearance?.tileStyle ?? DEFAULT_TILE_STYLE_ID;
  const activeTileSizeId = appearance?.tileSize ?? DEFAULT_TILE_SIZE_ID;
  const activeSiteThemeId = siteAppearance?.theme ?? DEFAULT_SITE_THEME_ID;
  const activeLandingThemeId = siteAppearance?.landing ?? DEFAULT_LANDING_THEME_ID;

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 pt-safe backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Button variant="ghost" size="icon" className="size-10 shrink-0" asChild>
              <Link to="/">
                <ArrowLeft className="size-5" />
              </Link>
            </Button>
            <h1 className="flex min-w-0 items-center gap-2 text-sm font-semibold tracking-tight sm:text-base">
              <ShieldCheck className="size-5 shrink-0 text-primary" />
              <span className="truncate">Dashboard Admin</span>
            </h1>
          </div>
          <Badge variant={isAdmin ? "secondary" : "destructive"} className="shrink-0 text-[10px]">
            {isAdmin ? "Mode admin" : "Akses terbatas"}
          </Badge>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-3 py-5 sm:px-4 sm:py-8">
        {!isAdmin && (
          <Card className="shadow-soft">
            <CardContent className="py-10 text-center">
              <ShieldCheck className="mx-auto size-8 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">Halaman ini hanya untuk admin.</p>
              {adminExists === false && (
                <>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                    Belum ada admin di aplikasi ini. Akun pertama yang mengklaim peran admin
                    akan menguncinya untuk dirinya sendiri.
                  </p>
                  <Button
                    className="mt-4"
                    onClick={async () => {
                      try {
                        await claimAdmin({});
                        toast.success("Anda sekarang admin");
                        window.location.reload();
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Gagal");
                      }
                    }}
                  >
                    Jadi admin pertama
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {isAdmin && (
          <Tabs defaultValue="users">
            {/* Di HP daftar tab dibiarkan melipat (wrap) agar semua pilihan
                terlihat tanpa geser menyamping; di layar lebar kembali satu baris. */}
            <TabsList className="h-auto w-full flex-wrap justify-start gap-1 sm:h-9 sm:flex-nowrap">
              <TabsTrigger value="users" className="gap-1.5">
                <Users className="size-3.5" /> Pengguna
              </TabsTrigger>
              <TabsTrigger value="tournaments" className="gap-1.5">
                <Trophy className="size-3.5" /> Turnamen
              </TabsTrigger>
              <TabsTrigger value="news" className="gap-1.5">
                <Newspaper className="size-3.5" /> Berita
              </TabsTrigger>
              <TabsTrigger value="rooms" className="gap-1.5">
                <Users className="size-3.5" /> Ruang Main
              </TabsTrigger>
              <TabsTrigger value="tampilan" className="gap-1.5">
                <Palette className="size-3.5" /> Tampilan
              </TabsTrigger>
              <TabsTrigger value="tema-batu" className="gap-1.5">
                <Dices className="size-3.5" /> Tema Batu
              </TabsTrigger>
              <TabsTrigger value="tema-web" className="gap-1.5">
                <LayoutDashboard className="size-3.5" /> Tema Web
              </TabsTrigger>
              <TabsTrigger value="landing" className="gap-1.5">
                <Sparkles className="size-3.5" /> Landing Page
              </TabsTrigger>
              <TabsTrigger value="bot" className="gap-1.5">
                <Timer className="size-3.5" /> Waktu Bot
              </TabsTrigger>
            </TabsList>

            {/* ── Pengguna ── */}
            <TabsContent value="users">
              <Card className="shadow-soft">
                <CardContent className="pt-6">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nama</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead className="w-32">Peran</TableHead>
                        <TableHead className="w-16"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users === undefined && (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                            Memuat…
                          </TableCell>
                        </TableRow>
                      )}
                      {users?.map((u) => (
                        <TableRow key={u._id}>
                          <TableCell className="font-medium">{u.name ?? "—"}</TableCell>
                          <TableCell className="text-muted-foreground">{u.email ?? (u.isAnonymous ? "Tamu" : "—")}</TableCell>
                          <TableCell>
                            <Select
                              value={u.role ?? "user"}
                              onValueChange={async (v) => {
                                try {
                                  await setRole({ userId: u._id, role: v as "admin" | "user" | "member" });
                                  toast.success("Peran diperbarui");
                                } catch (e) {
                                  toast.error(e instanceof Error ? e.message : "Gagal");
                                }
                              }}
                            >
                              <SelectTrigger size="sm">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="admin">Admin</SelectItem>
                                <SelectItem value="user">User</SelectItem>
                                <SelectItem value="member">Member</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={u._id === user?._id}
                              onClick={async () => {
                                try {
                                  await removeUser({ userId: u._id });
                                  toast.success("Pengguna dihapus");
                                } catch (e) {
                                  toast.error(e instanceof Error ? e.message : "Gagal");
                                }
                              }}
                            >
                              <Trash2 className="size-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── Turnamen ── */}
            <TabsContent value="tournaments">
              <div className="mb-4 flex justify-end">
                <Button
                  className="gap-1.5"
                  onClick={() => {
                    setTForm({ ...EMPTY_TOURNAMENT, id: null });
                    setTDialog(true);
                  }}
                >
                  <Plus className="size-4" /> Turnamen baru
                </Button>
              </div>
              <Card className="shadow-soft">
                <CardContent className="pt-6">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nama</TableHead>
                        <TableHead>Mulai</TableHead>
                        <TableHead className="text-center">Terdaftar</TableHead>
                        <TableHead className="w-24 text-center">Bot</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Juara</TableHead>
                        <TableHead className="w-28"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tournaments === undefined && (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center text-sm text-muted-foreground">
                            Memuat…
                          </TableCell>
                        </TableRow>
                      )}
                      {tournaments?.map((t: TournamentDoc) => (
                        <TableRow key={t._id}>
                          <TableCell>
                            <div className="font-medium">{t.name}</div>
                            <div className="mt-1 flex flex-wrap gap-1">
                              <Badge
                                variant={t.type === "partner" ? "default" : "secondary"}
                                className="text-[10px]"
                              >
                                {t.type === "partner" ? "Partner 2v2" : "Single 1v3"}
                              </Badge>
                              <Badge variant="outline" className="text-[10px]">
                                Hadiah {t.prizePool} · maks {t.maxPlayers}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(t.startsAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                          </TableCell>
                          <TableCell className="text-center">
                            {(() => {
                              const { human, bots, total } = regCount(t);
                              const unit = t.type === "partner" ? "tim" : "pemain";
                              return (
                                <>
                                  <div className="font-medium tabular-nums">{total}</div>
                                  <div className="text-[10px] text-muted-foreground">
                                    {human} {unit} {bots > 0 && `· ${bots} bot`}
                                  </div>
                                </>
                              );
                            })()}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                size="icon"
                                variant="outline"
                                className="size-7"
                                title="Kurangi bot"
                                disabled={(t.bots ?? 0) <= 0}
                                onClick={() => applyBots(t, (t.bots ?? 0) - 1)}
                              >
                                <Minus className="size-3.5" />
                              </Button>
                              <span className="w-6 text-center text-sm tabular-nums">
                                {t.bots ?? 0}
                              </span>
                              <Button
                                size="icon"
                                variant="outline"
                                className="size-7"
                                title="Tambah bot"
                                disabled={(t.bots ?? 0) >= t.maxPlayers}
                                onClick={() => applyBots(t, (t.bots ?? 0) + 1)}
                              >
                                <Plus className="size-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Select
                              value={t.status}
                              onValueChange={async (v) => {
                                try {
                                  await updateTournament({
                                    id: t._id,
                                    name: t.name,
                                    description: t.description,
                                    prizePool: t.prizePool,
                                    startsAt: t.startsAt,
                                    maxPlayers: t.maxPlayers,
                                    type: t.type ?? "single",
                                    status: v as "open" | "ongoing" | "completed" | "cancelled",
                                  });
                                  toast.success("Status diperbarui");
                                } catch (e) {
                                  toast.error(e instanceof Error ? e.message : "Gagal");
                                }
                              }}
                            >
                              <SelectTrigger size="sm" className="w-32">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="open">Dibuka</SelectItem>
                                <SelectItem value="ongoing">Berlangsung</SelectItem>
                                <SelectItem value="completed">Selesai</SelectItem>
                                <SelectItem value="cancelled">Dibatalkan</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Select
                              value={(t.winnerId ?? "none") as string}
                              onValueChange={async (v) => {
                                try {
                                  await setWinner({
                                    id: t._id,
                                    winnerId: v === "none" ? undefined : (v as never),
                                  });
                                  toast.success(v === "none" ? "Juara dikosongkan" : "Juara ditetapkan");
                                } catch (e) {
                                  toast.error(e instanceof Error ? e.message : "Gagal");
                                }
                              }}
                            >
                              <SelectTrigger size="sm" className="w-36">
                                <SelectValue placeholder="— pilih juara —" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">Belum ada</SelectItem>
                                {users?.map((u) => (
                                  <SelectItem key={u._id} value={u._id}>
                                    {u.name ?? u.email ?? "Tamu"}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={async () => {
                                  try {
                                    await removeTournament({ id: t._id });
                                    toast.success("Turnamen dihapus");
                                  } catch (e) {
                                    toast.error(e instanceof Error ? e.message : "Gagal");
                                  }
                                }}
                              >
                                <Trash2 className="size-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Menetapkan juara otomatis menambah poin peringkat turnamen pemain tersebut.
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <Bot className="mr-1 inline size-3.5 align-[-2px]" />
                    <b className="text-foreground">Bot</b> untuk pengujian: pada turnamen
                    <b className="text-foreground"> Single</b> satu bot = satu pemain, pada turnamen
                    <b className="text-foreground"> Partner</b> satu bot = satu tim. Bot ikut
                    mengisi kuota (maksimal sebanyak kapasitas turnamen) — kuota yang
                    belum terpenuhi saat tutup pendaftaran membuat turnamen otomatis
                    dibatalkan.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── Berita ── */}
            <TabsContent value="news">
              <div className="mb-4 flex justify-end">
                <Button
                  className="gap-1.5"
                  onClick={() => {
                    setNewsForm({ ...EMPTY_NEWS, id: null });
                    setNewsDialog(true);
                  }}
                >
                  <Plus className="size-4" /> Tulis berita
                </Button>
              </div>
              <Card className="shadow-soft">
                <CardContent className="pt-6">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Judul</TableHead>
                        <TableHead className="w-28">Kategori</TableHead>
                        <TableHead className="w-24 text-center">Status</TableHead>
                        <TableHead className="w-24"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {news === undefined && (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                            Memuat…
                          </TableCell>
                        </TableRow>
                      )}
                      {news?.map((n: NewsDoc) => (
                        <TableRow key={n._id}>
                          <TableCell>
                            <div className="font-medium">
                              {n.imageEmoji} {n.title}
                            </div>
                            <div className="line-clamp-1 text-xs text-muted-foreground">{n.summary}</div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-[10px]">
                              {n.category}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant={n.published ? "secondary" : "outline"} className="text-[10px]">
                              {n.published ? "Tayang" : "Draf"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setNewsForm({
                                    id: n._id,
                                    title: n.title,
                                    summary: n.summary,
                                    content: n.content,
                                    category: n.category,
                                    author: n.author,
                                    imageEmoji: n.imageEmoji ?? "📰",
                                    published: n.published,
                                  });
                                  setNewsDialog(true);
                                }}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={async () => {
                                  try {
                                    await deleteNews({ id: n._id });
                                    toast.success("Berita dihapus");
                                  } catch (e) {
                                    toast.error(e instanceof Error ? e.message : "Gagal");
                                  }
                                }}
                              >
                                <Trash2 className="size-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── Ruang Main (mode user vs user) ── */}
            <TabsContent value="rooms">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  Pemain hanya bisa mengikuti ruang yang dibuat di sini. Beri judul ruang lalu
                  bagikan tautan undangan ke pemain.
                </p>
                <div className="flex gap-2">
                  <div className="flex items-center gap-1 rounded-md border border-border/60 p-1">
                    <Button
                      size="sm"
                      variant={roomMode === "ganda" ? "default" : "ghost"}
                      className="h-7 px-2 text-xs"
                      onClick={() => setRoomMode("ganda")}
                    >
                      2v2
                    </Button>
                    <Button
                      size="sm"
                      variant={roomMode === "single" ? "default" : "ghost"}
                      className="h-7 px-2 text-xs"
                      onClick={() => setRoomMode("single")}
                    >
                      Single
                    </Button>
                  </div>
                  <Input
                    placeholder="Judul ruang, mis. Final Malam Ini"
                    value={roomTitle}
                    maxLength={50}
                    onChange={(e) => setRoomTitle(e.target.value)}
                    className="max-w-xs"
                  />
                  <Button
                    className="gap-1.5"
                    disabled={!roomTitle.trim()}
                    onClick={async () => {
                      try {
                        await createRoom({ title: roomTitle, mode: roomMode });
                        toast.success(`Ruang “${roomTitle.trim()}” (${roomMode === "single" ? "Single" : "2v2"}) dibuat`);
                        setRoomTitle("");
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Gagal membuat ruang");
                      }
                    }}
                  >
                    <Plus className="size-4" /> Buat ruang
                  </Button>
                </div>
              </div>
              <Card className="shadow-soft">
                <CardContent className="pt-6">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Judul ruang</TableHead>
                        <TableHead className="w-28">Status</TableHead>
                        <TableHead>Pemain</TableHead>
                        <TableHead className="w-40"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rooms === undefined && (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                            Memuat…
                          </TableCell>
                        </TableRow>
                      )}
                      {rooms?.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                            Belum ada ruang. Klik “Buat ruang” untuk memulai.
                          </TableCell>
                        </TableRow>
                      )}
                      {rooms?.map((r) => (
                        <TableRow key={r._id}>
                          <TableCell className="font-medium">
                            {r.title ?? `Ruang ${r.code}`}
                            <Badge variant="outline" className="ml-2 text-[10px]">
                              {r.mode === "single" ? "Single" : "2v2"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={r.status === "playing" ? "secondary" : r.status === "waiting" ? "outline" : "destructive"}
                              className="text-[10px]"
                            >
                              {r.status === "playing" ? "Bermain" : r.status === "waiting" ? "Menunggu" : "Selesai"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {r.names.filter(Boolean).length}/4
                            {r.names.filter(Boolean).length > 0 && (
                              <span className="ml-2">{r.names.filter(Boolean).join(", ")}</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Salin tautan undangan"
                                onClick={async () => {
                                  const link = `${window.location.origin}/latihan-online?kode=${r.code}`;
                                  try {
                                    await navigator.clipboard.writeText(link);
                                    toast.success(`Tautan ruang ${r.code} disalin`);
                                  } catch {
                                    toast.info(link);
                                  }
                                }}
                              >
                                <Copy className="size-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={async () => {
                                  try {
                                    await removeRoom({ code: r.code });
                                    toast.success(`Ruang “${r.title ?? r.code}” dihapus`);
                                  } catch (e) {
                                    toast.error(e instanceof Error ? e.message : "Gagal");
                                  }
                                }}
                              >
                                <Trash2 className="size-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── Tampilan (kulit meja & batu domino) ── */}
            <TabsContent value="tampilan">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  Pilih kulit (tema) meja dan batu domino. Perubahan langsung berlaku untuk semua
                  pemain di semua meja. Gaya batu saja (dan ukurannya) diatur di menu <b>Tema Batu</b>.
                </p>
                <Badge variant="secondary" className="text-[10px]">
                  Aktif: {getTheme(activeThemeId).name}
                </Badge>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {THEMES.map((t) => {
                  const active = t.id === activeThemeId;
                  return (
                    <DominoThemeProvider key={t.id} theme={t}>
                      <Card
                        className={cn("overflow-hidden shadow-soft", active && "ring-2 ring-primary")}
                      >
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-semibold">{t.name}</h3>
                              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                                {t.tagline}
                              </p>
                            </div>
                            {active && (
                              <Badge variant="secondary" className="shrink-0 text-[10px]">
                                Aktif
                              </Badge>
                            )}
                          </div>
                          {/* pratinjau mini-meja + batu */}
                          <div className="mt-4 rounded-xl p-3" style={woodStyle(t)}>
                            <div
                              className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-3"
                              style={feltStyle(t)}
                            >
                              <DominoTile tile={{ a: 6, b: 3 }} orientation="vertical" className="h-14 w-7" />
                              <DominoTile tile={{ a: 5, b: 2 }} orientation="vertical" className="h-14 w-7" />
                              <DominoTile tile={{ a: 4, b: 1 }} orientation="vertical" className="h-14 w-7" />
                            </div>
                          </div>
                          <Button
                            className="mt-4 w-full gap-1.5"
                            variant={active ? "secondary" : "default"}
                            disabled={active || busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await setAppearance({ theme: t.id });
                                toast.success(`Tampilan “${t.name}” diterapkan`);
                              } catch (e) {
                                toast.error(
                                  e instanceof Error ? e.message : "Gagal menerapkan tampilan",
                                );
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            <Palette className="size-4" />
                            {active ? "Sedang dipakai" : "Terapkan"}
                          </Button>
                        </CardContent>
                      </Card>
                    </DominoThemeProvider>
                  );
                })}
              </div>
            </TabsContent>

            {/* ── Tema Batu (khusus gaya batu domino + ukuran batu) ── */}
            <TabsContent value="tema-batu">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  Menu khusus <b>batu domino</b>: pilih gaya batu (boleh beda dari tema meja) dan
                  ukurannya. Berlaku di semua meja — batu tangan, batu di papan, dan batu tertutup.
                </p>
                <Badge variant="secondary" className="text-[10px]">
                  Aktif: {getTileStyle(activeTileStyleId).name} · ukuran{" "}
                  {getTileSize(activeTileSizeId).name}
                </Badge>
              </div>

              {/* Gaya batu domino */}
              <h3 className="mb-2 text-sm font-semibold">Pilihan tema batu domino</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {TILE_STYLES.map((s) => {
                  const active = s.id === activeTileStyleId;
                  return (
                    <DominoTileStyleProvider
                      key={s.id}
                      styleId={s.id}
                      sizeId={DEFAULT_TILE_SIZE_ID}
                    >
                      <Card
                        className={cn("overflow-hidden shadow-soft", active && "ring-2 ring-primary")}
                      >
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-semibold">{s.name}</h3>
                              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                                {s.tagline}
                              </p>
                            </div>
                            {active && (
                              <Badge variant="secondary" className="shrink-0 text-[10px]">
                                Aktif
                              </Badge>
                            )}
                          </div>
                          {/* pratinjau batu (muka + punggung) di atas meja aktif */}
                          <div className="mt-4 rounded-xl p-3" style={woodStyle(activeTableTheme)}>
                            <div
                              className="flex h-24 items-center justify-center gap-2 rounded-lg px-2 py-3"
                              style={feltStyle(activeTableTheme)}
                            >
                              <DominoTile
                                tile={{ a: 6, b: 3 }}
                                orientation="vertical"
                                className="h-14 w-7"
                              />
                              <DominoTile
                                tile={{ a: 2, b: 5 }}
                                orientation="vertical"
                                className="h-14 w-7"
                              />
                              <DominoTile
                                tile={{ a: 0, b: 0 }}
                                faceDown
                                orientation="vertical"
                                className="h-14 w-7"
                              />
                            </div>
                          </div>
                          <Button
                            className="mt-4 w-full gap-1.5"
                            variant={active ? "secondary" : "default"}
                            disabled={active || busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await setTileAppearance({ tileStyle: s.id });
                                toast.success(`Tema batu “${s.name}” diterapkan`);
                              } catch (e) {
                                toast.error(
                                  e instanceof Error ? e.message : "Gagal menerapkan tema batu",
                                );
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            <Dices className="size-4" />
                            {active ? "Sedang dipakai" : "Terapkan"}
                          </Button>
                        </CardContent>
                      </Card>
                    </DominoTileStyleProvider>
                  );
                })}
              </div>

              {/* Ukuran batu domino */}
              <h3 className="mt-8 mb-2 text-sm font-semibold">Ukuran batu domino</h3>
              <p className="mb-3 text-xs text-muted-foreground">
                Ukuran berlaku untuk batu tangan dan batu di papan sekaligus. Di layar sempit (HP
                tegak) batu meja tetap dibatasi lebar layar agar tidak terpotong.
              </p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {TILE_SIZES.map((z) => {
                  const active = z.id === activeTileSizeId;
                  return (
                    <DominoTileStyleProvider
                      key={z.id}
                      styleId={activeTileStyleId}
                      sizeId={z.id}
                    >
                      <Card
                        className={cn("overflow-hidden shadow-soft", active && "ring-2 ring-primary")}
                      >
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-semibold">{z.name}</h3>
                              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                                {z.tagline}
                              </p>
                            </div>
                            {active && (
                              <Badge variant="secondary" className="shrink-0 text-[10px]">
                                Aktif
                              </Badge>
                            )}
                          </div>
                          <div className="mt-4 rounded-xl p-3" style={woodStyle(activeTableTheme)}>
                            <div
                              className="flex h-24 items-center justify-center gap-2 rounded-lg px-2 py-3"
                              style={feltStyle(activeTableTheme)}
                            >
                              <DominoTile
                                tile={{ a: 5, b: 2 }}
                                orientation="vertical"
                                className="h-14 w-7"
                              />
                              <DominoTile
                                tile={{ a: 4, b: 4 }}
                                orientation="vertical"
                                className="h-14 w-7"
                              />
                            </div>
                          </div>
                          <Button
                            className="mt-4 w-full gap-1.5"
                            variant={active ? "secondary" : "default"}
                            disabled={active || busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await setTileAppearance({ tileSize: z.id });
                                toast.success(`Ukuran batu “${z.name}” diterapkan`);
                              } catch (e) {
                                toast.error(
                                  e instanceof Error ? e.message : "Gagal menerapkan ukuran batu",
                                );
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            <Dices className="size-4" />
                            {active ? "Sedang dipakai" : "Terapkan"}
                          </Button>
                        </CardContent>
                      </Card>
                    </DominoTileStyleProvider>
                  );
                })}
              </div>

              <p className="mt-4 text-xs text-muted-foreground">
                Pilihan <b>Otomatis</b> membuat gaya batu mengikuti tema meja pada tab{" "}
                <b>Tampilan</b>; ukuran <b>Sedang (100%)</b> adalah ukuran bawaan.
              </p>
            </TabsContent>

            {/* ── Tema Web (seluruh situs, terpisah dari meja & batu) ── */}
            <TabsContent value="tema-web">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  Pilih tema <b>seluruh situs web</b> — landing, login, berita, peringkat, dan aturan.
                  Memilih tema web juga <b>otomatis menyesuaikan tema meja &amp; batu domino</b> ke padanan
                  yang serasi; setelah itu tema meja masih bisa diubah sendiri di tab{" "}
                  <b>Tampilan</b>/<b>Tema Batu</b>.
                </p>
                <Badge variant="secondary" className="text-[10px]">
                  Aktif: {getSiteTheme(activeSiteThemeId).name}
                </Badge>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {SITE_THEMES.map((t) => {
                  const active = t.id === activeSiteThemeId;
                  return (
                    <Card
                      key={t.id}
                      className={cn("overflow-hidden shadow-soft", active && "ring-2 ring-primary")}
                    >
                      <CardContent className="pt-6">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-semibold">{t.name}</h3>
                            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                              {t.tagline}
                            </p>
                          </div>
                          {active && (
                            <Badge variant="secondary" className="shrink-0 text-[10px]">
                              Aktif
                            </Badge>
                          )}
                        </div>
                        {/* pratinjau gradien hero situs + tema meja pasangannya */}
                        <div
                          className="mt-4 flex h-24 items-end justify-between gap-2 rounded-xl p-2"
                          style={siteHeroStyle(t)}
                        >
                          <span className="rounded-md bg-black/35 px-2 py-0.5 text-[10px] font-semibold text-white/90">
                            Meja: {getTheme(t.dominoThemeId).name}
                          </span>
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                            style={{ background: t.accent, color: "#1a1a1a" }}
                          >
                            Aksen
                          </span>
                        </div>
                        <Button
                          className="mt-4 w-full gap-1.5"
                          variant={active ? "secondary" : "default"}
                          disabled={active || busy}                            onClick={async () => {
                              setBusy(true);
                              try {
                                const res = await setSiteAppearance({ theme: t.id });
                                const table = res?.tableTheme
                                  ? ` — tema meja: ${getTheme(res.tableTheme).name}`
                                  : "";
                                toast.success(`Tema web “${t.name}” diterapkan${table}`);
                            } catch (e) {
                              toast.error(
                                e instanceof Error ? e.message : "Gagal menerapkan tema web",
                              );
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          <LayoutDashboard className="size-4" />
                          {active ? "Sedang dipakai" : "Terapkan"}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </TabsContent>

            {/* ── Landing Page (tema halaman depan "/") ── */}
            <TabsContent value="landing">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  Pilih tema <b>landing page</b> — halaman depan yang dilihat pengunjung sebelum
                  masuk. <b>Klasik</b> adalah tampilan sebelumnya dan tetap menjadi bawaan. Selain
                  itu ada beberapa varian bergaya <b>Orado Arena</b> yang susunannya sama, hanya
                  palet warna &amp; kata mereknya berbeda (Orado Arena, Nusantara Merah, Samudra
                  Biru, Senja Jingga). Tema ini juga diterapkan pada halaman produk (lobby) bila
                  dibuka langsung — halaman itu sendiri sudah tidak dipakai dalam alur.
                </p>
                <Badge variant="secondary" className="text-[10px]">
                  Aktif: {getLandingTheme(activeLandingThemeId).name}
                </Badge>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {LANDING_THEMES.map((t) => {
                  const active = t.id === activeLandingThemeId;
                  const pal = t.palette;
                  return (
                    <Card
                      key={t.id}
                      className={cn("overflow-hidden shadow-soft", active && "ring-2 ring-primary")}
                    >
                      <CardContent className="pt-6">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-semibold">{t.name}</h3>
                            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                              {t.tagline}
                            </p>
                          </div>
                          {active && (
                            <Badge variant="secondary" className="shrink-0 text-[10px]">
                              Aktif
                            </Badge>
                          )}
                        </div>

                        {/* pratinjau mini halaman depan */}
                        <div className="mt-4 overflow-hidden rounded-xl border border-border/60">
                          {pal ? (
                            <div className="relative h-32" style={{ background: pal.blueDark }}>
                              <div className="absolute inset-0 grid grid-cols-2">
                                <div style={{ background: pal.felt }} />
                                <div
                                  style={{
                                    background: `linear-gradient(135deg, ${pal.redLight} 0%, ${pal.redDark} 100%)`,
                                  }}
                                />
                              </div>
                              <div
                                className="absolute inset-0"
                                style={{
                                  background:
                                    "radial-gradient(130% 110% at 50% -10%, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0.62) 55%, rgba(0,0,0,0.8) 100%)",
                                }}
                              />
                              <div className="relative flex h-full flex-col items-center justify-center gap-1.5 px-3">
                                <span
                                  className="rounded px-1.5 py-0.5 text-[9px] font-bold tracking-widest"
                                  style={{ background: pal.gold, color: pal.blueDark }}
                                >
                                  {t.wordmark ?? "ORADO"}
                                </span>
                                <span className="text-center text-[11px] font-bold tracking-wide text-white">
                                  MEJA DOMINO ORADO
                                </span>
                                <span
                                  className="rounded px-2 py-1 text-[9px] font-bold"
                                  style={{ background: pal.gold, color: pal.blueDark }}
                                >
                                  2V2 VS BOT
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="relative h-32 bg-background">
                              <div
                                className="absolute inset-x-0 top-0 h-20"
                                style={{
                                  background:
                                    "radial-gradient(90% 120% at 70% -10%, var(--felt) 0%, transparent 60%)",
                                }}
                              />
                              <div className="relative flex h-full flex-col items-center justify-center gap-1.5 px-3">
                                <span className="rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-[9px] font-bold text-gold">
                                  DOMINO GAPLE 4 PEMAIN
                                </span>
                                <span className="text-center text-[11px] font-bold tracking-tight text-foreground">
                                  Meja domino klasik, elegan
                                </span>
                                <span className="flex items-center gap-1">
                                  <DominoTile
                                    tile={{ a: 6, b: 6 }}
                                    orientation="vertical"
                                    className="h-7 w-3.5"
                                  />
                                  <DominoTile
                                    tile={{ a: 2, b: 5 }}
                                    orientation="vertical"
                                    className="h-7 w-3.5"
                                  />
                                </span>
                                <span className="rounded bg-primary px-2 py-1 text-[9px] font-bold text-primary-foreground">
                                  2v2 VS bot
                                </span>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="mt-4 flex gap-2">
                          <Button
                            className="flex-1 gap-1.5"
                            variant={active ? "secondary" : "default"}
                            disabled={active || busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await setSiteAppearance({ landing: t.id });
                                toast.success(`Tema landing “${t.name}” diterapkan`);
                              } catch (e) {
                                toast.error(
                                  e instanceof Error ? e.message : "Gagal menerapkan tema landing",
                                );
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            <Sparkles className="size-4" />
                            {active ? "Sedang dipakai" : "Terapkan"}
                          </Button>
                          <Button variant="outline" asChild>
                            <a href="/" target="_blank" rel="noreferrer">
                              Lihat
                            </a>
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Tema landing mengubah <b>halaman depan</b> (dan halaman lobby bila dibuka). Tema meja &amp;
                batu domino — termasuk latar seluruh halaman meja pada tema "Orado Gaple" — diatur
                di tab <b>Tampilan</b> dan <b>Tema Batu</b>, sedangkan warna halaman lain (login,
                berita, peringkat) diatur di tab <b>Tema Web</b>.
              </p>
            </TabsContent>

            {/* ── Waktu berpikir bot (semua mode) ── */}
            <TabsContent value="bot">
              <Card className="shadow-soft">
                <CardContent className="pt-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-muted-foreground">
                      Atur waktu berpikir bot <b>sebelum menurunkan batu</b>. Berlaku untuk semua
                      mode: 2v2 vs bot, 1v3 vs bot, dan bot di latihan online.
                      <b> Maksimal tetap {BOT_THINKING_MAX_SECONDS} detik.</b>
                    </p>
                    <Badge variant="secondary" className="text-[10px]">
                      Aktif: {botThinking === undefined ? "memuat…" : `${botThinking.seconds} detik`}
                    </Badge>
                  </div>

                  <div className="max-w-md rounded-xl border border-border/60 bg-muted/30 p-4">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="bot-seconds">Waktu berpikir bot</Label>
                      <span className="text-lg font-bold">{botSeconds} detik</span>
                    </div>
                    <Slider
                      id="bot-seconds"
                      className="mt-4"
                      min={BOT_THINKING_MIN_SECONDS}
                      max={BOT_THINKING_MAX_SECONDS}
                      step={1}
                      value={[botSeconds]}
                      onValueChange={(v) => setBotDraft(v[0] ?? BOT_THINKING_MIN_SECONDS)}
                    />
                    <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                      <span>{BOT_THINKING_MIN_SECONDS} detik</span>
                      <span>{BOT_THINKING_MAX_SECONDS} detik (maksimal)</span>
                    </div>
                    <Button
                      className="mt-4 gap-1.5"
                      disabled={botBusy || botDraft === null || botThinking === undefined}
                      onClick={async () => {
                        setBotBusy(true);
                        try {
                          const res = await setBotThinking({ seconds: botSeconds });
                          setBotDraft(null);
                          toast.success(`Waktu berpikir bot → ${res.seconds} detik`);
                        } catch (e) {
                          toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
                        } finally {
                          setBotBusy(false);
                        }
                      }}
                    >
                      <Timer className="size-4" />
                      Simpan waktu bot
                    </Button>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      {botDraft === null
                        ? "Geser slider lalu tekan Simpan."
                        : "Ada perubahan yang belum disimpan."}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}
      </main>

      {/* Dialog berita */}
      <Dialog open={newsDialog} onOpenChange={setNewsDialog}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{newsForm.id ? "Edit Berita" : "Tulis Berita"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-3">
              <div className="w-20">
                <Label>Emoji</Label>
                <Input
                  value={newsForm.imageEmoji}
                  onChange={(e) => setNewsForm((f) => ({ ...f, imageEmoji: e.target.value }))}
                  maxLength={4}
                />
              </div>
              <div className="flex-1">
                <Label>Judul</Label>
                <Input
                  value={newsForm.title}
                  onChange={(e) => setNewsForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Judul berita"
                />
              </div>
            </div>
            <div>
              <Label>Kategori</Label>
              <Select
                value={newsForm.category}
                onValueChange={(v) => setNewsForm((f) => ({ ...f, category: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Turnamen">Turnamen</SelectItem>
                  <SelectItem value="Event">Event</SelectItem>
                  <SelectItem value="Pengumuman">Pengumuman</SelectItem>
                  <SelectItem value="Tips">Tips</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Ringkasan</Label>
              <Input
                value={newsForm.summary}
                onChange={(e) => setNewsForm((f) => ({ ...f, summary: e.target.value }))}
                placeholder="Ringkasan singkat"
              />
            </div>
            <div>
              <Label>Isi</Label>
              <Textarea
                rows={6}
                value={newsForm.content}
                onChange={(e) => setNewsForm((f) => ({ ...f, content: e.target.value }))}
                placeholder="Isi berita…"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border/60 p-3">
              <div>
                <div className="text-sm font-medium">Publikasikan</div>
                <div className="text-xs text-muted-foreground">Tampilkan di halaman berita</div>
              </div>
              <Switch
                checked={newsForm.published}
                onCheckedChange={(v) => setNewsForm((f) => ({ ...f, published: v }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewsDialog(false)}>
              Batal
            </Button>
            <Button onClick={handleSaveNews} disabled={busy}>
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog turnamen */}
      <Dialog open={tDialog} onOpenChange={setTDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{tForm.id ? "Edit Turnamen" : "Turnamen Baru"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Nama</Label>
              <Input
                value={tForm.name}
                onChange={(e) => setTForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Piala Balak Emas"
              />
            </div>
            <div>
              <Label>Deskripsi</Label>
              <Textarea
                rows={3}
                value={tForm.description}
                onChange={(e) => setTForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Mode turnamen</Label>
                <Select
                  value={tForm.type}
                  onValueChange={(v) =>
                    setTForm((f) => ({ ...f, type: v as "single" | "partner" }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="single">Single — 1v3 (daftar sendiri)</SelectItem>
                    <SelectItem value="partner">Partner — 2v2 (lewat tim)</SelectItem>
                  </SelectContent>
                </Select>
                <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  {tForm.type === "partner"
                    ? "Pemain membentuk tim beranggotakan 2 orang; kapten yang mendaftarkan tim."
                    : "Semua pemain dapat mendaftar sendiri tanpa tim."}
                </p>
              </div>
              <div>
                <Label>{tForm.type === "partner" ? "Maks tim" : "Maks pemain"}</Label>
                <Input
                  type="number"
                  value={tForm.maxPlayers}
                  onChange={(e) => setTForm((f) => ({ ...f, maxPlayers: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Hadiah</Label>
                <Input
                  value={tForm.prizePool}
                  onChange={(e) => setTForm((f) => ({ ...f, prizePool: e.target.value }))}
                  placeholder="Rp 500.000"
                />
              </div>
              <div>
                <Label>Waktu mulai</Label>
                <Input
                  type="datetime-local"
                  value={tForm.startsAt}
                  onChange={(e) => setTForm((f) => ({ ...f, startsAt: e.target.value }))}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Pendaftaran turnamen selalu gratis untuk pemain. 5 menit sebelum{" "}
              <b>Waktu mulai</b> sistem menutup pendaftaran: bila kuota peserta
              (user + bot) belum terpenuhi, turnamen otomatis <b>Dibatalkan</b>;
              bila terpenuhi, bagan otomatis dibagi (mis. 16 peserta → 4 meja)
              dan peserta masuk lewat tombol <b>Masuk Ke Pertandingan</b>.
              Turnamen berstatus <b>Berlangsung</b> saat <b>Waktu mulai</b> tiba.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTDialog(false)}>
              Batal
            </Button>
            <Button onClick={handleSaveTournament} disabled={busy}>
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
