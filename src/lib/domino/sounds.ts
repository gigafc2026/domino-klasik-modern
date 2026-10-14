// Efek suara sintesis (Web Audio API) — tanpa aset eksternal.

let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  try {
    if (!ctx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Panggil pada interaksi pengguna pertama agar audio boleh berbunyi. */
export function initAudio() {
  ac();
  try {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      // Picu pemuatan daftar suara sistem (browser memuatnya asinkron).
      const synth = window.speechSynthesis;
      synth.getVoices();
      // Daftar suara dimuat ASINKRON (Chrome/Android). Pakai addEventListener
      // supaya tidak menimpa penunggu lain (withVoices) dan sebaliknya.
      synth.addEventListener?.("voiceschanged", () => {
        indonesianVoices();
      });
      // Bila mesin suara tertinggal dalam status paused (mis. setelah tab
      // disembunyikan), bangunkan pada interaksi pertama pengguna.
      if (synth.paused) synth.resume();
      // Chrome MEMBLOKIR TTS sebelum dokumen pernah menerima aktivasi pengguna.
      // Karena initAudio dipanggil tepat saat gestur pertama, ucapkan utterance
      // senyap singkat untuk "membuka kunci" mesin suara.
      // PENTING: pakai voice Indonesia bila sudah ada, bukan hanya lang — mesin
      // suara Chrome baru "hidup" untuk voice tertentu setelah dipakai sekali.
      // Tanpa pemanasan ini ucapan pertama ("Lewat") sering tertunda >1 detik
      // dan jatuh ke suara sintetis walau perangkat punya voice Indonesia.
      try {
        const prime = new SpeechSynthesisUtterance(".");
        prime.volume = 0;
        const v = indonesianVoices()[0];
        if (v) {
          prime.voice = v;
          prime.lang = v.lang || "id-ID";
        } else {
          prime.lang = "id-ID";
        }
        synth.speak(prime);
      } catch {
        /* abaikan */
      }
      // Diagnostik: bantu pemain/admin tahu apakah perangkat menyediakan voice
      // bahasa Indonesia (lihat konsol browser bila "Lewat" tetap tak bersuara).
      const idv = indonesianVoices();
      console.info(
        idv.length
          ? `[suara] voice Indonesia terdeteksi: ${idv.map((v) => `${v.name} (${v.lang})`).join(", ")}`
          : "[suara] TIDAK ada voice bahasa Indonesia di perangkat ini → pakai suara lokal",
      );
    }
  } catch {
    /* abaikan */
  }
}

type ToneOpts = {
  freq: number;
  at?: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  slideTo?: number;
};

function tone(c: AudioContext, opts: ToneOpts) {
  const t0 = c.currentTime + (opts.at ?? 0);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? "sine";
  o.frequency.setValueAtTime(opts.freq, t0);
  if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(opts.slideTo, t0 + opts.dur);
  const v = opts.gain ?? 0.15;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(v, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t0);
  o.stop(t0 + opts.dur + 0.05);
}

function noiseBurst(c: AudioContext, at: number, dur: number, freq: number, gain: number) {
  const t0 = c.currentTime + at;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = 1.2;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f);
  f.connect(g);
  g.connect(c.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

/**
 * Nada vokal mirip suara manusia: sawtooth yang difilter dua formant.
 * `glide` menggelincirkan kedua formant selama durasi (untuk diftong /w/→/a/ dsb).
 */
function vowel(
  c: AudioContext,
  at: number,
  dur: number,
  f1: number,
  f2: number,
  gain: number,
  base = 118,
  glide?: { f1: number; f2: number },
) {
  const t0 = c.currentTime + at;
  const o = c.createOscillator();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(base, t0);
  if (glide) o.frequency.linearRampToValueAtTime(base * 1.06, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.04);
  g.gain.setValueAtTime(gain, t0 + Math.max(0.05, dur - 0.08));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const formant = (freq: number, q: number, vol: number, to?: number) => {
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(freq, t0);
    if (to) f.frequency.linearRampToValueAtTime(to, t0 + dur);
    f.Q.value = q;
    const fg = c.createGain();
    fg.gain.value = vol;
    o.connect(f);
    f.connect(fg);
    fg.connect(g);
  };
  formant(f1, 9, 1, glide?.f1);
  formant(f2, 11, 0.55, glide?.f2);
  g.connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.04);
}

/** Suara batu diletakkan di meja: "tek" kayu. */
export function playTilePlace() {
  const c = ac();
  if (!c) return;
  noiseBurst(c, 0, 0.05, 1600, 0.5);
  tone(c, { freq: 190, slideTo: 95, dur: 0.09, type: "triangle", gain: 0.25 });
}

/** Bunyi beep jelas saat pergantian pemain: dua nada tegas naik (square). */
export function playTurnChime() {
  const c = ac();
  if (!c) return;
  tone(c, { freq: 1046.5, at: 0, dur: 0.1, type: "square", gain: 0.18 });
  tone(c, { freq: 1318.51, at: 0.13, dur: 0.13, type: "square", gain: 0.2 });
}

/**
 * Detikan tegas di detik-detik akhir giliran (sisa 5→1 detik) agar pemain
 * lebih sadar waktu. Nama makin tinggi tiap detik (urgensi meningkat).
 */
export function playTick(secondsLeft: number) {
  const c = ac();
  if (!c) return;
  const step = Math.min(5, Math.max(1, Math.round(secondsLeft)));
  const freq = 1245 + (5 - step) * 130; // 5 detik → 1245 Hz … 1 detik → 1765 Hz
  noiseBurst(c, 0, 0.03, 3600, 0.3); // klik pendek yang tegas
  tone(c, { freq, dur: 0.1, type: "square", gain: 0.24 }); // nada utama lantang
  tone(c, { freq: freq * 2, dur: 0.07, type: "sine", gain: 0.1 }); // harmonik biar jelas
}

/* ————————————————————————————————————————————————————————————————
   Teriakan "Orado" & ucapan "Lewat" memakai VOICE TTS INDONESIA ASLI dari
   perangkat (Web Speech API), dipilih sesuai jenis kelamin avatar pemain/bot:
   avatar pria → voice Indonesia pria, avatar wanita → voice Indonesia wanita.
   Nada tidak dipelintir selama voice-nya sudah cocok, supaya terdengar seperti
   orang Indonesia. Suara sintesis lokal hanya dipakai bila perangkat SAMA
   SEKALI tidak punya voice Indonesia (lihat playPass / speakIndonesian).
   ———————————————————————————————————————————————————————————————— */

type TtsProfile = { prefer: "pria" | "wanita"; pitch: number; rate: number };

/**
 * Profil ucapan "Lewat"/"Orado". Nada sengaja DIBIARKAN WAJAR (bukan dipelintir
 * jauh) karena yang diinginkan adalah suara TTS Indonesia asli — orang Indonesia
 * sungguhan, bukan suara robot. Pemilihan pria/wanita dilakukan dengan MEMILIH
 * voice yang sesuai jenis kelamin avatar; nada hanya dikoreksi seperlunya bila
 * perangkat tidak punya voice dengan jenis kelamin yang diminta.
 */
const MALE_TTS: TtsProfile = { prefer: "pria", pitch: 1, rate: 1 };
const FEMALE_TTS: TtsProfile = { prefer: "wanita", pitch: 1, rate: 1 };

/** Koreksi nada HANYA bila voice yang tersedia lawan jenis kelamin avatar. */
const PITCH_MALE_ON_FEMALE_VOICE = 0.85;
const PITCH_FEMALE_ON_MALE_VOICE = 1.15;

/*
 * Nama voice Indonesia yang beredar di perangkat:
 *  - pria   : Andika (Windows/Edge), Ardi, Rizaldi, Ridwan, Bambang
 *  - wanita : Gadis (Windows/Edge), Damayanti (iOS/macOS), Siti, Nurhayati,
 *             Dewi, Putri, "Google Bahasa Indonesia" (Chrome)
 */
const TTS_PRIA_RE = /(andika|ardi|rizaldi|ridwan|bambang|damar|iqbal|pria|laki|male)/i;
const TTS_WANITA_RE =
  /(gadis|damayanti|siti|nurhayati|dewi|putri|wanita|perempuan|female|google)/i;

/**
 * Bahasa yang bisa melafalkan kata Indonesia: `id` (Indonesia), `in` (kode
 * lama) dan `ms` (Melayu — pelafalan paling dekat). Sebagian perangkat (mis.
 * Android) melaporkan `id_ID` bergaris bawah, jadi pemisah `-`/`_` sama-sama
 * diterima. Filter `startsWith("id")` yang lama membuat voice Indonesia
 * TIDAK terdeteksi di perangkat seperti itu → TTS "Lewat" tak pernah bunyi.
 */
const TTS_LANG_RE = /^(id|in|ms)([-_]|$)/i;
/** Sebagian perangkat tidak mengisi `lang`; cocokkan dari nama voice. */
const TTS_NAME_RE = /(indonesia|bahasa|melayu|malay|damayanti|andika|gadis|ardi)/i;

let ttsIdVoices: SpeechSynthesisVoice[] | null = null;

/** Suara yang bisa melafalkan bahasa Indonesia, tersedia di perangkat. */
function indonesianVoices(): SpeechSynthesisVoice[] {
  if (ttsIdVoices && ttsIdVoices.length > 0) return ttsIdVoices;
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
    const idOnly = (window.speechSynthesis.getVoices() ?? []).filter(
      (v) => TTS_LANG_RE.test(v.lang ?? "") || TTS_NAME_RE.test(v.name ?? ""),
    );
    if (idOnly.length > 0) ttsIdVoices = idOnly;
    return idOnly;
  } catch {
    return [];
  }
}

