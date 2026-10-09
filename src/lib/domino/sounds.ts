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
      synth.onvoiceschanged = () => {
        indonesianVoices();
      };
      // Bila mesin suara tertinggal dalam status paused (mis. setelah tab
      // disembunyikan), bangunkan pada interaksi pertama pengguna.
      if (synth.paused) synth.resume();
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
   Teriakan "Orado" & ucapan "Lewat" memakai jalur suara sistem bahasa
   Indonesia (Web Speech API) bila tersedia; bila tidak, jatuh ke efek lokal.
   Ucapan "Lewat" memilih suara sesuai avatar pemain: laki-laki → orang tua
   serak, perempuan → wanita lembut (lihat playPass).
   ———————————————————————————————————————————————————————————————— */

type TtsProfile = { prefer: "pria" | "wanita" | "bebas"; pitch: number; rate: number };

/** Karakter orang tua pria serak — "Orado" & "Lewat" pemain laki-laki. */
const ELDERLY_TTS: TtsProfile = { prefer: "pria", pitch: 0.65, rate: 0.8 };

/** Karakter wanita lembut — "Lewat" pemain perempuan. */
const SOFT_FEMALE_TTS: TtsProfile = { prefer: "wanita", pitch: 1.25, rate: 1 };

const TTS_PRIA_RE = /(ardi|rizaldi|ridwan|bambang|pria|male|laki)/i;
const TTS_WANITA_RE = /(gadis|damayanti|siti|nurhayati|wanita|perempuan|female|google)/i;

let ttsIdVoices: SpeechSynthesisVoice[] | null = null;

/** Suara bahasa Indonesia (id-ID) yang tersedia di perangkat. */
function indonesianVoices(): SpeechSynthesisVoice[] {
  if (ttsIdVoices && ttsIdVoices.length > 0) return ttsIdVoices;
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
    const idOnly = (window.speechSynthesis.getVoices() ?? []).filter((v) =>
      v.lang?.toLowerCase().replace("_", "-").startsWith("id"),
    );
    if (idOnly.length > 0) ttsIdVoices = idOnly;
    return idOnly;
  } catch {
    return [];
  }
}

/** Pilih suara Indonesia yang paling sesuai karakter (pria/wanita). */
function pickTtsVoice(profile: TtsProfile): SpeechSynthesisVoice | null {
  const list = indonesianVoices();
  if (list.length === 0) return null;
  let best = list[0];
  let bestScore = -Infinity;
  for (const vc of list) {
    const name = vc.name ?? "";
    const pria = TTS_PRIA_RE.test(name);
    const wanita = TTS_WANITA_RE.test(name);
    let s = vc.localService ? 1 : 0;
    if (profile.prefer === "pria") s += pria ? 3 : wanita ? -3 : 0;
    else if (profile.prefer === "wanita") s += wanita ? 3 : pria ? -3 : 0;
    if (s > bestScore) {
      bestScore = s;
      best = vc;
    }
  }
  return best;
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
  profile: TtsProfile = ELDERLY_TTS,
): boolean {
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
    const voice = pickTtsVoice(profile);
    if (!voice) return false; // tanpa suara Indonesia → jatuh ke sintesis lokal
    const synth = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang || "id-ID";
    u.pitch = profile.pitch;
    u.rate = profile.rate;
    let started = false;
    // Tahan objek selama diucapkan agar tidak di-GC sebelum berbunyi.
    liveUtterances.add(u);
    const release = () => liveUtterances.delete(u);
    u.onstart = () => {
      started = true;
    };
    u.onend = release;
    u.onerror = (ev) => {
      const err = ev.error;
      release();
      // "interrupted" = sudah mulai lalu terpotong (mis. digantikan suara lain)
      // — sudah terdengar, jadi tidak perlu cadangan.
      if (err === "interrupted") return;
      // "canceled" yang TERJADI SEBELUM mulai (mis. tab disembunyikan / dibatalkan
      // browser) berarti benar-benar tak terdengar → bunyikan cadangan lokal,
      // supaya penanda "Lewat" tidak pernah sunyi total.
      if (err === "canceled" && started) return;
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
 * Suara saat pemain/bot MELEWATI giliran: ucapan TTS "Lewat." oleh suara
 * sistem bahasa Indonesia asli — pria serak (orang tua) untuk avatar
 * laki-laki, wanita lembut untuk avatar perempuan. Bila perangkat tidak
 * punya suara Indonesia, jatuh ke efek lokal ("tok" kayu + dua nada turun).
 * Bunyi berurutan diputar satu per satu (antrean), bukan tumpang-tindih.
 */
export function playPass(gender: "male" | "female" = "male") {
  const profile = gender === "female" ? SOFT_FEMALE_TTS : ELDERLY_TTS;
  const localCue = () => {
    const c = ac();
    if (!c) return;
    // "Tok" kayu lembut sebagai penanda lewat.
    noiseBurst(c, 0, 0.04, 900, 0.4);
    tone(c, { freq: 240, slideTo: 150, dur: 0.07, type: "triangle", gain: 0.2 });
    // Dua nada turun lembut — jelas & ramah telinga, tanpa kesan suara buatan.
    tone(c, { freq: 587.33, at: 0.05, dur: 0.14, type: "triangle", gain: 0.16 });
    tone(c, { freq: 440, at: 0.17, dur: 0.2, type: "triangle", gain: 0.14 });
  };
  enqueueLocal(() => {
    if (!speakIndonesian("Lewat.", localCue, 800, profile)) localCue();
  }, 650);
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
 * Karakter suara teriakan mengikuti avatar penyelesai: laki-laki → orang tua
 * serak, perempuan → wanita lembut.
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
  const profile = gender === "female" ? SOFT_FEMALE_TTS : ELDERLY_TTS;
  if (!speakIndonesian("Orado!", shout, 1500, profile)) enqueueLocal(shout, 1900);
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
