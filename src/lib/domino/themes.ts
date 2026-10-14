import type { CSSProperties } from "react";
import { ORADO_PAGE_BAND, ORADO_PAGE_BG, ORADO_TOKENS } from "./orado";

/** Palet warna titik (pip) domino: highlight, warna dasar, dan bayangan. */
export type PipPalette = { light: string; base: string; dark: string };

/**
 * Satu "kulit" (skin) visual untuk meja dan batu domino.
 * Semua nilai di sini adalah CSS mentah agar dapat dipakai langsung sebagai
 * inline style, sehingga admin bisa memilih tampilan tanpa mengubah kode Tailwind.
 */
export type DominoTheme = {
  id: string;
  name: string;
  tagline: string;
  /** Warna permukaan batu (gradien diagonal). */
  faceFrom: string;
  faceVia: string;
  faceTo: string;
  edge: string; // warna garis tepi batu
  glaze: string; // lapisan kilau permukaan batu
  /**
   * Lapisan tekstur tambahan di ATAS permukaan batu (opsional). Dipakai tema
   * bernuansa kaca/akrilik (kilau diagonal) atau resin berdaun emas (serpihan
   * emas). Format: satu atau beberapa lapisan `background` CSS yang dipisah koma.
   */
  faceTexture?: string;
  divider: string; // garis pembatas tengah batu
  separator: string; // garis pemisah antar-belahan
  pipRed: PipPalette;
  pipBlack: PipPalette;
  /**
   * Warna pendar (glow) titik domino (opsional). Bila diisi, pip tidak lagi
   * tampak terukir (concave) melainkan MENYALA — dipakai tema akrilik/kaca
   * dengan titik putih terang.
   */
  pipGlow?: string;
  /** Batu tertutup (menghadap bawah). */
  backFrom: string;
  backVia: string;
  backTo: string;
  backEdge: string;
  backGem: string;
  // ── Meja ──
  wood: string; // tekstur bingkai kayu
  felt: string; // pusat beludru meja
  feltDeep: string; // tepi beludru meja
  trough: string; // tekstur nampan batu pemain
  bolt: string; // baut kuningan sudut meja
  /**
   * Warna teks di ATAS beludru meja (label ujung, pesan meja kosong). Opsional;
   * bawaan memakai putih. Diisi gelap untuk tema bermeja TERANG agar tetap
   * terbaca (mis. "Studio Modern").
   */
  feltInk?: string;
  /**
   * Latar SELURUH halaman meja (opsional): halaman 2v2, 1v3, dan latihan online
   * memakai latar ini alih-alih warna halaman bawaan. Dipakai tema bergaya arena
   * (mis. "Orado Gaple") agar tema mengubah seluruh tampilan halaman meja, bukan
   * hanya permukaan meja & batunya.
   */
  pageBg?: string;
  /**
   * Pita diagonal di sisi kiri & kanan halaman meja (opsional) — pelengkap
   * `pageBg` untuk tema bergaya arena.
   */
  pageBand?: string;
  /**
   * Penimpaan token warna (CSS custom property) selama halaman meja terbuka —
   * kartu, dialog, border, dan aksen ikut tema (opsional). Dipasang oleh
   * `DominoPageFrame` dan dipulihkan ke tema web saat halaman ditutup.
   */
  tokens?: Record<string, string>;
  /**
   * Teks besar tembus pandang di TENGAH beludru meja (opsional). Dipakai tema
   * bergaya arena (mis. "ORADO"). Bila kosong, tiap halaman memakai bawaannya
   * ("Gaple" di meja 2v2, "Single" di mode 1v3, dan tanpa watermark di meja online).
   */
  watermark?: string;
  /**
   * Mode LAYAR PENUH (immersive): meja memakai seluruh lebar layar (tanpa batas
   * `max-w`), padding dirapatkan, batu tangan sedikit diperbesar, dan batu di
   * atas beludru boleh di-zoom sampai 1,6× agar tampil lebih besar — dirancang
   * untuk tampilan full screen di browser HP. Kini semua tema bawaan mengaktifkan
   * mode ini (mis. "Kasino Hijau Emas").
   */
  immersive?: boolean;
};