/** Jenis kelamin sebuah voice menurut namanya ("?" bila tidak jelas). */
function voiceGender(name: string): "pria" | "wanita" | "?" {
  const pria = TTS_PRIA_RE.test(name);
  const wanita = TTS_WANITA_RE.test(name);
  if (pria && !wanita) return "pria";
  if (wanita && !pria) return "wanita";
  return "?";
}

type VoicePick = {
  voice: SpeechSynthesisVoice;
  /** "sama" = jenis kelamin voice cocok dengan avatar, "beda" = tidak. */
  match: "sama" | "beda" | "tidak-diketahui";
};

/**
 * Pilih suara Indonesia yang paling sesuai jenis kelamin avatar. Voice dengan
 * jenis kelamin yang PAS selalu diutamakan; voice netral (mis. "Indonesian") /
 * lawan jenis dipakai hanya bila tidak ada pilihan lain.
 */
function pickTtsVoice(profile: TtsProfile): VoicePick | null {
  const list = indonesianVoices();
  if (list.length === 0) return null;
  let best = list[0]!;
  let bestScore = -Infinity;
  let bestMatch: VoicePick["match"] = "tidak-diketahui";
  for (const vc of list) {
    const name = vc.name ?? "";
    const g = voiceGender(name);
    // Jenis kelamin yang COCOK lebih penting daripada voice lokal: voice
    // wanita (walau berbasis jaringan) tetap lebih tepat untuk avatar wanita
    // daripada voice netral. `localService` hanya jadi penentu seri.
    let s = vc.localService ? 1 : 0;
    if (profile.prefer === "pria") s += g === "pria" ? 4 : g === "wanita" ? -2 : 0;
    else s += g === "wanita" ? 4 : g === "pria" ? -2 : 0;
    if (s > bestScore) {
      bestScore = s;
      best = vc;
      bestMatch =
        g === "?" ? "tidak-diketahui" : g === profile.prefer ? "sama" : "beda";
    }
  }
  return { voice: best, match: bestMatch };
}

