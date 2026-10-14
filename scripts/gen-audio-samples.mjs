/**
 * Generator CONTOH EFEK SUARA (offline, tanpa dependensi) → public/audio/*.wav
 *
 * Skrip ini meniru rumus yang dipakai `src/lib/domino/sounds.ts` (tone, noiseBurst,
 * vowel, cheer/swell) tetapi dirender di Node menjadi WAV 16-bit PCM mono 22.05 kHz,
 * sehingga hasilnya bisa LANGSUNG DIDENGARKAN sebagai bahan pilihan suara meja.
 *
 * Jalankan:  bun run scripts/gen-audio-samples.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SR = 22050;
const OUT_DIR = join(process.cwd(), "public", "audio");

/* ── DSP dasar (meniru Web Audio) ─────────────────────────────────────── */

/** Bandpass biquad (0 dB peak gain, sama seperti BiquadFilter "bandpass"). */
function bandpass(input, freq, Q) {
  const out = new Float32Array(input.length);
  const freqAt = typeof freq === "function" ? freq : () => freq;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const w0 = (2 * Math.PI * freqAt(i)) / SR;
    const alpha = Math.sin(w0) / (2 * Q);
    const cosw = Math.cos(w0);
    const b0 = alpha, b2 = -alpha;
    const a0 = 1 + alpha, a1 = -2 * cosw, a2 = 1 - alpha;
    const x0 = input[i];
    const y0 = (b0 * x0 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    out[i] = y0;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
  }
  return out;
}

/** Gelombang dasar (mirip OscillatorNode). */
function wave(type, phase) {
  const p = phase - Math.floor(phase);
  if (type === "sine") return Math.sin(2 * Math.PI * p);
  if (type === "square") return p < 0.5 ? 1 : -1;
  if (type === "triangle") return 1 - 4 * Math.abs(p - 0.5);
  return 2 * p - 1; // sawtooth
}

/** Envelope dari rangkaian segmen (mendukung ramp eksponensial ala Web Audio). */
function envelope(len, segments) {
  const env = new Float32Array(len);
  let s = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    while (s < segments.length - 1 && t > segments[s][2]) s++;
    const [t0, v0, t1, v1, mode] = segments[s];
    if (t <= t0) env[i] = v0;
    else if (t >= t1) env[i] = v1;
    else if (mode === "exp") env[i] = v0 * Math.pow(v1 / v0, (t - t0) / (t1 - t0));
    else env[i] = v0 + (v1 - v0) * ((t - t0) / (t1 - t0));
  }
  return env;
}

/** Nada tunggal (tone). */
function tone({ freq, dur, type = "sine", gain = 0.15, at = 0, slideTo }) {
  const len = Math.ceil((dur + 0.06) * SR);
  const env = envelope(len, [
    [0, 0.0001, 0.012, gain, "exp"],
    [0.012, gain, dur, 0.0001, "exp"],
  ]);
  const out = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = slideTo ? freq * Math.pow(slideTo / freq, Math.min(1, t / dur)) : freq;
    phase += f / SR;
    out[i] = wave(type, phase) * env[i];
  }
  return { buf: out, at };
}

/** Dentuman noise pendek (batu/klik). */
function noiseBurst({ at = 0, dur, freq, gain }) {
  const len = Math.max(1, Math.floor(SR * dur));
  const raw = new Float32Array(len);
  for (let i = 0; i < len; i++) raw[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const filtered = bandpass(raw, freq, 1.2);
  const env = envelope(len, [[0, gain, dur, 0.0001, "exp"]]);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) out[i] = filtered[i] * env[i];
  return { buf: out, at };
}

/** Vokal dua formant (dipakai untuk kata "Le-wat" / "O-ra-do"). */
function vowel({ at = 0, dur, f1, f2, gain, base = 118, glide }) {
  const len = Math.ceil((dur + 0.06) * SR);
  const raw = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = glide ? base + (base * 1.06 - base) * Math.min(1, t / dur) : base;
    phase += f / SR;
    raw[i] = wave("sawtooth", phase);
  }
  const a = bandpass(
    raw,
    glide ? (i) => f1 + (glide.f1 - f1) * Math.min(1, i / SR / dur) : f1,
    9,
  );
  const b = bandpass(
    raw,
    glide ? (i) => f2 + (glide.f2 - f2) * Math.min(1, i / SR / dur) : f2,
    11,
  );
  const env = envelope(len, [
    [0, 0.0001, 0.04, gain, "exp"],
    [0.04, gain, Math.max(0.05, dur - 0.08), gain, "set"],
    [Math.max(0.05, dur - 0.08), gain, dur, 0.0001, "exp"],
  ]);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) out[i] = (a[i] * 1 + b[i] * 0.55) * env[i];
  return { buf: out, at };
}

