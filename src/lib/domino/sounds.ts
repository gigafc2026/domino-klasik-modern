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
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        indonesianVoices();
      };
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
   Ucapan "Lewat" & "Orado" — dua jalur:
   1. Suara sistem bahasa Indonesia (Web Speech API) ber karakter orang tua
      bila tersedia di perangkat → pengucapan asli orang Indonesia.
   2. Sintesis fonetik lokal sebagai cadangan.
   ———————————————————————————————————————————————————————————————— */

type TtsProfile = { prefer: "pria" | "wanita" | "bebas"; pitch: number; rate: number };

/** Karakter orang tua — dipakai semua ucapan ("Lewat" & "Orado"). */
const ELDERLY_TTS: TtsProfile = { prefer: "pria", pitch: 0.65, rate: 0.8 };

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

/* Antrean cadangan lokal — beberapa pemain lewat berurutan diucapkan satu per satu. */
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
 * Ucapan bahasa Indonesia oleh suara sistem (karakter orang tua).
 * Panggilan beruntun (mis. beberapa pemain lewat berturut-turut) masuk antrean
 * alami speechSynthesis dan diucapkan satu per satu sesuai jumlah pemain.
 * true = jalur suara sistem tersedia.
 */
function speakIndonesian(text: string, fallback: () => void, durMs = 1200): boolean {
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
    const voice = pickTtsVoice(ELDERLY_TTS);
    if (!voice) return false; // tanpa suara Indonesia → jatuh ke sintesis lokal
    const synth = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang || "id-ID";
    u.pitch = ELDERLY_TTS.pitch;
    u.rate = ELDERLY_TTS.rate;
    u.onerror = (ev) => {
      // "canceled"/"interrupted" berarti ucapan lama dibatalkan, bukan gagal.
      if (ev.error === "canceled" || ev.error === "interrupted") return;
      enqueueLocal(fallback, durMs);
    };
    // Tanpa cancel: antrean bawaan speechSynthesis memutar ucapan beruntun
    // satu per satu (Lewat… Lewat… Lewat) sesuai jumlah pemain yang lewat.
    synth.speak(u);
    return true;
  } catch {
    return false;
  }
}

type LocalVoice = {
  f0: number; // nada dasar (Hz)
  tempo: number; // skala waktu (>1 = lebih lambat)
  fs: number; // skala formant (panjang traktus vokal)
  amp: number; // volume puncak
  rough: number; // 0..1 — napas/kasar (karakter orang tua)
  jitter: number; // guncangan nada (cents) agar terdengar manusiawi
};

/** Sintesis lokal cadangan — karakter orang tua: nada rendah, lambat, berat napas. */
const LOCAL_ELDERLY: LocalVoice = {
  f0: 98,
  tempo: 1.18,
  fs: 1,
  amp: 0.32,
  rough: 0.12,
  jitter: 10,
};

/**
 * Sintesis fonetik lokal "le-wat" (cadangan, karakter orang tua): satu sumber
 * glotal melewati tiga resonansi formant yang digerakkan fonem per fonem —
 * /l/ → /e/ → glides /w/ → /a/ (tekanan) → jeda tutup → letusan /t/ akhir.
 * Intonasi landai seperti bahasa Indonesia, tanpa nada dengung buatan.
 */