/** Benar bila perangkat menyediakan setidaknya satu suara bahasa Indonesia. */
export function hasIndonesianVoice(): boolean {
  return indonesianVoices().length > 0;
}

/**
 * Daftar suara Indonesia yang terdeteksi di perangkat ini — dipakai halaman
 * Audisi Suara (`/efek-suara`) agar pemain tahu voice mana yang tersedia.
 */
export function indonesianVoiceReport(): {
  name: string;
  lang: string;
  gender: "pria" | "wanita" | "tidak diketahui";
  lokal: boolean;
}[] {
  return indonesianVoices().map((v) => ({
    name: v.name,
    lang: v.lang,
    gender:
      voiceGender(v.name ?? "") === "pria"
        ? "pria"
        : voiceGender(v.name ?? "") === "wanita"
          ? "wanita"
          : "tidak diketahui",
    lokal: !!v.localService,
  }));
}

/**
 * Tunggu daftar suara sistem siap sebelum memutuskan "tidak ada suara
 * Indonesia". Chrome/Android mengisi daftar suara secara ASINKRON: saat gestur
 * pertama daftar sering masih kosong walau perangkat punya voice Indonesia.
 * Dulu kondisi itu langsung dianggap tanpa voice → keluarlah suara sintetis
 * padahal TTS aslinya cuma belum siap (inilah penyebab "masih sering keluar
 * suara sintetis"). Sekarang kita tunggu sebentar (event `voiceschanged`).
 */