const GOLD_BOLT =
  "radial-gradient(circle at 35% 30%, #f7ecc8 0%, #c9a84c 55%, #7c6122 100%)";
const SILVER_BOLT =
  "radial-gradient(circle at 35% 30%, #f6f8fc 0%, #b7c0cd 55%, #68707d 100%)";
const COPPER_BOLT =
  "radial-gradient(circle at 35% 30%, #ffdcae 0%, #c8792f 55%, #7c4315 100%)";
const SILVER_GEM =
  "radial-gradient(circle at 35% 30%, #ffffff 0%, #c3cbd8 70%, #7b8595 100%)";

export const THEMES: DominoTheme[] = [
  {
    id: "obsidian",
    name: "Obsidian",
    tagline: "Batu hitam mengilap, pip terang, meja lak hitam",
    faceFrom: "#4c4c55",
    faceVia: "#2d2d35",
    faceTo: "#17171b",
    edge: "rgba(0,0,0,0.75)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.14), rgba(255,255,255,0.03), rgba(255,255,255,0))",
    divider: "rgba(255,255,255,0.16)",
    separator: "rgba(255,255,255,0.1)",
    pipRed: { light: "#ff9f8c", base: "#ef4a3c", dark: "#9e1c12" },
    pipBlack: { light: "#f4efe2", base: "#cfc7b3", dark: "#8f8770" },
    backFrom: "#1c1c22",
    backVia: "#111116",
    backTo: "#07070a",
    backEdge: "rgba(255,255,255,0.14)",
    backGem:
      "radial-gradient(circle at 35% 30%, #ffe9a8 0%, #c79a33 70%, #6e5318 100%)",
    wood:
      "repeating-linear-gradient(93deg, #26262c 0px, #33333b 3px, #1b1b20 6px, #2c2c34 9px)",
    felt: "oklch(0.20 0.012 265)",
    feltDeep: "oklch(0.13 0.01 265)",
    trough:
      "repeating-linear-gradient(93deg, #232329 0px, #2e2e36 3px, #17171c 6px, #26262e 9px)",
    bolt: GOLD_BOLT,
    immersive: true,
  },
  {
    id: "marmer",
    name: "Marmer Biru",
    tagline: "Batu marmer biru royal mengilap, pip perak, beludru biru royal",
    faceFrom: "#5a7fc0",
    faceVia: "#3a5a9e",
    faceTo: "#1e3568",
    edge: "rgba(0,0,0,0.65)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.2), rgba(210,225,255,0.05), rgba(255,255,255,0))",
    divider: "rgba(255,255,255,0.22)",
    separator: "rgba(255,255,255,0.12)",
    pipRed: { light: "#ffb09a", base: "#f2553f", dark: "#a02a18" },
    pipBlack: { light: "#f2f7ff", base: "#c8d6ee", dark: "#8298bd" },
    backFrom: "#1d2b52",
    backVia: "#131d3a",
    backTo: "#0a1124",
    backEdge: "rgba(0,0,0,0.5)",
    backGem:
      "radial-gradient(circle at 35% 30%, #dbe7ff 0%, #7d97d6 70%, #3b4f8c 100%)",
    wood:
      "repeating-linear-gradient(93deg, #2a2a30 0px, #37373f 3px, #1e1e24 6px, #313139 9px)",
    felt: "oklch(0.32 0.09 258)",
    feltDeep: "oklch(0.22 0.07 260)",
    trough:
      "repeating-linear-gradient(93deg, #26262c 0px, #32323a 3px, #1a1a20 6px, #2d2d35 9px)",
    bolt: GOLD_BOLT,
    immersive: true,
  },
  {
    id: "ruby",
    name: "Ruby Merah",
    tagline: "Batu rubi merah mengilap, pip gading, beludru anggur",
    faceFrom: "#8c1f2d",
    faceVia: "#5c1019",
    faceTo: "#2c060c",
    edge: "rgba(0,0,0,0.7)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.16), rgba(255,200,195,0.04), rgba(255,255,255,0))",
    divider: "rgba(255,255,255,0.18)",
    separator: "rgba(255,255,255,0.1)",
    pipRed: { light: "#ffb3a0", base: "#f26a52", dark: "#a32b1c" },
    pipBlack: { light: "#f7f1e3", base: "#d9cdb4", dark: "#9a8d70" },
    backFrom: "#6d1015",
    backVia: "#4a0a10",
    backTo: "#2a0509",
    backEdge: "rgba(0,0,0,0.55)",
    backGem:
      "radial-gradient(circle at 35% 30%, #ffe2a6 0%, #cb8a2c 70%, #6f4a12 100%)",
    wood:
      "repeating-linear-gradient(93deg, #3a1e17 0px, #482619 3px, #2e1710 6px, #422218 9px)",
    felt: "oklch(0.33 0.11 25)",
    feltDeep: "oklch(0.22 0.085 25)",
    trough:
      "repeating-linear-gradient(93deg, #34191a 0px, #421f20 3px, #281214 6px, #3b1c1d 9px)",
    bolt: GOLD_BOLT,
    immersive: true,
  },
  {
    id: "zamrud",
    name: "Zamrud",
    tagline: "Batu hijau gelap mengilap, pip zamrud, meja hijau tua",
    faceFrom: "#1f5c46",
    faceVia: "#123f30",
    faceTo: "#072019",
    edge: "rgba(0,0,0,0.7)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.16), rgba(200,255,225,0.04), rgba(255,255,255,0))",
    divider: "rgba(255,255,255,0.16)",
    separator: "rgba(255,255,255,0.1)",
    pipRed: { light: "#ffb3a0", base: "#f26a52", dark: "#a32b1c" },
    pipBlack: { light: "#eafff2", base: "#bfe6cf", dark: "#7fae91" },
    backFrom: "#0a2a20",
    backVia: "#061c15",
    backTo: "#02100b",
    backEdge: "rgba(255,255,255,0.14)",
    backGem:
      "radial-gradient(circle at 35% 30%, #f2ffd9 0%, #a9cf72 70%, #5d7c2c 100%)",
    wood:
      "repeating-linear-gradient(93deg, #1d2a1f 0px, #263528 3px, #152019 6px, #212e22 9px)",
    felt: "oklch(0.27 0.08 162)",
    feltDeep: "oklch(0.18 0.06 164)",
    trough:
      "repeating-linear-gradient(93deg, #1a271d 0px, #223125 3px, #131e17 6px, #1e2b21 9px)",
    bolt: GOLD_BOLT,
    immersive: true,
  },
  {
    id: "ametis",
    name: "Ametis",
    tagline: "Batu amethyst ungu mengilap, pip lavender, beludru amethyst",
    faceFrom: "#6d3fa8",
    faceVia: "#452470",
    faceTo: "#1f0d3a",
    edge: "rgba(0,0,0,0.7)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.18), rgba(235,220,255,0.05), rgba(255,255,255,0))",
    divider: "rgba(255,255,255,0.2)",
    separator: "rgba(255,255,255,0.11)",
    pipRed: { light: "#ffa0b4", base: "#e84a74", dark: "#8f1038" },
    pipBlack: { light: "#f1eaff", base: "#cbb8ef", dark: "#8a6cc0" },
    backFrom: "#3b1d6b",
    backVia: "#28124a",
    backTo: "#150826",
    backEdge: "rgba(0,0,0,0.55)",
    backGem:
      "radial-gradient(circle at 35% 30%, #f3e2ff 0%, #b184d6 70%, #5f3a86 100%)",
    wood:
      "repeating-linear-gradient(93deg, #241a2e 0px, #2f2239 3px, #1a1220 6px, #2a1e33 9px)",
    felt: "oklch(0.30 0.11 300)",
    feltDeep: "oklch(0.20 0.08 300)",
    trough:
      "repeating-linear-gradient(93deg, #201727 0px, #2a1f33 3px, #170f1d 6px, #251a2d 9px)",
    bolt: GOLD_BOLT,
    immersive: true,
  },
  {
    id: "safir",
    name: "Safir",
    tagline: "Batu biru safir mengilap, pip perak, meja biru malam",
    faceFrom: "#2b4a8f",
    faceVia: "#1b2f63",
    faceTo: "#0c1738",
    edge: "rgba(0,0,0,0.7)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.18), rgba(200,220,255,0.04), rgba(255,255,255,0))",
    divider: "rgba(255,255,255,0.18)",
    separator: "rgba(255,255,255,0.1)",
    pipRed: { light: "#ffa694", base: "#f2553f", dark: "#a02a18" },
    pipBlack: { light: "#e8f0ff", base: "#bcd0f5", dark: "#7f97c4" },
    backFrom: "#12224a",
    backVia: "#0a1430",
    backTo: "#04091c",
    backEdge: "rgba(255,255,255,0.14)",
    backGem:
      "radial-gradient(circle at 35% 30%, #dce9ff 0%, #7d9bdd 70%, #3a5290 100%)",
    wood:
      "repeating-linear-gradient(93deg, #1b2338 0px, #242f47 3px, #141a2b 6px, #202940 9px)",
    felt: "oklch(0.25 0.09 265)",
    feltDeep: "oklch(0.16 0.07 265)",
    trough:
      "repeating-linear-gradient(93deg, #172033 0px, #1f2a41 3px, #111827 6px, #1b243a 9px)",
    bolt: SILVER_BOLT,
    immersive: true,
  },
  {
    id: "tembaga",
    name: "Tembaga",
    tagline: "Batu tembaga mengilap, pip kuningan, meja cokelat tua",
    faceFrom: "#b06a32",
    faceVia: "#7c4418",
    faceTo: "#3f2008",
    edge: "rgba(0,0,0,0.7)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.18), rgba(255,220,180,0.05), rgba(255,255,255,0))",
    divider: "rgba(255,255,255,0.22)",
    separator: "rgba(255,255,255,0.12)",
    pipRed: { light: "#ff9d7e", base: "#e05a2b", dark: "#7e2208" },
    pipBlack: { light: "#ffe9c4", base: "#d9a95e", dark: "#8a5f22" },
    backFrom: "#6e3c1c",
    backVia: "#4d2811",
    backTo: "#2b1508",
    backEdge: "rgba(0,0,0,0.55)",
    backGem:
      "radial-gradient(circle at 35% 30%, #ffe6bc 0%, #cd9038 70%, #7c5215 100%)",
    wood:
      "repeating-linear-gradient(93deg, #3f2513 0px, #4d2e19 3px, #331d0f 6px, #472914 9px)",
    felt: "oklch(0.30 0.06 55)",
    feltDeep: "oklch(0.20 0.045 52)",
    trough:
      "repeating-linear-gradient(93deg, #392211 0px, #472a17 3px, #2d1a0d 6px, #412613 9px)",
    bolt: COPPER_BOLT,
    immersive: true,
  },
  {
    id: "rose",
    name: "Rose Quartz",
    tagline: "Batu rose quartz mengilap, pip gading merah muda, beludru dusty rose",
    faceFrom: "#c25e8a",
    faceVia: "#8f3a60",
    faceTo: "#4a1830",
    edge: "rgba(0,0,0,0.65)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.17), rgba(255,225,240,0.05), rgba(255,255,255,0))",
    divider: "rgba(255,255,255,0.2)",
    separator: "rgba(255,255,255,0.11)",
    pipRed: { light: "#ff9db8", base: "#e5306a", dark: "#7c0c2e" },
    pipBlack: { light: "#fff0f6", base: "#eec3d6", dark: "#a97e94" },
    backFrom: "#7a2848",
    backVia: "#541830",
    backTo: "#2f0c1a",
    backEdge: "rgba(0,0,0,0.5)",
    backGem:
      "radial-gradient(circle at 35% 30%, #ffe3ef 0%, #d98bb0 70%, #8a3f66 100%)",
    wood:
      "repeating-linear-gradient(93deg, #38222a 0px, #452a33 3px, #2c1a20 6px, #3f262e 9px)",
    felt: "oklch(0.3 0.07 350)",
    feltDeep: "oklch(0.2 0.05 350)",
    trough:
      "repeating-linear-gradient(93deg, #331f26 0px, #40272f 3px, #28171d 6px, #3a232b 9px)",
    bolt: GOLD_BOLT,
    immersive: true,
  },
  {
    id: "grafit",
    name: "Grafit",
    tagline: "Batu grafit perak mengilap, pip perak terang, meja slate gelap",
    faceFrom: "#4b5563",
    faceVia: "#2f3641",
    faceTo: "#161a21",
    edge: "rgba(0,0,0,0.7)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.2), rgba(255,255,255,0.05), rgba(255,255,255,0))",
    divider: "rgba(255,255,255,0.22)",
    separator: "rgba(255,255,255,0.12)",
    pipRed: { light: "#ff8f7a", base: "#e04a35", dark: "#8f2418" },
    pipBlack: { light: "#f4f6fa", base: "#c9d1de", dark: "#8892a4" },
    backFrom: "#333a45",
    backVia: "#232830",
    backTo: "#12151a",
    backEdge: "rgba(255,255,255,0.14)",
    backGem: SILVER_GEM,
    wood:
      "repeating-linear-gradient(93deg, #2a2d33 0px, #34383f 3px, #1e2126 6px, #2f333a 9px)",
    felt: "oklch(0.26 0.012 250)",
    feltDeep: "oklch(0.17 0.01 250)",
    trough:
      "repeating-linear-gradient(93deg, #26292f 0px, #30343b 3px, #1b1e23 6px, #2b2f36 9px)",
    bolt: SILVER_BOLT,
    immersive: true,
  },
  {
    id: "kuningan",
    name: "Kuningan",
    tagline: "Batu kuningan emas mengilap, pip gading, beludru hijau botol",
    faceFrom: "#a8862e",
    faceVia: "#7a5e18",
    faceTo: "#3d2e08",
    edge: "rgba(0,0,0,0.7)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.18), rgba(255,236,180,0.05), rgba(255,255,255,0))",
    divider: "rgba(255,255,255,0.22)",
    separator: "rgba(255,255,255,0.12)",
    pipRed: { light: "#ff9d86", base: "#e04a2e", dark: "#7e1c0c" },
    pipBlack: { light: "#fff6d8", base: "#e8d296", dark: "#a3873f" },
    backFrom: "#8a6a1e",
    backVia: "#63480f",
    backTo: "#3a2905",
    backEdge: "rgba(0,0,0,0.55)",
    backGem:
      "radial-gradient(circle at 35% 30%, #fff6d6 0%, #d9b350 70%, #86631c 100%)",
    wood:
      "repeating-linear-gradient(93deg, #523a12 0px, #634717 3px, #422f0e 6px, #5b4114 9px)",
    felt: "oklch(0.30 0.075 150)",
    feltDeep: "oklch(0.20 0.055 152)",
    trough:
      "repeating-linear-gradient(93deg, #4a3510 0px, #5a4215 3px, #3b2a0c 6px, #523a12 9px)",
    bolt: GOLD_BOLT,
    immersive: true,
  },
  {
    id: "kasino",
    name: "Kasino Premium",
    tagline:
      "Beludru hijau tua bertepi emas, batu gading dipoles, pip hitam & merah terukir dalam",
    faceFrom: "#fdf8ec",
    faceVia: "#f4ead2",
    faceTo: "#dccca6",
    edge: "rgba(120,95,45,0.55)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.55), rgba(255,255,255,0.12) 45%, rgba(255,255,255,0))",
    divider: "rgba(120,95,45,0.35)",
    separator: "rgba(120,95,45,0.25)",
    pipRed: { light: "#ff7a68", base: "#c81f14", dark: "#6b0a04" },
    pipBlack: { light: "#4a4a4a", base: "#141414", dark: "#000000" },
    backFrom: "#12432e",
    backVia: "#0b2f20",
    backTo: "#04170f",
    backEdge: "rgba(214,175,55,0.5)",
    backGem:
      "radial-gradient(circle at 35% 30%, #ffe9a8 0%, #c79a33 70%, #6e5318 100%)",
    wood:
      "repeating-linear-gradient(93deg, #0f3a27 0px, #14503a 3px, #0a2c1e 6px, #114534 9px)",
    felt: "oklch(0.28 0.075 158)",
    feltDeep: "oklch(0.18 0.06 160)",
    trough:
      "repeating-linear-gradient(93deg, #0d3122 0px, #124334 3px, #08251a 6px, #0f3a2b 9px)",
    bolt: GOLD_BOLT,
    immersive: true,
  },
  {
    id: "akrilik",
    name: "Akrilik Obsidian",
    tagline: "Meja obsidian matte, batu akrilik bening dengan titik putih menyala",
    faceFrom: "rgba(214,226,242,0.26)",
    faceVia: "rgba(148,166,192,0.16)",
    faceTo: "rgba(74,88,110,0.24)",
    edge: "rgba(255,255,255,0.30)",
    glaze:
      "linear-gradient(120deg, rgba(255,255,255,0.40) 0%, rgba(255,255,255,0.05) 30%, rgba(255,255,255,0) 58%, rgba(255,255,255,0.18) 100%)",
    faceTexture:
      "linear-gradient(135deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 42%, rgba(255,255,255,0.08) 100%)",
    divider: "rgba(255,255,255,0.30)",
    separator: "rgba(255,255,255,0.20)",
    pipRed: { light: "#ffffff", base: "#bfe6ff", dark: "#5f88b8" },
    pipBlack: { light: "#ffffff", base: "#f4f8ff", dark: "#c3d0e6" },
    pipGlow: "rgba(180,220,255,0.85)",
    backFrom: "rgba(180,196,220,0.22)",
    backVia: "rgba(110,126,150,0.16)",
    backTo: "rgba(52,62,80,0.22)",
    backEdge: "rgba(255,255,255,0.24)",
    backGem: SILVER_GEM,
    wood:
      "repeating-linear-gradient(93deg, #14161b 0px, #1d2027 3px, #0e1014 6px, #191c22 9px)",
    felt: "oklch(0.17 0.01 260)",
    feltDeep: "oklch(0.10 0.008 260)",
    trough:
      "repeating-linear-gradient(93deg, #12141a 0px, #1a1d24 3px, #0c0e12 6px, #16191f 9px)",
    bolt: SILVER_BOLT,
    immersive: true,
  },
  {
    id: "mahoni",
    name: "Mahoni VIP",
    tagline:
      "Meja mahoni mengilap, batu resin bening berdaun emas, angka hitam tebal",
    faceFrom: "rgba(255,250,236,0.96)",
    faceVia: "rgba(246,232,203,0.93)",
    faceTo: "rgba(226,205,166,0.96)",
    edge: "rgba(90,55,20,0.6)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.5), rgba(255,255,255,0.1) 40%, rgba(255,255,255,0))",
    // daun emas tersebar di dalam resin bening
    faceTexture:
      "radial-gradient(circle at 18% 28%, rgba(255,214,130,0.75) 0 1px, rgba(255,214,130,0) 2.2px), " +
      "radial-gradient(circle at 62% 20%, rgba(255,232,170,0.7) 0 1.2px, rgba(255,232,170,0) 2.4px), " +
      "radial-gradient(circle at 82% 62%, rgba(240,190,90,0.65) 0 1px, rgba(240,190,90,0) 2px), " +
      "radial-gradient(circle at 36% 74%, rgba(255,225,150,0.6) 0 1.1px, rgba(255,225,150,0) 2.2px), " +
      "radial-gradient(circle at 52% 46%, rgba(255,240,190,0.5) 0 0.9px, rgba(255,240,190,0) 2px)",
    divider: "rgba(90,55,20,0.3)",
    separator: "rgba(90,55,20,0.22)",
    pipRed: { light: "#e8402c", base: "#a8100a", dark: "#4f0503" },
    pipBlack: { light: "#3a3a3a", base: "#0d0d0d", dark: "#000000" },
    backFrom: "#5a3016",
    backVia: "#3f1f0d",
    backTo: "#230f05",
    backEdge: "rgba(255,214,150,0.35)",
    backGem:
      "radial-gradient(circle at 35% 30%, #fff0c4 0%, #d3a04a 70%, #7c5215 100%)",
    wood:
      "repeating-linear-gradient(93deg, #3a1e10 0px, #57301a 3px, #2a1409 6px, #472616 9px)",
    felt: "oklch(0.26 0.045 48)",
    feltDeep: "oklch(0.16 0.035 45)",
    trough:
      "repeating-linear-gradient(93deg, #331a0d 0px, #442414 3px, #241108 6px, #3b1f11 9px)",
    bolt: COPPER_BOLT,
    immersive: true,
  },
  {
    id: "studio",
    name: "Studio Modern",
    tagline:
      "Meja persegi terang penuh layar, permukaan halus, rak logam modern, batu putih berkontras tegas",
    faceFrom: "#ffffff",
    faceVia: "#f7f8fa",
    faceTo: "#e6e9ee",
    edge: "rgba(120,130,145,0.5)",
    // Cahaya studio jatuh dari atas: kilau terang di sisi atas batu.
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.9), rgba(255,255,255,0.25) 45%, rgba(255,255,255,0))",
    divider: "rgba(120,130,145,0.4)",
    separator: "rgba(120,130,145,0.3)",
    pipRed: { light: "#ff8a76", base: "#e1332a", dark: "#8f120b" },
    pipBlack: { light: "#4a5058", base: "#1a1e24", dark: "#0a0c10" },
    backFrom: "#eef1f5",
    backVia: "#dbe0e7",
    backTo: "#c3c9d3",
    backEdge: "rgba(120,130,145,0.45)",
    backGem: SILVER_GEM,
    wood:
      "repeating-linear-gradient(93deg, #e9ecf1 0px, #f5f7fa 3px, #dfe3e9 6px, #eff2f5 9px)",
    felt: "oklch(0.90 0.006 250)",
    feltDeep: "oklch(0.82 0.008 250)",
    trough:
      "repeating-linear-gradient(93deg, #dde2e9 0px, #eef1f5 3px, #cfd5dd 6px, #e6eaf0 9px)",
    bolt: SILVER_BOLT,
    feltInk: "#2a3038",
    immersive: true,
  },
  {
    id: "kasino-emas",
    name: "Kasino Hijau Emas",
    tagline:
      "LAYAR PENUH — beludru hijau terang bertepi rel emas, batu lacquer hitam-kehijauan, pip emas menyala",
    // Batu lacquer gelap: kontras tegas dengan beludru hijau terang.
    faceFrom: "#262b25",
    faceVia: "#161a15",
    faceTo: "#090b08",
    edge: "rgba(230,190,90,0.5)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.26), rgba(255,236,180,0.07) 45%, rgba(255,255,255,0))",
    // Kilau foil emas diagonal di atas permukaan batu.
    faceTexture:
      "linear-gradient(118deg, rgba(255,214,120,0.20) 0%, rgba(255,214,120,0) 46%)",
    divider: "rgba(255,214,120,0.45)",
    separator: "rgba(255,214,120,0.3)",
    pipRed: { light: "#ff9d8a", base: "#d8322a", dark: "#7c120c" },
    pipBlack: { light: "#ffeec2", base: "#e6b84f", dark: "#8a6414" },
    // Pip emas MENYALA — nuansa lampu meja kasino.
    pipGlow: "rgba(255,201,92,0.75)",
    backFrom: "#0b2c1f",
    backVia: "#061c13",
    backTo: "#030f0a",
    backEdge: "rgba(230,190,90,0.5)",
    backGem:
      "radial-gradient(circle at 35% 30%, #fff3cf 0%, #e0b34e 70%, #7f5c14 100%)",
    // Rel emas mengilap (bukan kayu) — penanda paling khas tema ini.
    wood:
      "repeating-linear-gradient(93deg, #6b4f14 0px, #d9b34a 3px, #8f6c1c 6px, #c9a13c 9px)",
    felt: "oklch(0.36 0.115 152)",
    feltDeep: "oklch(0.25 0.085 155)",
    trough:
      "repeating-linear-gradient(93deg, #0a2a1c 0px, #123a27 3px, #061c12 6px, #0d3020 9px)",
    bolt: GOLD_BOLT,
    immersive: true,
  },
  {
    id: "orado",
    name: "Orado Gaple",
    tagline:
      "Arena gaple khas Orado: rel kayu coklat tua, beludru hijau terang berwatermark ORADO, batu krem klasik berpip biru malam & merah, punggung batu biru bermata emas",
    // Batu krem klasik ala batu sungguhan: muka gading, garis pemisah biru malam.
    faceFrom: "#fdfcf8",
    faceVia: "#f4f0e6",
    faceTo: "#e9e5da",
    edge: "#c7c1b3",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.55), rgba(255,255,255,0.12) 45%, rgba(255,255,255,0))",
    divider: "rgba(18,35,63,0.7)",
    separator: "rgba(18,35,63,0.45)",
    // Pip merah bata & biru malam — warna khas batu gaple klasik.
    pipRed: { light: "#e8776a", base: "#c0392b", dark: "#6f1a12" },
    pipBlack: { light: "#4a5b7c", base: "#12233f", dark: "#050b16" },
    // Punggung batu biru Orado dengan mata emas.
    backFrom: "#1e6fc0",
    backVia: "#124a86",
    backTo: "#0a2f5c",
    backEdge: "rgba(10,47,92,0.9)",
    backGem:
      "radial-gradient(circle at 35% 30%, #fff3cf 0%, #f2c14e 70%, #8a6414 100%)",
    // Rel kayu coklat tua (rujukan: .gaple-rail pada meja.html).
    wood: "linear-gradient(145deg, #7a4a22, #4a2c12 55%, #2a1708)",
    felt: "#1f8a61",
    feltDeep: "#073a29",
    trough:
      "repeating-linear-gradient(93deg, #3a2413 0px, #56351c 3px, #2a1809 6px, #472a15 9px)",
    bolt: GOLD_BOLT,
    watermark: "ORADO",
    // Seluruh halaman meja: beludru halaman + pita merah diagonal (rujukan: meja.html).
    pageBg: ORADO_PAGE_BG,
    pageBand: ORADO_PAGE_BAND,
    tokens: ORADO_TOKENS,
    immersive: true,
  },
];

