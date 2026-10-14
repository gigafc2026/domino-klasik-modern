import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useRoundEndSequence } from "@/hooks/use-round-end-sequence";
import { RoundCountdown } from "@/components/RoundCountdown";
import { FullscreenButton } from "@/components/FullscreenButton";
import { LandscapeHint } from "@/components/LandscapeHint";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { DominoTile } from "@/lib/domino/DominoTile";
import { BoardView, type DropZoneInfo } from "@/lib/domino/BoardView";
import { useDominoTheme } from "@/lib/domino/theme-context";
import { feltStyle, troughStyle, woodStyle } from "@/lib/domino/themes";
import { DominoPageFrame } from "@/lib/domino/DominoPageFrame";
import { Seat, RemainingHands, TeamScoreboard } from "@/pages/Meja";
import { SingleSeat, Standings, RemainingSingle } from "@/pages/Single";
import { TARGET_SCORE, balakForRound, type Tile } from "@/lib/domino/engine";
import type { GameState } from "@/lib/domino/game";
import type { SingleState } from "@/lib/domino/single";
import { ArrowLeft, Bot, Crown, Eye, EyeOff, Loader2, LogOut, Trophy, Users } from "lucide-react";
import { useNavigate } from "react-router";
import { cn, safeAreaInsets } from "@/lib/utils";
import { avatarGender } from "@/lib/avatars";
import { graceEndsAt } from "@/lib/domino/tournament-timeline";
import { useBotThinkingMs } from "@/hooks/use-bot-thinking";
import { toast } from "sonner";
import {
  initAudio,
  playCrowdRoar,
  playPass,
  playRoundEnd,
  playTick,
  playTilePlace,
  playTurnChime,
  playVictory,
} from "@/lib/domino/sounds";

type RoomView = {
  code: string;
  title: string | null;
  mode: "ganda" | "single";
  status: "waiting" | "playing" | "finished";
  mySlot: number;
  playerIds: (string | null)[];
  botSlots: number[];
  absentSlots: number[];
  names: (string | null)[];
  avatars: (string | null)[];
  tournamentId: string | null;
  tournamentStartsAt: number | null;
  state: (GameState | SingleState) & { counts?: number[] } | null;
} | null;

