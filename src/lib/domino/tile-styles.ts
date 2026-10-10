import { THEMES, getTheme, type DominoTheme } from "./themes";

/**
 * Kulit (skin) BATU domino — hanya bagian batu (muka, pip, punggung), tanpa meja.
 * Semua field di sini adalah subset dari `DominoTheme`, sehingga gaya batu dari
 * tema meja yang SUDAH ADA bisa dipakai ulang sebagai pilihan tema batu.
 */
export type TileSkin = Pick<
  DominoTheme,
  | "faceFrom"
  | "faceVia"
  | "faceTo"
  | "edge"
  | "glaze"
  | "faceTexture"
  | "divider"
  | "separator"
  | "pipRed"
  | "pipBlack"
  | "pipGlow"
  | "backFrom"
  | "backVia"
  | "backTo"
  | "backEdge"
  | "backGem"
>;

export type TileStyleDef = {
  id: string;
  name: string;
  tagline: string;
  /** Ambil gaya batu dari tema meja & batu yang sudah ada (id tema di `THEMES`). */
  baseThemeId?: string;
  /** Gaya batu mandiri (tidak terikat tema meja). */
  skin?: TileSkin;
};

/** Pilihan "otomatis": gaya batu mengikuti tema meja & batu yang sedang aktif. */
export const AUTO_TILE_STYLE_ID = "auto";

/**
 * Tema batu baru: kaca bening (clear) — badan batu tembus pandang sehingga
 * beludru meja terlihat menembusnya, tepi batu putih mengkilap, pip gelap tegas.
 */
const CLEAR_SKIN: TileSkin = {
  faceFrom: "rgba(255,255,255,0.46)",
  faceVia: "rgba(226,240,255,0.30)",
  faceTo: "rgba(178,205,236,0.22)",
  edge: "rgba(255,255,255,0.7)",
  glaze:
    "linear-gradient(135deg, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0.12) 42%, rgba(255,255,255,0.34) 100%)",
  faceTexture:
    "linear-gradient(118deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 38%)",
  divider: "rgba(255,255,255,0.85)",
  separator: "rgba(255,255,255,0.6)",
  pipRed: { light: "#ff9c8b", base: "#d3291d", dark: "#65100a" },
  pipBlack: { light: "#8a95a2", base: "#2c343d", dark: "#0c1116" },
  backFrom: "rgba(214,231,251,0.5)",
  backVia: "rgba(166,192,222,0.38)",
  backTo: "rgba(112,141,176,0.3)",
  backEdge: "rgba(255,255,255,0.7)",
  backGem:
    "radial-gradient(circle at 35% 30%, rgba(255,255,255,0.95) 0%, rgba(198,224,255,0.7) 70%, rgba(136,172,214,0.55) 100%)",
};

/** Ambil hanya bagian batu dari sebuah tema meja. */
export function pickTileSkin(t: DominoTheme): TileSkin {
  return {
    faceFrom: t.faceFrom,
    faceVia: t.faceVia,
    faceTo: t.faceTo,
    edge: t.edge,
    glaze: t.glaze,
    faceTexture: t.faceTexture,
    divider: t.divider,
    separator: t.separator,
    pipRed: t.pipRed,
    pipBlack: t.pipBlack,
    pipGlow: t.pipGlow,
    backFrom: t.backFrom,
    backVia: t.backVia,
    backTo: t.backTo,
    backEdge: t.backEdge,
    backGem: t.backGem,
  };
}

/**
 * Pilihan tema BATU domino: "otomatis" (ikut tema meja) + seluruh gaya batu dari
 * tema meja yang sudah ada + tema batu baru "Clear Kaca".
 */
export const TILE_STYLES: TileStyleDef[] = [
  {
    id: AUTO_TILE_STYLE_ID,
    name: "Otomatis",
    tagline: "Batu mengikuti tema meja & batu yang sedang dipakai (bawaan)",
  },
  ...THEMES.map(
    (t): TileStyleDef => ({
      id: t.id,
      name: t.name,
      tagline: t.tagline,
      baseThemeId: t.id,
    }),
  ),
  {
    id: "clear",
    name: "Clear Kaca",
    tagline: "Batu kaca bening tembus pandang, tepi putih, pip gelap tegas",
    skin: CLEAR_SKIN,
  },
];

export const DEFAULT_TILE_STYLE_ID = AUTO_TILE_STYLE_ID;

/** Tema batu terpilih; id tak dikenal jatuh ke "Otomatis". */
export function getTileStyle(id?: string | null): TileStyleDef {
  return TILE_STYLES.find((s) => s.id === id) ?? TILE_STYLES[0]!;
}

/**
 * Kulit batu efektif untuk sebuah pilihan tema batu.
 * `null` berarti "ikuti tema meja" (tidak menimpa apa pun).
 */
export function tileSkinOf(id?: string | null): TileSkin | null {
  const style = getTileStyle(id);
  if (style.id === AUTO_TILE_STYLE_ID) return null;
  if (style.skin) return style.skin;
  if (style.baseThemeId) return pickTileSkin(getTheme(style.baseThemeId));
  return null;
}

/** Satu pilihan ukuran batu domino (faktor skala terhadap ukuran bawaan). */
export type TileSizeOption = {
  id: string;
  name: string;
  tagline: string;
  /** Faktor skala: 1 = ukuran bawaan. */
  scale: number;
};

export const DEFAULT_TILE_SIZE_ID = "sedang";

export const TILE_SIZES: TileSizeOption[] = [
  { id: "kecil", name: "Kecil", tagline: "85% — meja terasa lapang", scale: 0.85 },
  { id: DEFAULT_TILE_SIZE_ID, name: "Sedang", tagline: "100% — ukuran bawaan", scale: 1 },
  {
    id: "besar",
    name: "Besar",
    tagline: "115% — batu tangan & batu meja lebih besar",
    scale: 1.15,
  },
  {
    id: "jumbo",
    name: "Jumbo",
    tagline: "130% — paling jelas, ramah mata senior",
    scale: 1.3,
  },
];

/** Ukuran batu terpilih; id tak dikenal jatuh ke "Sedang" (skala 1). */
export function getTileSize(id?: string | null): TileSizeOption {
  return TILE_SIZES.find((s) => s.id === id) ?? TILE_SIZES[1]!;
}