function speakLewat(c: AudioContext) {
  const p = LOCAL_ELDERLY;
  const t0 = c.currentTime + 0.02;
  const at = (t: number) => t0 + t * p.tempo;
  const hz = (f: number) => f * p.fs;
  const A = p.amp;

  // Sumber glotal: sawtooth dengan intonasi landai (deklinafi alami).
  const osc = c.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(p.f0 * 1.02, at(0));
  osc.frequency.linearRampToValueAtTime(p.f0, at(0.35));
  osc.frequency.linearRampToValueAtTime(p.f0 * 0.92, at(0.65));
  // Guncangan nada kecil agar terdengar seperti suara manusia.
  const jitterCurve: number[] = [];
  for (let i = 0; i < 48; i++) jitterCurve.push((Math.random() * 2 - 1) * p.jitter);
  osc.detune.setValueCurveAtTime(jitterCurve, t0, 0.68 * p.tempo);

  // Gain utama → lowpass lembut → speaker.
  const master = c.createGain();
  master.gain.setValueAtTime(0.0001, t0);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 5200;
  master.connect(lp);
  lp.connect(c.destination);

  // Tiga resonansi formant paralel — model vokal ala Klatt.
  const formant = (q: number, vol: number) => {
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = q;
    const fg = c.createGain();
    fg.gain.value = vol;
    osc.connect(f);
    f.connect(fg);
    fg.connect(master);
    return f;
  };
  const F1 = formant(6, 1);
  const F2 = formant(8, 0.55);
  const F3 = formant(9, 0.22);

  // Trajektori formant: titik kembar = tahan (hold), selain itu merangkak.
  const glide = (flt: BiquadFilterNode, pts: [number, number][]) => {
    flt.frequency.setValueAtTime(hz(pts[0][1]), at(pts[0][0]));
    for (let i = 1; i < pts.length; i++) {
      flt.frequency.linearRampToValueAtTime(hz(pts[i][1]), at(pts[i][0]));
    }
  };
  //          /l/   →  /e/          hold      →  /w/       hold   →  /a/          hold
  glide(F1, [[0, 360], [0.05, 480], [0.19, 480], [0.27, 330], [0.33, 330], [0.4, 780], [0.65, 780]]);
  glide(F2, [[0, 1150], [0.05, 1950], [0.19, 1950], [0.27, 760], [0.33, 760], [0.4, 1250], [0.65, 1250]]);
  glide(F3, [[0, 2950], [0.05, 2600], [0.19, 2600], [0.27, 2450], [0.33, 2450], [0.4, 2500], [0.65, 2500]]);

  // Amplitudo: /l/ pelan → /e/ penuh → /w/ menyempit → /a/ stres → senyap.
  master.gain.exponentialRampToValueAtTime(A * 0.45, at(0.035));
  master.gain.exponentialRampToValueAtTime(A * 0.85, at(0.1));
  master.gain.setValueAtTime(A * 0.85, at(0.19));
  master.gain.exponentialRampToValueAtTime(A * 0.5, at(0.3));
  master.gain.exponentialRampToValueAtTime(A, at(0.44));
  master.gain.setValueAtTime(A, at(0.6));
  master.gain.exponentialRampToValueAtTime(0.0001, at(0.65)); // jeda tutup /t/

  // Napas/kasar untuk suara tua & serak: desis melewati formant + sub-nada.
  if (p.rough > 0) {
    const dur = 0.66 * p.tempo;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const noise = c.createBufferSource();
    noise.buffer = buf;
    const ng = c.createGain();
    ng.gain.value = A * p.rough * 0.45;
    noise.connect(ng);
    ng.connect(F1);
    ng.connect(F2);
    ng.connect(F3);
    noise.start(t0);
    noise.stop(t0 + dur);

    const sub = c.createOscillator();
    sub.type = "triangle";
    sub.frequency.setValueAtTime(p.f0 / 2, at(0));
    sub.frequency.linearRampToValueAtTime((p.f0 * 0.92) / 2, at(0.65));
    const sg = c.createGain();
    sg.gain.value = A * p.rough * 0.3;
    sub.connect(sg);
    sg.connect(F1);
    sg.connect(F2);
    sub.start(t0);
    sub.stop(at(0.66));
  }

  osc.start(t0);
  osc.stop(at(0.68));

  // Letusan /t/ akhir kata: setelah jeda tutup yang senyap.
  noiseBurst(c, 0.02 + 0.7 * p.tempo, 0.045, 4200, Math.min(0.4, A * 1.1));
}

/**
 * Suara saat pemain/bot MELEWATI giliran: "Lewat" diucapkan dengan
 * pengucapan orang Indonesia ber karakter orang tua.
 */
export function playPass() {
  const local = () => {
    const c = ac();
    if (c) speakLewat(c);
  };
  // Beberapa pemain lewat berturut-turut → ucapan "Lewat" satu per satu.
  if (speakIndonesian("Lewat.", local, 1100)) return;
  enqueueLocal(local, 1000);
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

/** Sorak massa + teriakan "Orado!" — saat batu habis di kedua ujung (poin 2×). */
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
  // Teriakan "Orado!" — pengucapan Indonesia karakter orang tua bila tersedia;
  // tanpa suara sistem, jatuh ke vokal sintetis di atas sorakan.
  const shout = () => {
    vowel(c, 0, 0.44, 400, 800, 0.34, 104); // "o"
    vowel(c, 0.44, 0.5, 760, 1200, 0.4, 110); // "ra"
    vowel(c, 0.94, 0.9, 360, 720, 0.34, 96); // "do"
    tone(c, { freq: 587.33, at: 0.94, dur: 0.9, type: "sine", gain: 0.045 }); // harmonis di atas
  };
  if (!speakIndonesian("Orado!", shout, 1500)) enqueueLocal(shout, 1900);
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
