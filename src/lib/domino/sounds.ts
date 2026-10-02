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

/** Pilihan suara manusia yang mengucapkan "Lewat" (dipilih pemain). */
export type PassVoice = "pria" | "wanita" | "anak" | "tua" | "serak";

export const PASS_VOICES: { id: PassVoice; label: string; hint: string }[] = [
  { id: "pria", label: "Pria", hint: "Jelas & tenang — suara bawaan" },
  { id: "wanita", label: "Wanita", hint: "Tinggi & tegas" },
  { id: "anak", label: "Anak", hint: "Cepat & ceria" },
  { id: "tua", label: "Tua", hint: "Berat, lambat & berat napas" },
  { id: "serak", label: "Serak", hint: "Rapuh & sedikit berbisik" },
];

const PASS_VOICE_KEY = "orao.passVoice";
let passVoiceCache: PassVoice | null = null;

/** Suara "Lewat" yang sedang dipakai (tersimpan di localStorage). */
export function getPassVoice(): PassVoice {
  if (passVoiceCache) return passVoiceCache;
  try {
    const raw = window.localStorage.getItem(PASS_VOICE_KEY);
    if (raw && PASS_VOICES.some((v) => v.id === raw)) passVoiceCache = raw as PassVoice;
  } catch {
    /* localStorage bisa tidak tersedia — pakai bawaan */
  }
  return passVoiceCache ?? "pria";
}

/** Pilih & simpan suara "Lewat". */
export function setPassVoice(v: PassVoice) {
  passVoiceCache = v;
  try {
    window.localStorage.setItem(PASS_VOICE_KEY, v);
  } catch {
    /* abaikan */
  }
}

/** Ucapan "Lewat" dengan karakter suara manusia yang dipilih. */
function speakLewat(c: AudioContext, v: PassVoice) {
  switch (v) {
    case "wanita": {
      // "Le" — nada tinggi, formant terang.
      vowel(c, 0, 0.26, 400, 2150, 0.3, 214);
      // "waaat" — /u/ menuju /a/, sedikit melandai di akhir.
      vowel(c, 0.22, 0.46, 330, 780, 0.34, 206, { f1: 880, f2: 1320 });
      noiseBurst(c, 0.7, 0.05, 3600, 0.34);
      break;
    }
    case "anak": {
      // Pendek, cepat, nada anak-anak.
      vowel(c, 0, 0.2, 430, 2350, 0.3, 285);
      vowel(c, 0.17, 0.34, 350, 850, 0.34, 275, { f1: 950, f2: 1450 });
      noiseBurst(c, 0.48, 0.04, 4200, 0.3);
      break;
    }
    case "tua": {
      // Lambat, berat, diiringi napas tua.
      vowel(c, 0, 0.36, 380, 1750, 0.3, 96);
      vowel(c, 0.32, 0.56, 300, 700, 0.34, 88, { f1: 760, f2: 1150 });
      noiseBurst(c, 0.34, 0.34, 700, 0.06);
      noiseBurst(c, 0.9, 0.06, 2600, 0.3);
      break;
    }
    case "serak": {
      // Rapuh — vokal rendah disertai desis napas.
      vowel(c, 0, 0.3, 360, 1900, 0.26, 128);
      noiseBurst(c, 0.02, 0.26, 1800, 0.14);
      vowel(c, 0.26, 0.48, 320, 740, 0.3, 118, { f1: 820, f2: 1240 });
      noiseBurst(c, 0.3, 0.42, 1400, 0.12);
      noiseBurst(c, 0.76, 0.05, 3000, 0.34);
      break;
    }
    default: {
      // Pria — jelas & tenang (suara bawaan, sama dengan versi lama).
      vowel(c, 0, 0.3, 300, 2150, 0.36, 134);
      vowel(c, 0.24, 0.42, 340, 720, 0.42, 116, { f1: 790, f2: 1180 });
      noiseBurst(c, 0.64, 0.05, 3300, 0.4);
    }
  }
}

/**
 * Suara saat pemain/bot MELEWATI giliran: vokal jelas "Lewat".
 * `voice` opsional — tanpa argumen memakai suara yang dipilih pemain.
 */
export function playPass(voice?: PassVoice) {
  const c = ac();
  if (!c) return;
  speakLewat(c, voice ?? getPassVoice());
}

/** Suara ronde berakhir: nada turun tiga kali. */
export function playRoundEnd() {
  const c = ac();
  if (!c) return;
  const seq = [659.25, 554.37, 440];
  seq.forEach((f, i) => tone(c, { freq: f, at: i * 0.14, dur: 0.22, type: "triangle", gain: 0.14 }));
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

/** Sorak massa "ORRAADOOOO" — untuk habis dua ujung cocok (poin 2×). */
export function playCrowdRoar() {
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
  // Teriakan "OOO-RAAA-DOOO" (vokal manusia di atas sorakan).
  vowel(c, 0, 0.44, 400, 800, 0.34, 118); // "ooo"
  vowel(c, 0.44, 0.5, 760, 1200, 0.4, 126); // "raaa"
  vowel(c, 0.94, 0.9, 360, 720, 0.34, 110); // "dooo"
  tone(c, { freq: 659.25, at: 0.94, dur: 0.9, type: "sine", gain: 0.045 }); // harmonis di atas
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
