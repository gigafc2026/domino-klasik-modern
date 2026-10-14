import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LandscapeHint } from "@/components/LandscapeHint";
import { cn } from "@/lib/utils";
import { registrationClosesAt } from "@/lib/domino/tournament-timeline";
import { getSiteTheme, DEFAULT_SITE_THEME_ID, siteHeroStyle } from "@/lib/domino/site-themes";
import { randomBotIdentities, type Identity } from "../lib/domino/names";
import {
  ArrowLeft,
  Bot,
  CalendarDays,
  Clock,
  Gift,
  Play,
  Trophy,
  Users,
} from "lucide-react";

function sisa(ms: number): string {
  if (ms <= 0) return "sekarang";
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} jam ${m} menit`;
  if (m > 0) return `${m} menit ${s} detik`;
  return `${s} detik`;
}

const jam = (t: number) =>
  new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

export default function RuangTungguTurnamen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const tournament = useQuery(
    api.tournaments.get,
    id ? ({ id } as never) : "skip",
  );
  const allRegs = useQuery(api.admin.registrationsWithNames, {});
  const myRegs = useQuery(api.tournaments.myRegistrations, {});
  const enterTournament = useMutation(api.tournaments.enterTournament);
  const siteAppearance = useQuery(api.settings.getSiteAppearance, {});
  const siteTheme = getSiteTheme(siteAppearance?.theme ?? DEFAULT_SITE_THEME_ID);

  const [busy, setBusy] = useState(false);
  // Waktu & detik berjalan di-update dari efek (render tetap murni).
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);

  const handleEnter = async () => {
    if (!tournament) return;
    setBusy(true);
    try {
      const code = await enterTournament({ tournamentId: tournament._id });
      navigate(`/latihan-online?kode=${code}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal masuk pertandingan");
    } finally {
      setBusy(false);
    }
  };

  const shell = (children: ReactNode) => (
    <div className="relative min-h-dvh bg-background">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72"
        style={{
          background: `radial-gradient(60% 100% at 50% 0%, ${siteTheme.glow} 0%, transparent 70%)`,
        }}
      />
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 pt-safe backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-3 py-2 sm:px-4">
          <Link
            to="/"
            className="-mx-2 flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="size-5" /> Beranda
          </Link>
          <div className="flex min-w-0 items-center gap-2 text-sm font-semibold tracking-tight">
            <Trophy className="size-4 shrink-0 text-gold" />
            <span className="truncate">Ruang Tunggu Turnamen</span>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl space-y-4 px-3 pb-14 pt-4 sm:px-4 sm:pb-16 sm:pt-6 landscape-short:pb-8 landscape-short:pt-3">
        {children}
      </main>
      <LandscapeHint />
    </div>
  );

  // Identitas bot (nama Indonesia + foto) stabil antar-render — hanya dihitung ulang saat jumlah bot berubah.
  const botCount = tournament?.bots ?? 0;
  const botIdentities = useMemo<Identity[]>(
    () => randomBotIdentities(botCount),
    [botCount],
  );

  if (tournament === undefined) {
    return shell(
      <p className="py-16 text-center text-sm text-muted-foreground">
        Memuat ruang tunggu…
      </p>,
    );
  }
  if (tournament === null) {
    return shell(
      <Card className="mx-auto max-w-md shadow-soft">
        <CardContent className="pt-6 text-center">
          <p className="text-sm">Turnamen tidak ditemukan.</p>
          <Button asChild className="mt-4" variant="outline">
            <Link to="/">Kembali ke beranda</Link>
          </Button>
        </CardContent>
      </Card>,
    );
  }

  const t = tournament;

  const isPartner = t.type === "partner";
  const regs = (allRegs ?? []).filter((r) => r.tournamentId === t._id);
  const info = new Map<string, { name: string; image: string | null }>(
    regs.map((r) => [r.userId, { name: r.name, image: r.image }]),
  );
  const nameOf = (uid: string) => info.get(uid)?.name ?? "Pemain";
  const imageOf = (uid: string) => info.get(uid)?.image ?? null;
  const registered = myRegs?.some((r) => r.tournamentId === t._id) ?? false;
  const bots = t.bots ?? 0;

  const count = isPartner
    ? new Set(regs.map((r) => r.teamId ?? r.userId)).size + bots
    : regs.length + bots;
  const bracket = t.bracket && t.bracket.length > 0 ? t.bracket : null;
  const myId = user?._id;
  const closesAt = registrationClosesAt(t.startsAt);
  const dimulai = t.startsAt > now;
  const quotaPenuh = count >= t.maxPlayers;

  const statusBadge = (
    <Badge
      variant={
        t.status === "cancelled"
          ? "destructive"
          : t.status === "open"
            ? "secondary"
            : "outline"
      }
      className="text-[10px]"
    >
      {t.status === "open"
        ? "Dibuka"
        : t.status === "ongoing"
          ? "Berlangsung"
          : t.status === "cancelled"
            ? "Dibatalkan"
            : "Selesai"}
    </Badge>
  );

  // ── Roster: peserta terdaftar (manusia/tim) + bot, urut pendaftaran ──
  const roster: { key: string; label: string; sub?: string; image: string | null; mine: boolean }[] = [];
  if (isPartner) {
    const order: string[] = [];
    const teams = new Map<string, typeof regs>();
    for (const r of regs) {
      const key = String(r.teamId ?? r.userId);
      if (!teams.has(key)) {
        teams.set(key, []);
        order.push(key);
      }
      teams.get(key)!.push(r);
    }
    for (const key of order) {
      const members = teams.get(key)!;
      roster.push({
        key,
        label: members.map((m) => m.name).join(" + "),
        sub: "Tim",
        image: members[0]?.image ?? null,
        mine: members.some((m) => m.userId === myId),
      });
    }
  } else {
    for (const r of regs)
      roster.push({
        key: r.userId,
        label: r.name,
        image: r.image,
        mine: r.userId === myId,
      });
  }

  const hero = (
    <div
      className="relative overflow-hidden rounded-3xl border border-emerald-950/60 p-6 shadow-soft landscape-short:p-4"
      style={siteHeroStyle(siteTheme)}
    >
      <div className="pointer-events-none absolute inset-0 rounded-3xl shadow-[inset_0_2px_30px_rgba(0,0,0,0.45)]" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {t.name}
            </h1>
            {statusBadge}
          </div>
          <p className="mt-1 max-w-xl text-sm leading-5 text-white/70">
            {t.description}
          </p>
        </div>
        <div className="text-right text-xs text-white/70">
          <div className="flex items-center justify-end gap-1.5">
            <Gift className="size-3.5 text-gold" /> Hadiah:{" "}
            <b className="text-white">{t.prizePool}</b>
          </div>
          <div className="mt-1 flex items-center justify-end gap-1.5">
            <CalendarDays className="size-3.5" />{" "}
            {new Date(t.startsAt).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "long",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-white/60">
            <Clock className="size-3.5" /> Bagan dibagi otomatis
          </div>
          <div className="mt-1 text-sm font-semibold text-white">
            {bracket || t.status !== "open"
              ? "Sudah dibagi"
              : now === 0
                ? "…"
                : `${jam(closesAt)} · ${sisa(closesAt - now)}`}
          </div>
          <div className="text-[11px] text-white/60">
            5 menit sebelum turnamen mulai
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-white/60">
            <Trophy className="size-3.5" /> Turnamen dimulai
          </div>
          <div className="mt-1 text-sm font-semibold text-white">
            {now === 0
              ? "…"
              : dimulai
                ? `${jam(t.startsAt)} · ${sisa(t.startsAt - now)}`
                : t.status === "completed"
                  ? "Turnamen selesai"
                  : "Sedang berlangsung"}
          </div>
          <div className="text-[11px] text-white/60">
            {isPartner ? "Partner 2v2 — per tim" : "Single 1v3 — per pemain"}
          </div>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs text-white/70">
          <span className="flex items-center gap-1.5">
            <Users className="size-3.5" /> Peserta terdaftar:{" "}
            <b className="text-white">
              {count}/{t.maxPlayers}
            </b>{" "}
            {isPartner ? "tim" : "pemain"}
            {bots > 0 && <span className="text-gold">· {bots} bot</span>}
          </span>
          <span>{quotaPenuh ? "Kuota penuh" : `Kurang ${t.maxPlayers - count} lagi`}</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/30">
          <div
            className={cn("h-full rounded-full transition-all", quotaPenuh ? "bg-gold" : "bg-primary")}
            style={{ width: `${Math.min(100, (count / Math.max(1, t.maxPlayers)) * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );

  // ── Isi ruang tunggu sesuai fase ─────────────────────────────────────
  let body: ReactNode;

  if (t.status === "cancelled") {
    body = (
      <Card className="shadow-soft">
        <CardContent className="pt-6">
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
            <b className="text-destructive">Turnamen dibatalkan.</b>{" "}
            Saat batas tutup pendaftaran (5 menit sebelum mulai), kuota peserta
            (user/bot) belum terpenuhi — total {count} dari {t.maxPlayers}{" "}
            {isPartner ? "tim" : "pemain"}.
          </div>
          <h2 className="mt-5 flex items-center gap-2 text-sm font-semibold">
            <Users className="size-4 text-primary" /> Peserta yang terdaftar saat
            dibatalkan
          </h2>
          <RosterList roster={roster} bots={bots} isPartner={isPartner} botIdentities={botIdentities} />
        </CardContent>
      </Card>
    );
  } else if (!bracket) {
    body = (
      <Card className="shadow-soft">
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Users className="size-4 text-primary" /> Ruang Tunggu —{" "}
              {count} {isPartner ? "tim" : "pemain"} siap
            </h2>
            <Badge variant="secondary" className="text-[10px]">
              Bagan dibagi {jam(closesAt)}
            </Badge>
          </div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Seluruh {isPartner ? "tim" : "pemain"} dan bot yang terdaftar masuk ke
            ruang tunggu ini (maksimal {t.maxPlayers}). Sistem membagi bagan
            pertandingan otomatis 5 menit sebelum turnamen dimulai — misalnya{" "}
            {t.maxPlayers} peserta menjadi {Math.max(1, Math.ceil(t.maxPlayers / 4))}{" "}
            meja.
          </p>
          <RosterList roster={roster} bots={bots} isPartner={isPartner} botIdentities={botIdentities} />
          {registered ? (
            <p className="mt-4 rounded-xl border border-gold/30 bg-gold/5 p-3 text-xs leading-5 text-muted-foreground">
              <b className="text-gold">Menunggu pembagian bagan…</b> Setelah batas
              tutup pendaftaran, tombol <b className="text-foreground">Masuk Ke
              Pertandingan</b> akan muncul di halaman ini.
            </p>
          ) : (
            <p className="mt-4 rounded-xl border border-border p-3 text-xs leading-5 text-muted-foreground">
              Anda bukan peserta turnamen ini. Daftar dulu dari halaman utama sebelum
              pendaftaran ditutup.
            </p>
          )}
        </CardContent>
      </Card>
    );
  } else {
    body = (
      <Card className="shadow-soft">
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Trophy className="size-4 text-gold" /> Bagan Pertandingan —{" "}
              {bracket.length} meja
            </h2>
            <Badge variant="secondary" className="text-[10px]">
              {count} {isPartner ? "tim" : "pemain"} · {bracket.length} meja
            </Badge>
          </div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Bagian otomatis 5 menit sebelum jadwal: {count}{" "}
            {isPartner ? "tim" : "pemain"} dibagi menjadi {bracket.length} meja
            pertandingan. Kursi kosong diisi otomatis saat pertandingan dimulai.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {bracket.map((entry, tableIdx) => {
              const mine = myId != null && entry.playerIds.includes(myId);
              const botOffset = bracket
                .slice(0, tableIdx)
                .reduce((sum, e) => sum + e.botSlots.length, 0);
              return (
                <div
                  key={entry.code}
                  className={cn(
                    "rounded-2xl border p-3",
                    mine
                      ? "border-gold/60 bg-gold/5 shadow-soft"
                      : "border-border bg-card",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      <Trophy className="size-3.5 text-gold" /> Meja {entry.no}
                    </span>
                    {mine && (
                      <Badge className="bg-gold text-[10px] text-black">Meja Anda</Badge>
                    )}
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {[0, 1, 2, 3].map((i) => {
                      const uid = entry.playerIds[i];
                      const isBot = !uid && entry.botSlots.includes(i);
                      const bot = isBot
                        ? botIdentities[
                            botOffset + entry.botSlots.filter((s) => s < i).length
                          ]
                        : undefined;
                      return (
                        <li key={i} className="flex items-center gap-2 text-xs">
                          {uid ? (
                            <>
                              <Avatar className="size-6">
                                <AvatarImage
                                  src={imageOf(uid) ?? undefined}
                                  alt={nameOf(uid)}
                                  className="object-cover"
                                />
                                <AvatarFallback className="bg-primary/20 text-[10px]">
                                  {nameOf(uid).trim().slice(0, 1).toUpperCase() || "?"}
                                </AvatarFallback>
                              </Avatar>
                              <span className={cn(uid === myId && "font-semibold text-gold")}>
                                {nameOf(uid)}
                                {uid === myId && " (Anda)"}
                              </span>
                            </>
                          ) : isBot ? (
                            <>
                              <span className="flex size-6 items-center justify-center rounded-full bg-muted">
                                <Bot className="size-3.5 text-muted-foreground" />
                              </span>
                              <span className="text-xs font-semibold">
                                {bot?.name ?? "Bot"}
                              </span>
                              <Avatar className="size-4">
                                <AvatarImage
                                  src={bot?.avatar ?? undefined}
                                  alt={bot?.name ?? ""}
                                  className="object-cover"
                                />
                                <AvatarFallback className="bg-muted text-[10px]">
                                  {bot?.name?.trim().slice(0, 1).toUpperCase() ?? "?"}
                                </AvatarFallback>
                              </Avatar>
                            </>
                          ) : (
                            <span className="pl-7 text-muted-foreground/60">
                              Menunggu peserta…
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>

          {registered && t.status !== "completed" ? (
            <Button className="mt-5 w-full" size="lg" disabled={busy} onClick={handleEnter}>
              <Play className="mr-2 size-4" />
              {busy ? "Membuka meja…" : "Masuk Ke Pertandingan"}
            </Button>
          ) : (
            <p className="mt-5 rounded-xl border border-border p-3 text-xs leading-5 text-muted-foreground">
              {t.status === "completed"
                ? "Turnamen sudah selesai."
                : "Anda bukan peserta turnamen ini — bagan hanya dapat diikuti oleh peserta terdaftar."}
            </p>
          )}
          {!dimulai && t.status !== "completed" && (
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
              Pertandingan meja dimulai otomatis sesuai jadwal ({jam(t.startsAt)}).
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  return shell(
    <>
      {hero}
      {body}
    </>,
  );
}

/** Daftar chip peserta (manusia/tim) + chip bot — sama seperti isi ruang tunggu. */
function RosterList({
  roster,
  bots,
  isPartner,
  botIdentities,
}: {
  roster: { key: string; label: string; sub?: string; image: string | null; mine: boolean }[];
  bots: number;
  isPartner: boolean;
  botIdentities: Identity[];
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {roster.map((p) => (
        <div
          key={p.key}
          className={cn(
            "flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-sm",
            p.mine
              ? "border-gold/70 bg-gold/10 font-semibold"
              : "border-border bg-card/60",
          )}
        >
          <Avatar className="size-6">
            <AvatarImage src={p.image ?? undefined} alt={p.label} className="object-cover" />
            <AvatarFallback className="bg-primary/20 text-[10px]">
              {p.label.trim().slice(0, 1).toUpperCase() || "?"}
            </AvatarFallback>
          </Avatar>
          <span className="max-w-40 truncate">{p.label}</span>
          {p.sub && <span className="text-[10px] text-muted-foreground">{p.sub}</span>}
          {p.mine && <span className="text-[10px] font-bold text-gold">ANDA</span>}
        </div>
      ))}
      {Array.from({ length: bots }, (_, i) => {
        const b = botIdentities[i];
        const label = b?.name ?? `Bot ${i + 1}`;
        return (
          <div
            key={`bot-${i}`}
            className="flex items-center gap-2 rounded-full border border-dashed border-border bg-muted/30 py-1.5 pl-1.5 pr-3 text-sm text-muted-foreground"
          >
            <span className="relative">
              <Avatar className="size-6">
                <AvatarImage
                  src={b?.avatar ?? undefined}
                  alt={label}
                  className="object-cover"
                />
                <AvatarFallback className="bg-muted text-[10px]">
                  {label.trim().slice(0, 1).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="absolute -right-0.5 -bottom-0.5 flex size-3.5 items-center justify-center rounded-full bg-background ring-1 ring-border">
                <Bot className="size-2.5 text-muted-foreground" />
              </span>
            </span>
            <span className="max-w-32 truncate">{label}</span>
            {isPartner && <span className="text-[10px]">tim</span>}
          </div>
        );
      })}
      {roster.length === 0 && bots === 0 && (
        <p className="text-sm text-muted-foreground">Belum ada peserta terdaftar.</p>
      )}
    </div>
  );
}