export const DEFAULT_THEME_ID = "obsidian";

/** Ambil theme berdasarkan id; jatuh ke theme default bila tidak dikenal. */
export function getTheme(id?: string | null): DominoTheme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

const WOOD_SHADOW =
  "0 0 0 1px rgba(214,175,55,0.45), 0 2px 2px rgba(255,255,255,0.12) inset, 0 -3px 8px rgba(0,0,0,0.5) inset, 0 34px 80px -24px rgba(0,0,0,0.8), 0 12px 26px -12px rgba(0,0,0,0.65)";
const TROUGH_SHADOW =
  "0 0 0 1px rgba(214,175,55,0.35), 0 10px 26px -10px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.09), inset 0 -6px 14px rgba(0,0,0,0.45)";
const FELT_SHADOW =
  "inset 0 3px 34px rgba(0,0,0,0.55), inset 0 0 90px rgba(0,0,0,0.35), inset 0 0 0 2px rgba(214,175,55,0.28)";

/** Gaya bingkai kayu meja. */
export function woodStyle(t: DominoTheme): CSSProperties {
  return {
    background: `${t.wood}, linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(0,0,0,0.25) 100%)`,
    backgroundBlendMode: "overlay, normal",
    boxShadow: WOOD_SHADOW,
  };
}

/** Gaya permukaan beludru meja. */
export function feltStyle(t: DominoTheme): CSSProperties {
  return {
    background:
      `radial-gradient(120% 140% at 50% 30%, ${t.felt} 0%, ${t.feltDeep} 78%), ` +
      "repeating-linear-gradient(45deg, rgba(255,255,255,0.014) 0px, rgba(255,255,255,0.014) 2px, transparent 2px, transparent 4px), " +
      "repeating-linear-gradient(-45deg, rgba(0,0,0,0.02) 0px, rgba(0,0,0,0.02) 2px, transparent 2px, transparent 4px)",
    boxShadow: FELT_SHADOW,
  };
}

/** Gaya nampan tempat batu pemain di bawah meja. */
export function troughStyle(t: DominoTheme): CSSProperties {
  return {
    background: `${t.trough}, linear-gradient(180deg, rgba(255,255,255,0.09) 0%, rgba(0,0,0,0.28) 100%)`,
    backgroundBlendMode: "overlay, normal",
    boxShadow: TROUGH_SHADOW,
  };
}
