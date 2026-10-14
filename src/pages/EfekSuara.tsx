import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Play, Volume2 } from "lucide-react";
import { useNavigate } from "react-router";
import {
  hasIndonesianVoice,
  indonesianVoiceReport,
  initAudio,
  passClipUrls,
  playCrowdRoar,
  playPass,
  playRoundEnd,
  playShuffle,
  playTick,
  playTilePlace,
  playTurnChime,
  playVictory,
  speakIndonesianForTest,
} from "@/lib/domino/sounds";
import { cn } from "@/lib/utils";

/**
 * Halaman AUDISI SUARA — untuk mendengarkan lalu memilih suara yang akan dipakai
 * di meja domino. Terbuka untuk semua (tanpa login) di `/efek-suara`.
 *
 * Dua kelompok:
 * 1. Ucapan Indonesia ASLI (Web Speech API perangkat Anda) — inilah yang dipakai
 *    game saat pemain/bot lewat: suara pria untuk avatar pria, wanita untuk
 *    avatar wanita. Bila perangkat tidak punya suara Indonesia, game otomatis
 *    memakai suara sintesis lokal (contohnya ada di bagian file audio).
 * 2. File audio (WAV) hasil render rumus efek meja — bahan yang bisa dipilih
 *    untuk dipakai sebagai suara meja.
 */
const AUDIO_SAMPLES: { src: string; title: string; note: string }[] = [
  {
    src: "/audio/batu-diletakkan.wav",
    title: "Batu diletakkan di meja",
    note: "Bunyi “tek” kayu saat batu diturunkan.",
  },
  {
    src: "/audio/kocok-batu.wav",
    title: "Pengacakan batu",
    note: "Derak batu dikocok lalu dikumpulkan.",
  },
  {
    src: "/audio/giliran.wav",
    title: "Ganti giliran",
    note: "Dua nada tegas saat giliran berpindah.",
  },
  {
    src: "/audio/detik-akhir.wav",
    title: "Detikan detik akhir",
    note: "Pengingat saat sisa 5–1 detik giliran.",
  },
  {
    src: "/audio/akhir-ronde.wav",
    title: "Ronde selesai",
    note: "Sorak penonton + fanfare ceria.",
  },
  {
    src: "/audio/sorak-orado.wav",
    title: "Habis dua ujung — “Orado!”",
    note: "Sorak besar + teriakan Orado (versi suara lokal).",
  },
  {
    src: "/audio/kemenangan.wav",
    title: "Kemenangan (set selesai)",
    note: "Fanfare kemenangan + akor penutup.",
  },
];

/**
 * Status rekaman manusia untuk ucapan "lewat". Bila berkasnya ada di
 * `public/audio/lewat-pria.*` / `lewat-wanita.*`, game memakai rekaman itu
 * LEBIH DULU daripada TTS perangkat — jadi semua pemain mendengar suara yang
 * sama, tanpa bergantung pada voice yang terpasang di HP masing-masing.
 */
function PassClipStatus({ gender, label }: { gender: "male" | "female"; label: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      for (const candidate of passClipUrls(gender)) {
        try {
          const res = await fetch(candidate, { method: "HEAD" });
          if (alive && res.ok) {
            setUrl(candidate);
            setChecked(true);
            return;
          }
        } catch {
          /* lanjut kandidat berikutnya */
        }
      }
      if (alive) setChecked(true);
    })();
    return () => {
      alive = false;
    };
  }, [gender]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant={url ? "secondary" : "outline"}>
        {label}: {checked ? (url ? `rekaman terpasang — ${url}` : "belum ada rekaman") : "memeriksa…"}
      </Badge>
      {url && (
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => void new Audio(url).play()}>
          <Play className="size-3.5" /> Putar rekaman “lewat” {gender === "female" ? "wanita" : "pria"}
        </Button>
      )}
    </div>
  );
}