function withVoices(run: () => void, timeoutMs = 1500) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    run();
    return;
  }
  if (indonesianVoices().length > 0) {
    run();
    return;
  }
  const synth = window.speechSynthesis;
  let settled = false;
  let timer = 0;
  const finish = () => {
    if (settled) return;
    settled = true;
    window.clearTimeout(timer);
    synth.removeEventListener?.("voiceschanged", onChanged);
    run();
  };
  const onChanged = () => {
    if (indonesianVoices().length > 0) finish();
  };
  synth.addEventListener?.("voiceschanged", onChanged);
  timer = window.setTimeout(finish, timeoutMs);
  // Sebagian browser mengisi daftar tanpa memicu event — cek sekali lagi.
  if (indonesianVoices().length > 0) finish();
}

/*
 * Referensi kuat (strong reference) ke setiap utterance TTS yang masih hidup.
 * Tanpa ini browser (terutama Chrome) dapat men-GARBAGE-COLLECT objek utterance
 * sebelum sempat dibunyikan, sehingga ucapan "Lewat"/"Orado" HILANG tanpa error
 * apa pun setelah beberapa kali diputar.
 */
const liveUtterances = new Set<SpeechSynthesisUtterance>();

/* Antrean cadangan lokal — beberapa bunyi berurutan diputar satu per satu. */
let localFreeAt = 0;

function enqueueLocal(task: () => void, durMs: number) {
  const now = Date.now();
  const start = Math.max(now, localFreeAt);
  localFreeAt = start + durMs;
  const delay = start - now;
  if (delay <= 0) task();
  else window.setTimeout(task, delay);
}

/**
 * Ucapan bahasa Indonesia oleh suara sistem — dipakai untuk teriakan "Orado"
 * dan ucapan "Lewat". true = jalur suara sistem tersedia.
 */
function speakIndonesian(
  text: string,
  fallback: () => void,
  durMs = 1200,
  profile: TtsProfile = MALE_TTS,
): boolean {
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
    const pick = pickTtsVoice(profile);
    if (!pick) return false; // tanpa suara Indonesia → jatuh ke sintesis lokal
    const { voice } = pick;
    const synth = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang || "id-ID";
    // Nada dibiarkan asli bila jenis kelamin voice sudah cocok — supaya yang
    // terdengar benar-benar orang Indonesia, bukan suara yang dipelintir.
    u.pitch =
      pick.match === "beda"
        ? profile.prefer === "pria"
          ? PITCH_MALE_ON_FEMALE_VOICE
          : PITCH_FEMALE_ON_MALE_VOICE
        : profile.pitch;
    u.rate = profile.rate;
    console.info(
      `[suara] TTS "${text}" memakai voice: ${voice.name} (${voice.lang}) — ${profile.prefer}`,
    );
    let started = false;
    let done = false;
    // Tahan objek selama diucapkan agar tidak di-GC sebelum berbunyi.
    liveUtterances.add(u);
    const finish = () => {
      if (done) return;
      done = true;
      liveUtterances.delete(u);
    };
    // Watchdog: HANYA bila utterance tidak mulai DAN mesin suara benar-benar
    // menganggur (tidak speaking/pending). Mesin suara Chrome butuh waktu untuk
    // "bangun" pada ucapan pertama; ambang 0,9 detik yang lama membuat TTS asli
    // yang sebenarnya berjalan tetap diiringi suara sintetis. Sekarang 2,6
    // detik, dan tidak ada cadangan bila mesin masih sibuk.
    const watchdog = window.setTimeout(() => {
      if (started || done) return;
      if (synth.speaking || synth.pending) return; // masih di antrean → tunggu
      console.info(`[suara] TTS "${text}" tidak kunjung mulai → suara cadangan lokal`);
      finish();
      enqueueLocal(fallback, durMs);
    }, 2600);
    u.onstart = () => {
      started = true;
      window.clearTimeout(watchdog);
    };
    u.onend = () => {
      window.clearTimeout(watchdog);
      finish();
    };
    u.onerror = (ev) => {
      window.clearTimeout(watchdog);
      const err = ev.error;
      finish();
      // "interrupted" = sudah mulai lalu terpotong (mis. digantikan suara lain)
      // — sudah terdengar, jadi tidak perlu cadangan.
      if (err === "interrupted") return;
      // "canceled" yang TERJADI SEBELUM mulai (mis. tab disembunyikan / dibatalkan
      // browser) berarti benar-benar tak terdengar → bunyikan cadangan lokal,
      // supaya penanda "Lewat" tidak pernah sunyi total.
      if (err === "canceled" && started) return;
      console.info(`[suara] TTS gagal (${err}) → memakai suara cadangan lokal`);
      enqueueLocal(fallback, durMs);
    };
    // Chrome sering "macet" dalam status paused setelah tab disembunyikan;
    // selama paused, utterance baru tidak akan pernah dibunyikan.
    if (synth.paused) synth.resume();
    synth.speak(u);
    return true;
  } catch {
    return false;
  }
}

