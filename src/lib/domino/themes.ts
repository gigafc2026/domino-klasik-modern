import type { CSSProperties } from "react";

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
  divider: string; // garis pembatas tengah batu
  separator: string; // garis pemisah antar-belahan
  pipRed: PipPalette;
  pipBlack: PipPalette;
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
};

const GOLD_BOLT =
  "radial-gradient(circle at 35% 30%, #f7ecc8 0%, #c9a84c 55%, #7c6122 100%)";

export const THEMES: DominoTheme[] = [
  {
    id: "klasik",
    name: "Klasik Hijau",
    tagline: "Gading hangat, pip merah–hitam, beludru hijau tua",
    faceFrom: "#fffdf7",
    faceVia: "#f9f3e5",
    faceTo: "#efe7d4",
    edge: "rgba(87,83,78,0.55)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.16), rgba(255,255,255,0.04), rgba(255,255,255,0))",
    divider: "rgba(0,0,0,0.25)",
    separator: "rgba(0,0,0,0.2)",
    pipRed: { light: "#f47b68", base: "#d43c31", dark: "#8e1c15" },
    pipBlack: { light: "#6b7280", base: "#262a33", dark: "#0d0e12" },
    backFrom: "#2e4038",
    backVia: "#1b2822",
    backTo: "#0c130f",
    backEdge: "rgba(0,0,0,0.6)",
    backGem:
      "radial-gradient(circle at 35% 30%, #ecd98f 0%, #a8842f 70%, #6e5318 100%)",
    wood:
      "repeating-linear-gradient(93deg, #4a331d 0px, #5a3f24 3px, #3e2a16 6px, #553b21 9px)",
    felt: "oklch(0.34 0.06 165)",
    feltDeep: "oklch(0.27 0.05 167)",
    trough:
      "repeating-linear-gradient(93deg, #43301c 0px, #523924 3px, #382613 6px, #4a3420 9px)",
    bolt: GOLD_BOLT,
  },
  {
    id: "gading-emas",
    name: "Gading Emas",
    tagline: "Batu krem keemasan, pip merah delima, mahoni & zamrud",
    faceFrom: "#fff9ea",
    faceVia: "#fbecd0",
    faceTo: "#f2ddab",
    edge: "rgba(120,88,36,0.55)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.22), rgba(255,236,180,0.06), rgba(255,255,255,0))",
    divider: "rgba(80,50,10,0.28)",
    separator: "rgba(80,50,10,0.2)",
    pipRed: { light: "#f07b6a", base: "#b81f16", dark: "#6d0f0a" },
    pipBlack: { light: "#6b6052", base: "#33291d", dark: "#140e07" },
    backFrom: "#7a4a2a",
    backVia: "#5a3419",
    backTo: "#331c0c",
    backEdge: "rgba(0,0,0,0.55)",
    backGem:
      "radial-gradient(circle at 35% 30%, #fff3cd 0%, #d0a94a 70%, #80601e 100%)",
    wood:
      "repeating-linear-gradient(93deg, #5e2f1c 0px, #713a23 3px, #4d2513 6px, #6a3520 9px)",
    felt: "oklch(0.30 0.075 158)",
    feltDeep: "oklch(0.21 0.05 160)",
    trough:
      "repeating-linear-gradient(93deg, #562c1a 0px, #663521 3px, #44220f 6px, #5c2e1c 9px)",
    bolt: GOLD_BOLT,
  },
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
  },
  {
    id: "jade",
    name: "Jed",
    tagline: "Batu jade hijau, pip tua, meja hijau teal",
    faceFrom: "#eafaf0",
    faceVia: "#c9f0d8",
    faceTo: "#a2dcbb",
    edge: "rgba(6,78,59,0.5)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.24), rgba(230,255,240,0.06), rgba(255,255,255,0))",
    divider: "rgba(4,60,45,0.26)",
    separator: "rgba(4,60,45,0.18)",
    pipRed: { light: "#f4726a", base: "#d13a34", dark: "#7f1712" },
    pipBlack: { light: "#1f6b63", base: "#0b3532", dark: "#04201e" },
    backFrom: "#0d3b34",
    backVia: "#072620",
    backTo: "#031310",
    backEdge: "rgba(0,0,0,0.55)",
    backGem:
      "radial-gradient(circle at 35% 30%, #eaf7d0 0%, #a9c46a 70%, #6c832f 100%)",
    wood:
      "repeating-linear-gradient(93deg, #2b2117 0px, #372a1d 3px, #221a12 6px, #33261a 9px)",
    felt: "oklch(0.30 0.06 182)",
    feltDeep: "oklch(0.21 0.045 187)",
    trough:
      "repeating-linear-gradient(93deg, #271e15 0px, #322619 3px, #1e1710 6px, #2e2318 9px)",
    bolt: GOLD_BOLT,
  },
  {
    id: "marmer",
    name: "Marmer Biru",
    tagline: "Batu marmer putih, pip slate, beludru biru royal",
    faceFrom: "#ffffff",
    faceVia: "#f3f6fb",
    faceTo: "#e2e9f3",
    edge: "rgba(100,116,139,0.5)",
    glaze:
      "linear-gradient(to bottom, rgba(255,255,255,0.35), rgba(255,255,255,0.05), rgba(255,255,255,0))",
    divider: "rgba(30,41,59,0.24)",
    separator: "rgba(30,41,59,0.16)",
    pipRed: { light: "#f26d5b", base: "#c62f22", dark: "#7c140c" },
    pipBlack: { light: "#64748b", base: "#1e293b", dark: "#0b1220" },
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
  },
];

export const DEFAULT_THEME_ID = "klasik";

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