/** Daftar voice bahasa Indonesia yang terdeteksi di perangkat pengunjung. */
function VoiceList() {
  const [voices, setVoices] = useState(() => indonesianVoiceReport());

  const refresh = useCallback(() => setVoices(indonesianVoiceReport()), []);

  useEffect(() => {
    // Daftar voice dimuat asinkron — perbarui saat browser selesai memuatnya.
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    synth.addEventListener?.("voiceschanged", refresh);
    const t = window.setTimeout(refresh, 600);
    return () => {
      synth.removeEventListener?.("voiceschanged", refresh);
      window.clearTimeout(t);
    };
  }, [refresh]);

  if (!hasIndonesianVoice()) {
    return (
      <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
        Perangkat ini <b>tidak menyediakan voice bahasa Indonesia</b>. Karena itu game memakai
        suara sintesis lokal untuk ucapan “Lewat” dan “Orado” (bagian 2). Agar terdengar suara orang
        Indonesia asli, pasang paket suara Indonesia di pengaturan perangkat, atau buka lewat Chrome
        di Android/Windows yang umumnya sudah punya.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        Voice Indonesia yang terdeteksi di perangkat ini — game memilih otomatis: avatar pria →
        voice pria, avatar wanita → voice wanita.
      </p>
      <div className="flex flex-wrap gap-2">
        {voices.map((v) => (
          <Badge key={`${v.name}-${v.lang}`} variant={v.gender === "tidak diketahui" ? "outline" : "secondary"}>
            {v.name} · {v.lang} · {v.gender}
          </Badge>
        ))}
      </div>
    </div>
  );
}

function SampleRow({ src, title, note }: { src: string; title: string; note: string }) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const play = () => {
    const a = audioRef.current ?? new Audio(src);
    audioRef.current = a;
    a.currentTime = 0;
    a.onended = () => setPlaying(false);
    void a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  };

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-card/60 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-foreground">{title}</div>
        <div className="text-xs text-muted-foreground">{note}</div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button size="sm" className="gap-1.5" onClick={play}>
          <Play className={cn("size-3.5", playing && "animate-pulse")} />
          {playing ? "Memutar…" : "Putar"}
        </Button>
        {/* Pemutar bawaan browser sebagai alternatif. */}
        <audio controls src={src} className="h-8 w-44" preload="none" />
      </div>
    </div>
  );
}