/**
 * Suara saat pemain/bot MELEWATI giliran: ucapan TTS "Lewat." dengan voice
 * bahasa Indonesia ASLI dari perangkat — voice pria untuk avatar pria, voice
 * wanita untuk avatar wanita. Suara sintesis lokal (formant vokal "Le-wat")
 * hanya dipakai bila perangkat benar-benar tidak punya voice Indonesia, jadi
 * penanda lewat selalu terdengar tanpa menutupi TTS aslinya.
 * Bunyi berurutan diputar satu per satu (antrean), bukan tumpang-tindih.
 */
export function playPass(gender: "male" | "female" = "male") {
  const profile = gender === "female" ? FEMALE_TTS : MALE_TTS;
  const localCue = () => {
    const c = ac();
    if (!c) return;
    // Ucapan "Le-wat" disintesis dari formant vokal (bukan bunyi "tok"), supaya
    // pemain tetap MENDENGAR kata "lewat" walau perangkat tanpa voice TTS.
    noiseBurst(c, 0, 0.035, 2400, 0.16); // konsonan "l" lembut
    vowel(c, 0.01, 0.16, 480, 1650, 0.2, 124); // "le"
    vowel(c, 0.19, 0.3, 700, 1150, 0.22, 118, { f1: 640, f2: 1000 }); // "wa"
    noiseBurst(c, 0.5, 0.03, 3600, 0.14); // akhiran "t"
  };
  enqueueLocal(() => {
    // Tunggu daftar suara sistem siap dulu (bisa asinkron) — suara sintetis
    // hanya dipakai bila perangkat BENAR-BENAR tidak punya voice Indonesia.
    withVoices(() => {
      if (!speakIndonesian("Lewat.", localCue, 800, profile)) {
        console.info(
          "[suara] tidak ada voice Indonesia di perangkat ini → memakai suara lokal untuk 'Lewat'",
        );
        localCue();
      }
    });
  }, 1800);
}

/**
 * Uji dengar TTS Indonesia dari halaman Audisi Suara: mengucapkan teks dengan
 * voice Indonesia sesuai jenis kelamin yang diminta (pria/wanita). Nama voice
 * yang dipakai dicatat di konsol; daftar voice bisa dilihat lewat
 * `indonesianVoiceReport()`.
 */
export function speakIndonesianForTest(text: string, gender: "male" | "female" = "male") {
  const profile = gender === "female" ? FEMALE_TTS : MALE_TTS;
  withVoices(() => {
    if (!speakIndonesian(text, () => {}, 1000, profile)) {
      console.info(
        "[suara] perangkat ini tidak menyediakan voice Indonesia → game memakai suara sintesis lokal",
      );
    }
  });
}

/**
 * Suara akhir ronde: MERIAH & GEMBIRA — sorak penonton + fanfare naik
 * (do–mi–sol–do) + kilau konfeti + akor penutup ceria.
 */