/** Gelombang sorak penonton (noise berenvelope, difilter bandpass). */
function swell({ at = 0, dur, freq, gain }) {
  const len = Math.floor(SR * dur);
  const raw = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const env = Math.sin((Math.PI * i) / len);
    raw[i] = (Math.random() * 2 - 1) * env;
  }
  const filtered = bandpass(raw, freq, 0.8);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) out[i] = filtered[i] * gain;
  return { buf: out, at };
}

/* ── Campuran tiap efek (rumus disalin dari sounds.ts) ───────────────── */

/** "Le-wat" sintesis lokal; `scale` > 1 = varian nada lebih tinggi (wanita). */
function passLocal(scale = 1) {
  return [
    noiseBurst({ at: 0, dur: 0.035, freq: 2400, gain: 0.16 }),
    vowel({ at: 0.01, dur: 0.16, f1: 480 * scale, f2: 1650 * scale, gain: 0.2, base: 124 * scale }),
    vowel({
      at: 0.19, dur: 0.3, f1: 700 * scale, f2: 1150 * scale, gain: 0.22, base: 118 * scale,
      glide: { f1: 640 * scale, f2: 1000 * scale },
    }),
    noiseBurst({ at: 0.5, dur: 0.03, freq: 3600, gain: 0.14 }),
  ];
}

function tilePlace() {
  return [
    noiseBurst({ at: 0, dur: 0.05, freq: 1600, gain: 0.5 }),
    tone({ freq: 190, slideTo: 95, dur: 0.09, type: "triangle", gain: 0.25 }),
  ];
}

function turnChime() {
  return [
    tone({ freq: 1046.5, at: 0, dur: 0.1, type: "square", gain: 0.18 }),
    tone({ freq: 1318.51, at: 0.13, dur: 0.13, type: "square", gain: 0.2 }),
  ];
}

function tick() {
  return [
    noiseBurst({ at: 0, dur: 0.03, freq: 3600, gain: 0.3 }),
    tone({ freq: 1765, dur: 0.1, type: "square", gain: 0.24 }),
    tone({ freq: 3530, dur: 0.07, type: "sine", gain: 0.1 }),
  ];
}

function shuffle() {
  const parts = [];
  for (let i = 0; i < 16; i++) {
    const at = Math.random() * 1.15;
    parts.push(noiseBurst({ at, dur: 0.04, freq: 1100 + Math.random() * 1600, gain: 0.22 + Math.random() * 0.2 }));
    parts.push(tone({ freq: 130 + Math.random() * 140, at, dur: 0.05, type: "triangle", gain: 0.09 }));
  }
  parts.push(noiseBurst({ at: 1.2, dur: 0.32, freq: 850, gain: 0.18 }));
  return parts;
}

function roundEnd() {
  const arp = [523.25, 659.25, 783.99, 1046.5];
  const parts = [
    swell({ at: 0, dur: 1.5, freq: 950, gain: 0.3 }),
    swell({ at: 0.05, dur: 1.5, freq: 340, gain: 0.22 }),
  ];
  arp.forEach((f, i) => {
    parts.push(tone({ freq: f, at: 0.05 + i * 0.11, dur: 0.2, type: "triangle", gain: 0.12 }));
    parts.push(tone({ freq: f * 2, at: 0.05 + i * 0.11, dur: 0.16, type: "sine", gain: 0.05 }));
  });
  parts.push(noiseBurst({ at: 0.5, dur: 0.32, freq: 5400, gain: 0.11 }));
  [523.25, 659.25, 783.99].forEach((f, i) =>
    parts.push(tone({ freq: f, at: 0.5, dur: 0.55, type: "triangle", gain: 0.075 - i * 0.01 })),
  );
  return parts;
}