export default function EfekSuara() {
  const navigate = useNavigate();

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/85 pt-safe backdrop-blur">
        <div className="mx-auto flex w-full max-w-4xl items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4 sm:py-3">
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
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Volume2 className="size-4 text-primary" />
              Audisi Suara Meja Domino
            </div>
            <div className="text-xs text-muted-foreground">
              Dengarkan dulu, lalu pilih suara yang paling cocok untuk meja domino.
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl space-y-5 px-3 py-5 sm:space-y-6 sm:px-4 sm:py-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">1. Ucapan Indonesia asli (TTS perangkat)</CardTitle>
            <CardDescription>
              Inilah yang dipakai game saat pemain/bot <b>lewat</b>. Avatar pria memakai suara
              Indonesia pria, avatar wanita memakai suara Indonesia wanita (voice asli perangkat,
              nadanya tidak dipelintir). Bila perangkat tidak punya suara Indonesia sama sekali,
              game memakai voice sistem apa pun agar “Lewat” tetap diucapkan suara manusia — suara
              sintesis formant sudah tidak dipakai lagi.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button
              className="gap-1.5"
              onClick={() => {
                initAudio();
                playPass("male");
              }}
            >
              <Play className="size-3.5" /> “Lewat” — suara pria
            </Button>
            <Button
              className="gap-1.5"
              onClick={() => {
                initAudio();
                playPass("female");
              }}
            >
              <Play className="size-3.5" /> “Lewat” — suara wanita
            </Button>
            <Button
              variant="outline"
              className="gap-1.5"
              onClick={() => {
                initAudio();
                playCrowdRoar("male");
              }}
            >
              <Play className="size-3.5" /> “Orado!” — pria
            </Button>
            <Button
              variant="outline"
              className="gap-1.5"
              onClick={() => {
                initAudio();
                playCrowdRoar("female");
              }}
            >
              <Play className="size-3.5" /> “Orado!” — wanita
            </Button>
            <Button
              variant="secondary"
              className="gap-1.5"
              onClick={() => {
                initAudio();
                speakIndonesianForTest("Lewat.", "male");
              }}
            >
              Cek suara Indonesia pria
            </Button>
            <Button
              variant="secondary"
              className="gap-1.5"
              onClick={() => {
                initAudio();
                speakIndonesianForTest("Lewat.", "female");
              }}
            >
              Cek suara Indonesia wanita
            </Button>
            <div className="w-full pt-2">
              <VoiceList />
            </div>
            <p className="w-full text-xs text-muted-foreground">
              Catatan: suara ini berasal dari perangkat/browser Anda. Jumlah & jenis suara berbeda
              antar perangkat (Android/iPhone/Windows punya suara Indonesia; sebagian Linux tanpa
              suara Indonesia). Buka konsol browser untuk melihat voice mana yang sedang dipakai.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">2. Rekaman manusia untuk “Lewat” (paling disarankan)</CardTitle>
            <CardDescription>
              Ingin suara yang sama persis di semua perangkat? Taruh rekaman orang Indonesia asli
              mengucapkan <b>“lewat”</b> sebagai <code>public/audio/lewat-pria.mp3</code> (pria) dan{" "}
              <code>public/audio/lewat-wanita.mp3</code> (wanita) — format .mp3/.ogg/.wav/.m4a.
              Bila ada, rekaman ini dipakai lebih dulu daripada TTS perangkat.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <PassClipStatus gender="male" label="Suara pria" />
            <PassClipStatus gender="female" label="Suara wanita" />
            <p className="text-xs text-muted-foreground">
              Belum ada rekaman? Beri tahu saya — saya bisa menyiapkan dua berkas itu memakai layanan
              suara neural berbahasa Indonesia (pria & wanita) lalu memasangnya ke proyek ini.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">3. Efek suara meja (file audio)</CardTitle>
            <CardDescription>
              Contoh efek meja saat ini — bisa dipakai apa adanya, atau jadi acuan untuk mengganti
              dengan file yang Anda sukai.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="gap-1.5">
                <Play className="size-3" /> Putar efek langsung (live)
              </Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { initAudio(); playTilePlace(); }}>
                <Play className="size-3.5" /> Batu diletakkan
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { initAudio(); playShuffle(); }}>
                <Play className="size-3.5" /> Kocok batu
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { initAudio(); playTurnChime(); }}>
                <Play className="size-3.5" /> Ganti giliran
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { initAudio(); playTick(1); }}>
                <Play className="size-3.5" /> Detik akhir
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { initAudio(); playRoundEnd(); }}>
                <Play className="size-3.5" /> Ronde selesai
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { initAudio(); playVictory(); }}>
                <Play className="size-3.5" /> Kemenangan
              </Button>
            </div>

            <div className="space-y-2 pt-2">
              {AUDIO_SAMPLES.map((s) => (
                <SampleRow key={s.src} {...s} />
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">4. Cara memilih</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              Dengarkan di atas, lalu beri tahu saya mana yang Anda pilih untuk tiap momen meja
              (batu diletakkan, lewat, ronde selesai, kemenangan, dan lainnya). Saya pasang pilihan
              itu ke meja domino.
            </p>
            <p>
              Untuk “lewat”: sebutkan apakah Anda ingin memakai TTS perangkat (suara pria/wanita
              Indonesia yang sudah tersedia) atau memakai rekaman manusia yang saya pasang di
              bagian 2.
            </p>
            <p>
              Anda juga boleh menyiapkan file sendiri: taruh di <code>public/audio/</code> lalu
              sebutkan namanya — saya sambungkan ke momen meja yang Anda mau.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