export default function MejaOnline() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState<string | null>(
    () => new URLSearchParams(window.location.search).get("kode"),
  );
  const [roomTitle, setRoomTitle] = useState("");
  const [roomMode, setRoomMode] = useState<"ganda" | "single">("ganda");
  const [drag, setDrag] = useState<{ tile: Tile } | null>(null);
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);
  const [hoverSide, setHoverSide] = useState<"left" | "right" | null>(null);
  // Opsi admin: intip kartu pemain lain saat ikut bermain.
  const [peek, setPeek] = useState(false);
  // Waktu berpikir bot — dapat diatur admin (1–30 detik) di dasbor.
  const botDelayMs = useBotThinkingMs();
  const theme = useDominoTheme();
  // Mode layar penuh (tema "Kasino Hijau Emas"): meja memakai seluruh layar,
  // padding dirapatkan, dan batu tangan/meja lebih besar — ideal di HP full screen.
  const wide = theme.immersive === true;

  const createRoom = useMutation(api.practice.createRoom);
  const joinRoom = useMutation(api.practice.joinRoom);
  const leaveRoom = useMutation(api.practice.leaveRoom);
  const toggleBotSlot = useMutation(api.practice.toggleBotSlot);
  const startGame = useMutation(api.practice.startGame);
  const playMove = useMutation(api.practice.playMove);
  const passMove = useMutation(api.practice.passMove);
  const nextRound = useMutation(api.practice.nextRound);
  const timeoutMove = useMutation(api.practice.timeoutMove);
  const botStep = useMutation(api.practice.botStep);
  const takeOverSeat = useMutation(api.practice.takeOverSeat);

  const room = useQuery(api.practice.view, roomCode ? { code: roomCode, peek } : "skip") as RoomView;
  const openRooms = useQuery(api.practice.listOpen, roomCode ? "skip" : {}) as
    | {
        code: string;
        title: string | null;
        mode: "ganda" | "single";
        names: (string | null)[];
        tournamentId: string | null;
      }[]
    | undefined;
  const isAdmin = user?.role === "admin";

  const state = room?.state ?? null;
  const isSingle = room?.mode === "single";
  // Setelah ronde berakhir: hasil skor muncul → hitung mundur 10 detik tampil →
  // ronde berikutnya otomatis dimulai, tanpa tombol "Lanjut ronde".
  // Bila set/permainan selesai (mis. ada yang mencapai 101), TIDAK ada hitung
  // mundur — pemain memilih "Main lagi" atau "Kembali ke beranda".
  const roundEnded =
    state !== null && (
      state.phase === "roundEnd" ||
      state.phase === "setEnd" ||
      state.phase === "gameEnd"
    );
  // Set/permainan selesai (mis. ada yang mencapai 101) → hasil akhir tanpa hitung mundur.
  const scoreFinal =
    state !== null && (state.phase === "setEnd" || state.phase === "gameEnd");
  // Urutan: batu terakhir → hasil skor muncul → hitung mundur 10 detik tampil →
  // ronde berikutnya mulai otomatis (hanya bila belum ada yang mencapai 101).
  const { show: showScore, remaining: nextIn } = useRoundEndSequence({
    ended: roundEnded,
    final: scoreFinal,
  });

  // Tautan ?kode= dari admin: gabung otomatis bila masih ada kursi kosong.
  const autoJoinTried = useRef(false);
  useEffect(() => {
    if (!roomCode || !room || autoJoinTried.current) return;
    if (room.status !== "waiting" || room.mySlot !== -1) return;
    autoJoinTried.current = true;
    joinRoom({ code: roomCode }).catch((e) => {
      toast.error(e instanceof Error ? e.message : "Gagal gabung ruang");
      setRoomCode(null);
    });
  }, [roomCode, room, joinRoom]);

  // Hitung mundur habis → ronde berikutnya otomatis dimulai tanpa klik (sekali saja).
  const advancedRef = useRef(false);
  useEffect(() => {
    if (nextIn === null) {
      advancedRef.current = false;
      return;
    }
    if (nextIn === 0 && !advancedRef.current) {
      advancedRef.current = true;
      if (roomCode) void nextRound({ code: roomCode });
    }
  }, [nextIn, nextRound, roomCode]);

  // ── Linimasa turnamen: peserta telat mengambil alih kursinya dari bot ──
  useEffect(() => {
    if (!roomCode || !room || room.status !== "playing") return;
    if (room.mySlot === -1 || !room.botSlots.includes(room.mySlot)) return;
    takeOverSeat({ code: roomCode }).catch(() => {});
  }, [roomCode, room, takeOverSeat]);

  // ── Suara: aktifkan + deteksi perubahan ──────────────────────────────
  const audioPrev = useRef<{ turn: number; phase: string; count: number; passStreak: number } | null>(null);
  useEffect(() => {
    const h = () => initAudio();
    window.addEventListener("pointerdown", h, { once: true });
    window.addEventListener("keydown", h, { once: true });
    return () => {
      window.removeEventListener("pointerdown", h);
      window.removeEventListener("keydown", h);
    };
  }, []);
  useEffect(() => {
    if (!state) {
      audioPrev.current = null;
      return;
    }
    const count = state.board.left.length + state.board.right.length;
    const prev = audioPrev.current;
    audioPrev.current = { turn: state.turn, phase: state.phase, count, passStreak: state.passStreak };
    if (!prev) return;
    if (state.phase === "playing") {
      const placed = count !== prev.count;
      const turnChanged = prev.phase === "playing" && prev.turn !== state.turn;
      // Lewat = giliran berpindah tanpa batu baru, atau passStreak bertambah.
      const streakGain = Math.max(0, state.passStreak - prev.passStreak);
      const passes = Math.max(streakGain, turnChanged && !placed ? 1 : 0);
      if (placed) playTilePlace();
      // Saat lewat: "Lewat" diucapkan satu per satu sesuai jumlah pemain,
      // dengan suara sesuai avatar pemain yang lewat (pria serak / wanita lembut).
      const total = state.players.length;
      for (let i = 0; i < passes; i++) {
        const seat = (prev.turn + i) % total;
        playPass(avatarGender(state.players[seat]?.avatar));
      }
      if (passes === 0 && turnChanged) playTurnChime();
    }
    if (state.phase === "roundEnd" && prev.phase === "playing") {
      const special =
        state.roundResult?.kind === "habis_dua_ujung" ||
        state.roundResult?.kind === "habis_balak_sempurna";
      if (special) {
        // Sorak + teriakan "Orado" mengikuti avatar penyelesai batu terakhir:
        // laki-laki → orang tua serak, perempuan → wanita lembut.
        // Mode 2v2 menyimpan winnerPlayerIdx; mode single menyimpan winnerIdx.
        const rr = state.roundResult as
          | { winnerPlayerIdx?: number | null; winnerIdx?: number | null }
          | null;
        const fin = rr?.winnerPlayerIdx ?? rr?.winnerIdx ?? null;
        const avatar = state.players[fin ?? -1]?.avatar ?? (fin === 0 ? user?.image : undefined);
        playCrowdRoar(avatarGender(avatar));
      } else playRoundEnd();
    }
    if ((state.phase === "setEnd" || state.phase === "gameEnd") && prev.phase !== state.phase)
      playVictory();
  }, [state]);

  // ── Driver bot: satu langkah per 5 detik selama giliran bot ──────────
  // Kursi pemain yang KELUAR (absent) di mode single dijalankan bot otomatis
  // setelah 30 detik; mode 2v2 tidak memakai bot (penalti timeout).
  const botDriving = useRef(false);
  useEffect(() => {
    if (!roomCode || !state || room?.status !== "playing") return;
    if (state.phase !== "playing" || !state.players[state.turn]?.isBot) return;
    const absentTurn = (room?.absentSlots ?? []).includes(state.turn);
    if (absentTurn && !isSingle) return;
    if (botDriving.current) return;
    botDriving.current = true;
    const elapsed = Date.now() - state.turnStartedAt;
    const delay = absentTurn ? Math.max(400, 30_000 - elapsed) : botDelayMs;
    const t = window.setTimeout(async () => {
      try {
        await botStep({ code: roomCode });
      } catch {
        /* ruang mungkin sudah tidak ada */
      } finally {
        botDriving.current = false;
      }
    }, delay);
    return () => {
      window.clearTimeout(t);
      botDriving.current = false;
    };
  }, [roomCode, state, room?.status, botStep, botDelayMs]);

  // ── Tick 1 detik: hitung mundur & deteksi timeout tetap jalan walau tidak
  // ada update server (Convex hanya push saat dokumen berubah).
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  // ── Penalti timeout giliran saya ─────────────────────────────────────
  const timeoutFired = useRef<number | null>(null);
  useEffect(() => {
    if (!roomCode || !state || state.phase !== "playing") return;
    const slot = room?.mySlot ?? -1;
    // Mode 2v2: giliran kursi pemain yang keluar → penalti timeout dijalankan
    // dari klien pemain mana pun yang masih berada di meja.
    const absentTurn =
      !isSingle && (room?.absentSlots ?? []).includes(state.turn);
    if (state.turn !== slot && !absentTurn) return;
    const remaining = 30 - Math.floor((Date.now() - state.turnStartedAt) / 1000);
    if (remaining > 0) return;
    if (timeoutFired.current === state.turnStartedAt) return;
    timeoutFired.current = state.turnStartedAt;
    void timeoutMove({ code: roomCode });
  }, [roomCode, state, room?.mySlot, timeoutMove, tick]);

  // ── Sadarkan waktu: detikan tegas di 5 detik terakhir giliran saya ──
  const tickedSecond = useRef<number | null>(null);
  useEffect(() => {
    if (!isSingle || !state || state.phase !== "playing" || state.turn !== (room?.mySlot ?? -1)) {
      tickedSecond.current = null;
      return;
    }
    const remaining = 30 - Math.floor((Date.now() - state.turnStartedAt) / 1000);
    if (remaining > 5 || remaining <= 0) {
      tickedSecond.current = null;
      return;
    }
    if (tickedSecond.current === remaining) return;
    tickedSecond.current = remaining;
    playTick(remaining);
  }, [isSingle, state, room?.mySlot, tick]);

  // ── Drag & drop ──────────────────────────────────────────────────────
  const mySlot = room?.mySlot ?? 0;
  const legal = (() => {
    if (!state || state.phase !== "playing" || state.turn !== mySlot || mySlot < 0) return [];
    const hand = state.players[mySlot].hand;
    const first = state.board.left.length + state.board.right.length === 0;
    const ends: [number, number] | null = first
      ? null
      : [
          state.board.left[0]?.a ?? state.board.right[0]!.a,
          state.board.right[state.board.right.length - 1]?.b ??
            state.board.left[state.board.left.length - 1]!.b,
        ];
    const n = balakForRound(state.round - 1);
    const moves: { tile: Tile; side: "left" | "right" }[] = [];
    for (const t of hand) {
      if (first) {
        if (t.a === n && t.b === n) moves.push({ tile: t, side: "right" });
      } else if (ends) {
        if (t.a === ends[0] || t.b === ends[0]) moves.push({ tile: t, side: "left" });
        if (t.a === ends[1] || t.b === ends[1]) moves.push({ tile: t, side: "right" });
      }
    }
    return moves;
  })();
  const myTurnPlayable = new Set(legal.map((m) => `${m.tile.a}-${m.tile.b}`));
  const dragSides = drag
    ? legal.filter((m) => m.tile.a === drag.tile.a && m.tile.b === drag.tile.b).map((m) => m.side)
    : [];

  useEffect(() => {
    if (!drag || !roomCode) return;
    const onMove = (e: PointerEvent) => {
      setGhostPos({ x: e.clientX, y: e.clientY });
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const zone = el?.closest?.("[data-drop-side]");
      setHoverSide(zone ? (zone.getAttribute("data-drop-side") as "left" | "right") : null);
    };
    const onUp = (e: PointerEvent) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const zone = el?.closest?.("[data-drop-side]");
      const side = zone ? (zone.getAttribute("data-drop-side") as "left" | "right") : null;
      if (
        side &&
        legal.some((m) => m.tile.a === drag.tile.a && m.tile.b === drag.tile.b && m.side === side)
      ) {
        void playMove({ code: roomCode, a: drag.tile.a, b: drag.tile.b, side });
      }
      setDrag(null);
      setGhostPos(null);
      setHoverSide(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [drag, legal, roomCode, playMove]);

  // Lewat otomatis: tidak ada batu yang cocok → giliran dilewati otomatis
  // (tombol Lewat sudah dibuang dari baris tangan; pass tetap sah — pass palsu
  // diblokir server. Kursi bot/absen tetap ditangani driver bot, bukan efek ini.)
  useEffect(() => {
    if (!roomCode || !state || state.phase !== "playing") return;
    if (state.turn !== mySlot || mySlot < 0) return;
    if (state.players[mySlot]?.isBot || room?.absentSlots.includes(mySlot)) return;
    if (legal.length > 0) return;
    const t = window.setTimeout(() => void passMove({ code: roomCode }), 1100);
    return () => window.clearTimeout(t);
  }, [roomCode, state, mySlot, legal.length, passMove, room]);

  const startDrag = (t: Tile) => (e: ReactPointerEvent) => {
    if (!myTurnPlayable.has(`${t.a}-${t.b}`)) return;
    e.preventDefault();
    setDrag({ tile: t });
    setGhostPos({ x: e.clientX, y: e.clientY });
  };

  // Kembali ke room yang ditinggalkan di tengah permainan (mengangkat sanksi).
  const returnToAbandoned = async () => {
    const target = user?.leftRoomCode;
    if (!target) return;
    try {
      const c = await joinRoom({ code: target });
      setRoomCode(c);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal kembali ke room");
    }
  };

  if (!user) {
    return (
      <DominoPageFrame className="items-center justify-center text-sm text-muted-foreground">
        Memuat…
      </DominoPageFrame>
    );
  }

  // ── Lobi: buat / gabung ruang ────────────────────────────────────────
  if (!roomCode) {
    return (
      <DominoPageFrame>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-3 py-2 sm:px-4 sm:py-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="size-10 shrink-0"
              aria-label="Kembali ke beranda"
              onClick={() => navigate("/")}
            >
              <ArrowLeft className="size-5" />
            </Button>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">Latihan Online 2v2</div>
              <div className="text-xs text-muted-foreground">
                Bertimur dengan pemain lain melawan tim lawan
              </div>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-3xl px-3 py-5 sm:px-4 sm:py-8">
          {user.leftRoomCode && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-950/40 px-4 py-3">
              <p className="text-xs leading-5 text-rose-100">
                <b>Sanksi aktif</b> — Anda keluar dari room{" "}
                <b className="text-gold">{user.leftRoomCode}</b> di tengah
                permainan. Anda hanya bisa kembali ke room itu; gabung room lain
                diblokir sampai permainan di sana selesai.
              </p>
              <Button
                size="sm"
                className="bg-rose-500 text-white hover:bg-rose-600"
                onClick={() => void returnToAbandoned()}
              >
                Kembali ke room {user.leftRoomCode}
              </Button>
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="shadow-soft">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2">
                  <Users className="size-5 text-primary" />
                  <h2 className="font-semibold">Gabung ruang</h2>
                </div>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  Pilih ruang buatan admin dari daftar di bawah — tidak perlu kode.
                </p>
                <div className="mt-5 space-y-2">
                  {openRooms === undefined && (
                    <p className="text-xs text-muted-foreground">Memuat ruang…</p>
                  )}
                  {openRooms?.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      Belum ada ruang menunggu — tunggu admin membuat ruang.
                    </p>
                  )}
                  {openRooms?.map((r) => (
                    <button
                      key={r.code}
                      onClick={async () => {
                        try {
                          const code = await joinRoom({ code: r.code });
                          setRoomCode(code);
                        } catch (e) {
                          toast.error(e instanceof Error ? e.message : "Gagal gabung");
                        }
                      }}
                      className="flex w-full items-center justify-between rounded-xl border border-border/60 bg-card px-3 py-2 text-left transition-colors hover:border-primary/50"
                    >
                      <span className="flex items-center gap-1.5 font-semibold">
                        {r.title ?? `Ruang ${r.code}`}
                        {r.tournamentId && (
                          <span className="rounded border border-gold/40 px-1 py-0.5 text-[10px] font-medium text-gold">
                            Turnamen
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        <span className="mr-1.5 rounded border border-border/60 px-1 py-0.5 text-[10px]">
                          {r.mode === "single" ? "Single" : "2v2"}
                        </span>
                        {r.names.filter(Boolean).length}/4 pemain
                      </span>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-soft">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2">
                  <Crown className="size-5 text-gold" />
                  <h2 className="font-semibold">{isAdmin ? "Buat ruang" : "Ruang dibuat admin"}</h2>
                </div>
                {isAdmin ? (
                  <>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      Beri judul ruang lalu pilih mode — <b>2v2</b> (beregu) atau <b>Single</b>
                      (4 pemain bebas, pertama capai 101). Slot kosong diisi bot saat mulai.
                    </p>
                    <div className="mt-4 flex gap-2">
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
                      />
                      <Button
                        className="shrink-0 bg-gold text-emerald-950 hover:bg-gold/90"
                        disabled={!roomTitle.trim()}
                        onClick={async () => {
                          try {
                            const code = await createRoom({ title: roomTitle, mode: roomMode });
                            setRoomTitle("");
                            setRoomCode(code);
                          } catch (e) {
                            toast.error(e instanceof Error ? e.message : "Gagal buat ruang");
                          }
                        }}
                      >
                        Buat
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    Mode user vs user memakai ruang yang dibuat admin. Pilih judul ruang yang kamu
                    kenal dari daftar di kiri untuk bergabung.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </DominoPageFrame>
    );
  }

  const code = roomCode;
  const invalidate = () => setRoomCode(null);
  // Keluar dari meja: bila permainan SUDAH berjalan, kursi ditinggalkan sesuai
  // aturan mode (single → bot otomatis 30 detik; 2v2 → penalti timeout +11/101)
  // dan ruangnya TETAP tersimpan — pertandingan diteruskan pemain lain.
  const exitTable = async () => {
    if (roomCode && room && room.status === "playing" && room.mySlot !== -1) {
      try {
        await leaveRoom({ code: roomCode });
      } catch {
        /* abaikan */
      }
    }
    invalidate();
  };

  // ── Ruang tunggu ─────────────────────────────────────────────────────
  if (!room || room.status === "waiting") {
    const slots = room?.playerIds ?? [null, null, null, null];
    const botSlots = room?.botSlots ?? [];
    const names = room?.names ?? [null, null, null, null];
    const avatars = room?.avatars ?? [null, null, null, null];
    return (
      <DominoPageFrame>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-3 py-2 sm:px-4 sm:py-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="size-10 shrink-0"
              aria-label="Keluar dari ruang tunggu"
              onClick={() => void exitTable()}
            >
              <ArrowLeft className="size-5" />
            </Button>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">Ruang tunggu</div>
              <div className="text-xs text-muted-foreground">
                Undang pemain lain ke ruang ini
              </div>
            </div>
          </div>
          <Badge variant="outline" className="gap-1.5 border-gold/40 text-gold">
            <Users className="size-3.5" /> {slots.filter(Boolean).length}/4
          </Badge>
        </header>
        <main className="mx-auto w-full max-w-2xl px-3 py-5 sm:px-4 sm:py-8">
          <Card className="shadow-soft">
            <CardContent className="pt-6">
              <div className="mb-4 text-center">
                <div className="text-xs uppercase tracking-widest text-muted-foreground">Ruang</div>
                <div className="mt-1 text-3xl font-black text-gold">{room?.title ?? `Ruang ${code}`}</div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-1 gap-1.5 text-xs text-muted-foreground"
                  onClick={async () => {
                    const link = `${window.location.origin}/latihan-online?kode=${code}`;
                    try {
                      await navigator.clipboard.writeText(link);
                      toast.success("Tautan undangan disalin");
                    } catch {
                      toast.info(link);
                    }
                  }}
                >
                  Salin tautan undangan
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {slots.map((id, i) => {
                  const isBot = botSlots.includes(i);
                  const isMe = id === user._id;
                  return (
                    <div
                      key={i}
                      className={cn(
                        "flex items-center justify-between rounded-xl border p-3",
                        isBot
                          ? "border-gold/40 bg-gold/5"
                          : id
                            ? "border-primary/40 bg-primary/5"
                            : "border-dashed border-border",
                      )}
                    >
                      <div className="flex items-center gap-2">
                        {id && !isBot && avatars[i] ? (
                          <Avatar className="size-8 shrink-0 ring-1 ring-white/15">
                            <AvatarImage
                              src={avatars[i]!}
                              alt={names[i] ?? "Pemain"}
                              className="object-cover"
                            />
                            <AvatarFallback className="bg-primary/20 text-[10px] font-bold text-primary">
                              {(names[i] ?? "P").trim().slice(0, 1).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                        ) : (
                          <span
                            className={cn(
                              "flex size-8 items-center justify-center rounded-full text-[10px] font-bold",
                              isBot
                                ? "bg-gold/20 text-gold"
                                : id
                                  ? "bg-primary/20 text-primary"
                                  : "bg-muted text-muted-foreground",
                            )}
                          >
                            {isBot ? <Bot className="size-4" /> : i + 1}
                          </span>
                        )}
                        <div>
                          <div className="text-xs font-semibold">
                            {isBot
                              ? "Bot"
                              : isMe
                                ? `${user.name ?? "Anda"} (Anda)`
                                : names[i] ?? "Menunggu…"}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {i === 0 ? "bawah" : i === 1 ? "kanan" : i === 2 ? "atas" : "kiri"}
                            {room?.mode !== "single" && <> · tim {i % 2 === 0 ? "Anda" : "lawan"}</>}
                          </div>
                        </div>
                      </div>
                      {!id && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await toggleBotSlot({ code, slot: i });
                            } catch (e) {
                              toast.error(e instanceof Error ? e.message : "Gagal");
                            }
                          }}
                        >
                          {isBot ? "Hapus bot" : "Isi bot"}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 flex items-center justify-between gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await leaveRoom({ code });
                    invalidate();
                  }}
                >
                  <LogOut className="mr-1 size-4" /> Keluar ruang
                </Button>
                {room?.tournamentId ? (
                  // Meja turnamen: mulai otomatis oleh server (4 kursi + jadwal,
                  // atau jadwal + 3 menit) — tanpa intervensi siapa pun.
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    Mulai otomatis
                  </span>
                ) : (
                  <Button
                    className="bg-gold text-emerald-950 hover:bg-gold/90"
                    disabled={(room?.playerIds.filter(Boolean).length ?? 0) < 2}
                    onClick={async () => {
                      try {
                        await startGame({ code });
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Gagal mulai");
                      }
                    }}
                  >
                    Mulai pertandingan
                  </Button>
                )}
              </div>
              <p className="mt-3 text-center text-[11px] text-muted-foreground">
                {room?.tournamentId
                  ? room.tournamentStartsAt
                    ? `Meja turnamen — otomatis mulai saat 4 kursi terisi, atau paling lambat ${new Date(
                        graceEndsAt(room.tournamentStartsAt),
                      ).toLocaleString("id-ID", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })} (jadwal + 3 menit). Kursi telat dijalankan bot tetap bernama peserta.`
                    : "Meja turnamen — menunggu jadwal pertandingan."
                  : "Butuh minimal 2 pemain manusia. Semua slot kosong otomatis menjadi bot saat mulai."}
              </p>
            </CardContent>
          </Card>
        </main>
      </DominoPageFrame>
    );
  }

  // ── Meja realtime ────────────────────────────────────────────────────
  const s = state;
  if (!s) {
    return (
      <DominoPageFrame className="items-center justify-center text-sm text-muted-foreground">
        Memuat meja…
      </DominoPageFrame>
    );
  }

  // Rotasi: rel 0 = saya (bawah), 1 = kanan, 2 = partner (atas), 3 = kiri
  const abs = (rel: number) => (mySlot + rel) % 4;
  const teamOfSlot = (i: number) => (i % 2) as 0 | 1;
  const leaderScore = isSingle ? Math.max(...s.scores) : 0;
  const myRank = isSingle
    ? [0, 1, 2, 3].filter((i) => s.scores[i] > s.scores[mySlot]).length + 1
    : 1;
  const secondsNow = Math.max(0, 30 - Math.floor((Date.now() - s.turnStartedAt) / 1000));
  const isMyTurn = s.turn === mySlot && s.phase === "playing";
  const revealHands = s.phase !== "playing" || (isAdmin && peek);
  const openLeft = s.board.left[0]?.a ?? s.board.right[0]?.a ?? null;
  const openRight =
    s.board.right[s.board.right.length - 1]?.b ?? s.board.left[s.board.left.length - 1]?.b ?? null;
  const dropZone: DropZoneInfo | undefined = isMyTurn
    ? {
        openLeft,
        openRight,
        legalLeft: legal.some((m) => m.side === "left"),
        legalRight: legal.some((m) => m.side === "right"),
        hoverSide: hoverSide,
      }
    : undefined;
  const me = s.players[mySlot] ?? { idx: -1, name: "Penonton", isBot: false, hand: [] };

  return (
    <DominoPageFrame>
      <header className={cn(
        "flex flex-wrap items-center justify-between gap-1.5 border-b border-border/60",
        wide ? "px-3 py-1.5 landscape-tight:py-1" : "px-4 py-3 landscape-tight:py-1",
      )}>
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => void exitTable()}>
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <div className="text-sm font-semibold">Latihan Online · {code}</div>
            <div className="text-xs text-muted-foreground">
              Ronde {s.round} · {balakForRound(Math.max(0, s.round - 1)) === 0 ? "Balak Kosong" : `Balak ${balakForRound(Math.max(0, s.round - 1))}`} · Target {TARGET_SCORE} poin
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <div className="flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 py-1 pl-3 pr-2.5">
              {peek ? (
                <Eye className="size-3.5 shrink-0 text-gold" />
              ) : (
                <EyeOff className="size-3.5 shrink-0 text-gold/70" />
              )}
              <Switch
                checked={peek}
                onCheckedChange={setPeek}
                aria-label="Lihat kartu pemain lain"
                className="h-4 w-8 data-[state=checked]:bg-gold"
              />
              <span
                className="cursor-pointer whitespace-nowrap text-xs font-semibold text-gold select-none landscape-tight:hidden"
                onClick={() => setPeek((v) => !v)}
              >
                {peek ? "Kartu pemain terlihat" : "Lihat kartu pemain"}
              </span>
            </div>
          )}
          <Badge variant="outline" className="gap-1.5 border-gold/40 text-gold">
            <Trophy className="size-3.5" />
            {isSingle ? (
              <>Skor {s.scores[mySlot]} · #{myRank}</>
            ) : (
              <>
                Set {(s as GameState).setsWon[0]}–{(s as GameState).setsWon[1]}
              </>
            )}
          </Badge>
          <FullscreenButton className="size-10" />
          <Button
            variant="ghost"
            size="icon"
            className="size-10"
            title="Keluar dari akun"
            onClick={async () => {
              await leaveRoom({ code });
              await signOut();
              navigate("/");
            }}
          >
            <LogOut className="size-5" />
          </Button>
        </div>
      </header>

      <main
        className={cn(
          "flex flex-1 items-center justify-center",
          wide
            ? "px-0.5 py-1 landscape-tight:px-2 landscape-tight:py-0.5 md:px-3 md:py-2"
            : "px-2 py-4 landscape-tight:px-3 landscape-tight:py-0.5 md:px-4 md:py-6",
        )}
      >
        <div
          className={cn(
            "grid w-full grid-flow-row-dense grid-cols-2 gap-2 landscape:grid-flow-row landscape:grid-cols-[minmax(7rem,auto)_1fr_minmax(7rem,auto)] landscape:grid-rows-[auto_1fr_auto] landscape:gap-3 landscape-tight:gap-1.5 md:grid-flow-row md:grid-cols-[minmax(7rem,auto)_1fr_minmax(7rem,auto)] md:grid-rows-[auto_1fr_auto] md:gap-3",
            wide ? "max-w-none" : "max-w-6xl",
          )}
          /* Sisakan ruang poni (atas) & bilah gestur HP (bawah); 0 di desktop. */
          style={safeAreaInsets}
        >
          <span className="hidden size-2 rotate-45 rounded-[2px] bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.65)] landscape:block md:block" />
          <div className="col-span-2 flex justify-center landscape:-mb-9 landscape:col-span-1 landscape:z-10 md:col-span-1">
            {isSingle ? (
              <SingleSeat
                name={s.players[abs(2)].name}
                avatar={s.players[abs(2)].avatar}
                isBot={room.botSlots.includes(abs(2))}
                tileCount={s.counts?.[abs(2)] ?? s.players[abs(2)].hand.length}
                active={s.turn === abs(2) && s.phase === "playing"}
                position="top"
                score={s.scores[abs(2)]}
                isLeader={s.scores[abs(2)] === leaderScore && leaderScore > 0}
                hand={s.players[abs(2)].hand}
                reveal={revealHands}
                secondsLeft={s.turn === abs(2) && s.phase === "playing" ? secondsNow : undefined}
              />
            ) : (
              <Seat
                name={s.players[abs(2)].name}
                avatar={s.players[abs(2)].avatar}
                isBot={room.botSlots.includes(abs(2))}
                tileCount={s.counts?.[abs(2)] ?? s.players[abs(2)].hand.length}
                active={s.turn === abs(2) && s.phase === "playing"}
                position="top"
                team={teamOfSlot(abs(2))}
                accent="red"
                hand={s.players[abs(2)].hand}
                reveal={revealHands}
                secondsLeft={s.turn === abs(2) && s.phase === "playing" ? secondsNow : undefined}
              />
            )}
          </div>
          <span className="hidden size-2 rotate-45 rounded-[2px] bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.65)] landscape:block md:block" />

          <div className="flex items-center justify-start landscape:-mr-6 landscape:z-10">
            {isSingle ? (
              <SingleSeat
                name={s.players[abs(3)].name}
                avatar={s.players[abs(3)].avatar}
                isBot={room.botSlots.includes(abs(3))}
                tileCount={s.counts?.[abs(3)] ?? s.players[abs(3)].hand.length}
                active={s.turn === abs(3) && s.phase === "playing"}
                position="left"
                score={s.scores[abs(3)]}
                isLeader={s.scores[abs(3)] === leaderScore && leaderScore > 0}
                hand={s.players[abs(3)].hand}
                reveal={revealHands}
                secondsLeft={s.turn === abs(3) && s.phase === "playing" ? secondsNow : undefined}
              />
            ) : (
              <Seat
                name={s.players[abs(3)].name}
                avatar={s.players[abs(3)].avatar}
                isBot={room.botSlots.includes(abs(3))}
                tileCount={s.counts?.[abs(3)] ?? s.players[abs(3)].hand.length}
                active={s.turn === abs(3) && s.phase === "playing"}
                position="left"
                team={teamOfSlot(abs(3))}
                accent="blue"
                hand={s.players[abs(3)].hand}
                reveal={revealHands}
                secondsLeft={s.turn === abs(3) && s.phase === "playing" ? secondsNow : undefined}
              />
            )}
          </div>

          <div className="col-span-2 flex flex-col items-center justify-center gap-3 landscape-tight:gap-2 landscape:col-span-1 md:col-span-1">
            <div
              className={cn(
                "relative w-full rounded-[2.2rem]",
                wide ? "p-2.5 landscape-tight:p-1.5" : "p-3 landscape-tight:p-2",
              )}
              style={woodStyle(theme)}
            >
              <div className="pointer-events-none absolute inset-y-4 left-0 w-1.5 rounded-full bg-sky-400/70 shadow-[0_0_14px_rgba(56,189,248,0.6)]" />
              <div className="pointer-events-none absolute inset-y-4 right-0 w-1.5 rounded-full bg-sky-400/70 shadow-[0_0_14px_rgba(56,189,248,0.6)]" />
              <div className="pointer-events-none absolute inset-x-4 top-0 h-1.5 rounded-full bg-rose-400/70 shadow-[0_0_14px_rgba(244,63,94,0.6)]" />
              <div className="pointer-events-none absolute inset-x-4 bottom-0 h-1.5 rounded-full bg-rose-400/70 shadow-[0_0_14px_rgba(244,63,94,0.6)]" />
              <div
                className="relative overflow-hidden rounded-[1.7rem] border border-black/50"
                style={feltStyle(theme)}
              >
                <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-white/[0.06] to-transparent" />
                {/* watermark tengah meja — hanya untuk tema yang menentukannya */}
                {theme.watermark && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="select-none text-4xl font-black uppercase tracking-[0.35em] text-white/[0.045]">
                      {theme.watermark}
                    </span>
                  </div>
                )}
                <div
                  className={cn(
                    "relative",
                    wide ? "px-1.5 py-3 landscape-tight:py-1" : "px-2 py-4 landscape-tight:py-1",
                  )}
                >
                  <BoardView board={s.board} highlightEnds={isMyTurn} highlightLast={roundEnded} dropZone={dropZone} />
                </div>
              </div>
            </div>

            {/* Baris timer dihapus — info giliran & hitung mundur ada di badge kursi/baris tangan, pass di baris tangan */}
          </div>

          <div className="flex items-center justify-end landscape:-ml-6 landscape:z-10">
            {isSingle ? (
              <SingleSeat
                name={s.players[abs(1)].name}
                avatar={s.players[abs(1)].avatar}
                isBot={room.botSlots.includes(abs(1))}
                tileCount={s.counts?.[abs(1)] ?? s.players[abs(1)].hand.length}
                active={s.turn === abs(1) && s.phase === "playing"}
                position="right"
                score={s.scores[abs(1)]}
                isLeader={s.scores[abs(1)] === leaderScore && leaderScore > 0}
                hand={s.players[abs(1)].hand}
                reveal={revealHands}
                secondsLeft={s.turn === abs(1) && s.phase === "playing" ? secondsNow : undefined}
              />
            ) : (
              <Seat
                name={s.players[abs(1)].name}
                avatar={s.players[abs(1)].avatar}
                isBot={room.botSlots.includes(abs(1))}
                tileCount={s.counts?.[abs(1)] ?? s.players[abs(1)].hand.length}
                active={s.turn === abs(1) && s.phase === "playing"}
                position="right"
                team={teamOfSlot(abs(1))}
                accent="blue"
                hand={s.players[abs(1)].hand}
                reveal={revealHands}
                secondsLeft={s.turn === abs(1) && s.phase === "playing" ? secondsNow : undefined}
              />
            )}
          </div>

          <span className="hidden size-2 rotate-45 rounded-[2px] bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.65)] landscape:block md:block" />
          <section className="col-span-2 landscape:-mt-3 landscape:col-span-1 landscape:z-10 md:col-span-1">
            <div className="flex items-center gap-2">
              <Avatar className="size-8 shrink-0 ring-1 ring-white/15 landscape-tight:size-7">
                <AvatarImage src={user?.image ?? undefined} alt="Anda" className="object-cover" />
                <AvatarFallback className="bg-primary/20 text-[10px] font-bold text-primary">
                  {(user?.name ?? "A").trim().slice(0, 1).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div
                className={cn(
                  "relative flex flex-1 flex-wrap items-center justify-center gap-2 rounded-2xl",
                  wide ? "p-3 landscape-tight:p-2" : "p-4 landscape-tight:p-2",
                )}
                style={troughStyle(theme)}
              >
              <div className="pointer-events-none absolute inset-x-6 top-0 h-0.5 rounded-full bg-rose-400/50 shadow-[0_0_10px_rgba(244,63,94,0.5)]" />
              {me.hand.map((t, i) => {
                const playable = myTurnPlayable.has(`${t.a}-${t.b}`);
                const bothSides = legal.filter((m) => m.tile.a === t.a && m.tile.b === t.b).length > 1;
                return (
                  <DominoTile
                    key={`${t.a}-${t.b}-${i}`}
                    tile={t}
                    orientation="vertical"
                    playable={playable}
                    onPointerDown={startDrag(t)}
                    className={cn(
                      wide
                        ? "touch-none h-[6rem] w-12 landscape-tight:h-16 landscape-tight:w-8"
                        : "touch-none landscape-tight:h-16 landscape-tight:w-8",
                      drag && drag.tile.a === t.a && drag.tile.b === t.b && "opacity-30",
                      bothSides && playable && isMyTurn && "ring-1 ring-gold/50",
                    )}
                    onClick={
                      isMyTurn && playable && !bothSides
                        ? () => void playMove({ code, a: t.a, b: t.b, side: legal.find((m) => m.tile.a === t.a && m.tile.b === t.b)!.side })
                        : undefined
                    }
                  />
                );
              })}
            </div>
            </div>
          </section>
          <span className="hidden size-2 rotate-45 rounded-[2px] bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.65)] landscape:block md:block" />
        </div>
      </main>

      {drag && ghostPos && (
        <div
          className="pointer-events-none fixed z-[70] -translate-x-1/2 -translate-y-1/2 rotate-3 scale-110 opacity-90 drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]"
          style={{ left: ghostPos.x, top: ghostPos.y }}
        >
          <DominoTile tile={drag.tile} />
        </div>
      )}

      <Dialog open={showScore}>
        <DialogContent className="max-h-[86dvh] overflow-y-auto sm:max-w-lg">
          {isSingle ? (
            (s as SingleState).phase === "gameEnd" && (s as SingleState).gameEnd ? (
              <>
                <DialogHeader>
                  <DialogTitle className="text-gold">
                    🏆 {(s as SingleState).gameEnd!.winnerIdx === mySlot
                      ? "Anda Menang!"
                      : `${s.players[(s as SingleState).gameEnd!.winnerIdx].name} Menang`}
                  </DialogTitle>
                  <DialogDescription>{(s as SingleState).gameEnd!.detail}</DialogDescription>
                </DialogHeader>
                <Standings state={s as SingleState} />
                {(s as SingleState).roundResult && (
                  <p className="text-center text-xs text-muted-foreground">
                    {(s as SingleState).roundResult!.detail}
                  </p>
                )}
                <RemainingSingle state={s as SingleState} />
                {/* Permainan selesai (≥101): tanpa hitung mundur — pemain memilih sendiri. */}
                <DialogFooter className="flex-row justify-center gap-2">
                  <Button onClick={() => void nextRound({ code })}>Main lagi</Button>
                  <Button variant="outline" onClick={() => void exitTable()}>
                    Kembali ke beranda
                  </Button>
                </DialogFooter>
              </>
            ) : (s as SingleState).roundResult ? (
              <>
                <DialogHeader>
                  <DialogTitle>Ronde {s.round} Berakhir</DialogTitle>
                  <DialogDescription>{(s as SingleState).roundResult!.detail}</DialogDescription>
                </DialogHeader>
                <Standings state={s as SingleState} />
                <RemainingSingle state={s as SingleState} />
                <DialogFooter className="flex-row justify-center gap-2">
                  <Button variant="outline" onClick={() => void exitTable()}>
                    Keluar ruang
                  </Button>
                </DialogFooter>
              </>
            ) : null
          ) : (s as GameState).phase === "setEnd" && (s as GameState).setResult ? (
            <>
              <DialogHeader>
                <DialogTitle
                  className={(s as GameState).setResult!.winnerTeam === 0 ? "text-emerald-400" : "text-rose-400"}
                >
                  {(s as GameState).setResult!.apollo ? "✨ APOLLO!" : "Set Berakhir"}
                </DialogTitle>
                <DialogDescription>{(s as GameState).setResult!.detail}</DialogDescription>
              </DialogHeader>
              <TeamScoreboard
                scores={s.scores as [number, number]}
                winnerTeam={(s as GameState).setResult!.winnerTeam}
                myTeam={teamOfSlot(mySlot)}
              />
              <RemainingHands
                players={s.players.map((p) => ({ name: p.name, hand: p.hand }))}
                scores={s.scores as [number, number]}
              />
              {/* Set selesai (≥101): tanpa hitung mundur — pemain memilih sendiri. */}
              <DialogFooter className="flex-row justify-center gap-2">
                <Button onClick={() => void nextRound({ code })}>Main lagi</Button>
                <Button variant="outline" onClick={() => void exitTable()}>
                  Kembali ke beranda
                </Button>
              </DialogFooter>
            </>
          ) : s.roundResult ? (
            <>
              <DialogHeader>
                <DialogTitle>Ronde {s.round} Berakhir</DialogTitle>
                <DialogDescription>{s.roundResult.detail}</DialogDescription>
              </DialogHeader>
              <TeamScoreboard
                scores={s.scores as [number, number]}
                gained={(s as GameState).roundResult!.poinPerTim}
                winnerTeam={(s as GameState).roundResult!.winnerTeam}
                myTeam={teamOfSlot(mySlot)}
              />
              <RemainingHands
                players={s.players.map((p) => ({ name: p.name, hand: p.hand }))}
                scores={s.scores as [number, number]}
                gained={(s as GameState).roundResult!.poinPerTim}
              />
              <DialogFooter className="flex-row justify-center gap-2">
                <Button variant="outline" onClick={() => void exitTable()}>
                  Keluar ruang
                </Button>
              </DialogFooter>
            </>
          ) : null}
          {nextIn !== null && <RoundCountdown seconds={nextIn} />}
        </DialogContent>
      </Dialog>

      <LandscapeHint />
    </DominoPageFrame>
  );
}
