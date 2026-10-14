/**
 * Membuat rekaman manusia Indonesia untuk ucapan "Lewat" yang dipakai meja
 * domino (lihat `passClipUrls` di src/lib/domino/sounds.ts):
 *   public/audio/lewat-pria.mp3   → voice Indonesia PRIA (id-ID-ArdiNeural)
 *   public/audio/lewat-wanita.mp3 → voice Indonesia WANITA (id-ID-GadisNeural)
 *
 * Butuh kunci Microsoft Azure Speech (Speech resource):
 *   AZURE_SPEECH_KEY=xxxx AZURE_SPEECH_REGION=southeastasia \
 *     bun run scripts/fetch-pass-clips.mjs
 *
 * Kuota gratis F0: 500.000 karakter neural/bulan — dua kata ini memakai < 20.
 * Ganti teks bila perlu: TEXT="Lewat" bun run scripts/fetch-pass-clips.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const KEY = process.env.AZURE_SPEECH_KEY;
const REGION = process.env.AZURE_SPEECH_REGION;
const TEXT = process.env.TEXT ?? "Lewat";

if (!KEY || !REGION) {
  console.error(
    "Kunci belum ada. Jalankan dengan:\n" +
      "  AZURE_SPEECH_KEY=<kunci> AZURE_SPEECH_REGION=<wilayah> bun run scripts/fetch-pass-clips.mjs",
  );
  process.exit(2);
}

const OUT_DIR = join(process.cwd(), "public", "audio");
const CLIPS = [
  { file: "lewat-pria.mp3", voice: "id-ID-ArdiNeural", gender: "pria" },
  { file: "lewat-wanita.mp3", voice: "id-ID-GadisNeural", gender: "wanita" },
];

mkdirSync(OUT_DIR, { recursive: true });

let failures = 0;
for (const clip of CLIPS) {
  const ssml =
    `<speak version='1.0' xml:lang='id-ID'>` +
    `<voice name='${clip.voice}'>` +
    `<prosody rate='0%' pitch='0%'>${TEXT}</prosody>` +
    `</voice></speak>`;
  const res = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": KEY,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "domino-gaple-101",
    },
    body: ssml,
  }).catch((err) => {
    console.error(`✖ ${clip.file}: gagal menghubungi Azure — ${err.message}`);
    failures++;
    return null;
  });
  if (!res) continue;
  if (!res.ok) {
    console.error(`✖ ${clip.file}: HTTP ${res.status} — ${await res.text().catch(() => "")}`);
    failures++;
    continue;
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.byteLength < 1000) {
    console.error(`✖ ${clip.file}: berkas terlalu kecil (${bytes.byteLength} byte)`);
    failures++;
    continue;
  }
  writeFileSync(join(OUT_DIR, clip.file), bytes);
  console.log(
    `✔ ${clip.file} — voice ${clip.voice} (${clip.gender}), "${TEXT}", ${(bytes.byteLength / 1024).toFixed(1)} KB`,
  );
}

if (failures > 0) {
  console.error(`\n${failures} berkas gagal dibuat.`);
  process.exit(1);
}
console.log("\nSelesai. Buka /efek-suara → bagian 2 untuk mendengarkan kedua rekaman ini.");