export function playRoundEnd() {
  const c = ac();
  if (!c) return;

  // Sorak penonton: gelombang noise dengan envelope naik-turun halus.
  const cheer = (at: number, dur: number, freq: number, gain: number) => {
    const t0 = c.currentTime + at;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / len);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t0);
    src.connect(f);
    f.connect(g);
    g.connect(c.destination);
    src.start(t0);
    src.stop(t0 + dur);
  };
  cheer(0, 1.5, 950, 0.3); // sorak cerah
  cheer(0.05, 1.5, 340, 0.22); // gemuruh gembira

  // Fanfare naik — nada positif, penuh semangat.
  const arp = [523.25, 659.25, 783.99, 1046.5];
  arp.forEach((f, i) => {
    tone(c, { freq: f, at: 0.05 + i * 0.11, dur: 0.2, type: "triangle", gain: 0.12 });
    tone(c, { freq: f * 2, at: 0.05 + i * 0.11, dur: 0.16, type: "sine", gain: 0.05 });
  });

  // Kilau konfeti + akor penutup C mayor yang ceria.
  noiseBurst(c, 0.5, 0.32, 5400, 0.11);
  [523.25, 659.25, 783.99].forEach((f, i) =>
    tone(c, { freq: f, at: 0.5, dur: 0.55, type: "triangle", gain: 0.075 - i * 0.01 }),
  );
}

/** Suara pengacakan batu: derak cepat + sapuan mengumpulkan. */
export function playShuffle() {
  const c = ac();
  if (!c) return;
  for (let i = 0; i < 16; i++) {
    const at = Math.random() * 1.15;
    noiseBurst(c, at, 0.04, 1100 + Math.random() * 1600, 0.22 + Math.random() * 0.2);
    tone(c, { freq: 130 + Math.random() * 140, at, dur: 0.05, type: "triangle", gain: 0.09 });
  }
  noiseBurst(c, 1.2, 0.32, 850, 0.18); // sapuan akhir (batu dikumpulkan)
}

/**
 * Sorak massa + teriakan "Orado!" — saat batu habis di kedua ujung (poin 2×).
 * Teriakan memakai voice TTS Indonesia sesuai avatar penyelesai: pria → voice
 * Indonesia pria, wanita → voice Indonesia wanita (sorakan tetap sintesis).
 */
export function playCrowdRoar(gender: "male" | "female" = "male") {
  const c = ac();
  if (!c) return;
  // Gelombang sorak massa: noise dengan envelope naik-turun halus.
  const swell = (at: number, dur: number, freq: number, gain: number) => {
    const t0 = c.currentTime + at;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((Math.PI * i) / len);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t0);
    src.connect(f);
    f.connect(g);
    g.connect(c.destination);
    src.start(t0);
    src.stop(t0 + dur);
  };
  swell(0, 1.9, 850, 0.5); // sorak tengah
  swell(0.05, 1.9, 300, 0.35); // gemuruh bawah
  // Teriakan "Orado!" — pengucapan Indonesia sesuai karakter gender penyelesai
  // bila tersedia; tanpa suara sistem, jatuh ke vokal sintetis di atas sorakan.
  const shout = () => {
    vowel(c, 0, 0.44, 400, 800, 0.34, 104); // "o"
    vowel(c, 0.44, 0.5, 760, 1200, 0.4, 110); // "ra"
    vowel(c, 0.94, 0.9, 360, 720, 0.34, 96); // "do"
    tone(c, { freq: 587.33, at: 0.94, dur: 0.9, type: "sine", gain: 0.045 }); // harmonis di atas
  };
  const profile = gender === "female" ? FEMALE_TTS : MALE_TTS;
  withVoices(() => {
    if (!speakIndonesian("Orado!", shout, 1500, profile)) enqueueLocal(shout, 1900);
  });
}

/** Fanfare meriah saat set/permainan selesai. */
export function playVictory() {
  const c = ac();
  if (!c) return;
  const arp = [523.25, 659.25, 783.99, 1046.5];
  arp.forEach((f, i) => {
    tone(c, { freq: f, at: i * 0.11, dur: 0.18, type: "square", gain: 0.09 });
    tone(c, { freq: f * 2, at: i * 0.11, dur: 0.14, type: "sine", gain: 0.05 });
  });
  // Akor final C mayor
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
    tone(c, { freq: f, at: 0.5, dur: 0.7, type: "triangle", gain: 0.08 - i * 0.01 }),
  );
  noiseBurst(c, 0.5, 0.35, 5200, 0.12); // kilau "confetti"
}