function crowdOrado() {
  const parts = [
    swell({ at: 0, dur: 1.9, freq: 850, gain: 0.5 }),
    swell({ at: 0.05, dur: 1.9, freq: 300, gain: 0.35 }),
    vowel({ at: 0, dur: 0.44, f1: 400, f2: 800, gain: 0.34, base: 104 }),
    vowel({ at: 0.44, dur: 0.5, f1: 760, f2: 1200, gain: 0.4, base: 110 }),
    vowel({ at: 0.94, dur: 0.9, f1: 360, f2: 720, gain: 0.34, base: 96 }),
    tone({ freq: 587.33, at: 0.94, dur: 0.9, type: "sine", gain: 0.045 }),
  ];
  return parts;
}

function victory() {
  const arp = [523.25, 659.25, 783.99, 1046.5];
  const parts = [];
  arp.forEach((f, i) => {
    parts.push(tone({ freq: f, at: i * 0.11, dur: 0.18, type: "square", gain: 0.09 }));
    parts.push(tone({ freq: f * 2, at: i * 0.11, dur: 0.14, type: "sine", gain: 0.05 }));
  });
  arp.forEach((f, i) =>
    parts.push(tone({ freq: f, at: 0.5, dur: 0.7, type: "triangle", gain: 0.08 - i * 0.01 })),
  );
  parts.push(noiseBurst({ at: 0.5, dur: 0.35, freq: 5200, gain: 0.12 }));
  return parts;
}

const SAMPLES = [
  ["batu-diletakkan", "Batu domino diletakkan di meja (tek kayu)", tilePlace],
  ["giliran", "Ganti giliran (bunyi bip dua nada)", turnChime],
  ["detik-akhir", "Detikan detik terakhir giliran", tick],
  ["lewat-lokal-pria", "Ucapan 'Lewat' (suara sintesis lokal, nada pria)", () => passLocal(1)],
  ["lewat-lokal-wanita", "Ucapan 'Lewat' (suara sintesis lokal, nada wanita)", () => passLocal(1.25)],
  ["kocok-batu", "Pengacakan batu", shuffle],
  ["akhir-ronde", "Ronde selesai (sorak + fanfare)", roundEnd],
  ["sorak-orado", "Habis dua ujung: sorak + teriakan 'Orado'", crowdOrado],
  ["kemenangan", "Menang set / permainan selesai", victory],
];

/* ── Render & tulis WAV ───────────────────────────────────────────────── */

function mix(parts) {
  let end = 0;
  for (const p of parts) end = Math.max(end, (p.at ?? 0) + p.buf.length / SR);
  const total = Math.ceil((end + 0.08) * SR);
  const out = new Float32Array(total);
  for (const p of parts) {
    const off = Math.floor((p.at ?? 0) * SR);
    for (let i = 0; i < p.buf.length; i++) {
      const j = off + i;
      if (j < total) out[j] += p.buf[i];
    }
  }
  // Normalisasi ke 0.9 (agar jelas terdengar, tidak pecah), lalu fade 8 ms
  // di awal & akhir supaya tidak ada klik.
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const g = peak > 0 ? 0.9 / peak : 1;
  const fade = Math.floor(SR * 0.008);
  for (let i = 0; i < out.length; i++) {
    let v = out[i] * g;
    if (i < fade) v *= i / fade;
    const rest = out.length - i;
    if (rest < fade) v *= rest / fade;
    out[i] = v;
  }
  return out;
}

function toWav(samples) {
  const len = samples.length;
  const buf = Buffer.alloc(44 + len * 2);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + len * 2, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(len * 2, 40);
  for (let i = 0; i < len; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}

mkdirSync(OUT_DIR, { recursive: true });
for (const [id, , build] of SAMPLES) {
  const samples = mix(build());
  const file = join(OUT_DIR, `${id}.wav`);
  writeFileSync(file, toWav(samples));
  console.log(`✔ ${id}.wav — ${(samples.length / SR).toFixed(2)}s (${Math.round(samples.length / SR * 22050 * 2 / 1024)} KB)`);
}
console.log(`\nSelesai. ${SAMPLES.length} file di ${OUT_DIR}`);
