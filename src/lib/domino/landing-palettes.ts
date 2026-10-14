import { ORADO_PAGE_BAND, ORADO_PAGE_BG } from "./orado";

/**
 * Palet warna tema LANDING PAGE bergaya dashboard (varian "Orado Arena").
 * Semua varian memakai susunan yang sama — latar terbelah beludru + pita
 * diagonal, panel kaca, kartu mode, dan kartu putih — hanya paletnya berbeda,
 * sehingga admin bisa memilih warna yang paling cocok.
 *
 * Nama field mengikuti rujukan desain asli:
 * - `blue*` = warna PRIMER (kartu LATIHAN, badge, aksen kedua)
 * - `red*`  = warna SEKUNDER (kartu MAIN ONLINE, CTA turnamen)
 * - `gold*` = aksen utama (judul, badge, tombol utama)
 * - `panel` = warna panel kaca (berita, papan juara, turnamen)
 * - `felt*` = gradien beludru latar kiri & warna dasarnya (untuk token)
 * - `band`  = gradien pita diagonal sisi kanan halaman
 */
export type LandingPalette = {
  blue: string;
  blueLight: string;
  blueDark: string;
  red: string;
  redLight: string;
  redDark: string;
  gold: string;
  goldDark: string;
  panel: string;
  felt: string;
  feltColor: string;
  feltDeep: string;
  band: string;
};

/** Orado Arena — rujukan asli: biru malam, merah bata, emas, beludru hijau. */
export const ORADO_PALETTE: LandingPalette = {
  blue: "#124a86",
  blueLight: "#1e6fc0",
  blueDark: "#0a2f5c",
  red: "#c0392b",
  redLight: "#e14b3b",
  redDark: "#8e1f16",
  gold: "#f2c14e",
  goldDark: "#d4a032",
  panel: "#0a2340",
  felt: ORADO_PAGE_BG,
  feltColor: "#1f8a61",
  feltDeep: "#073a29",
  band: ORADO_PAGE_BAND,
};

/** Nusantara Merah — kirmizi & emas tembaga, panel marun gelap. */
export const NUSANTARA_PALETTE: LandingPalette = {
  blue: "#b3261e",
  blueLight: "#d9463a",
  blueDark: "#5a0f0d",
  red: "#8a5a12",
  redLight: "#c08a2e",
  redDark: "#4a2c07",
  gold: "#ffd166",
  goldDark: "#d9a441",
  panel: "#2b0b0c",
  felt: "radial-gradient(circle at 50% 40%, #2f7a52 0%, #1a5136 45%, #0c2a1c 100%)",
  feltColor: "#2f7a52",
  feltDeep: "#0c2a1c",
  band: "linear-gradient(to bottom, #d9463a, #5a0f0d)",
};

/** Samudra Biru — biru laut dalam, koral hangat, keemasan pucat. */
export const SAMUDRA_PALETTE: LandingPalette = {
  blue: "#0b6e8f",
  blueLight: "#17a2c4",
  blueDark: "#053b4c",
  red: "#c0451f",
  redLight: "#e2653c",
  redDark: "#6b2008",
  gold: "#ffd98a",
  goldDark: "#d8b25f",
  panel: "#062935",
  felt: "radial-gradient(circle at 50% 40%, #17877f 0%, #0e5a63 45%, #06323b 100%)",
  feltColor: "#17877f",
  feltDeep: "#06323b",
  band: "linear-gradient(to bottom, #17a2c4, #053b4c)",
};

/** Senja Jingga — jingga senja, merah bata, aksen emas hangat. */
export const SENJA_PALETTE: LandingPalette = {
  blue: "#c2571a",
  blueLight: "#f0891f",
  blueDark: "#6b2a06",
  red: "#a32127",
  redLight: "#d9463a",
  redDark: "#5a0f0d",
  gold: "#ffd6a3",
  goldDark: "#d9a05c",
  panel: "#35120a",
  felt: "radial-gradient(circle at 50% 40%, #3a7d55 0%, #245236 45%, #102c1c 100%)",
  feltColor: "#3a7d55",
  feltDeep: "#102c1c",
  band: "linear-gradient(to bottom, #f0891f, #6b2a06)",
};

/** Seluruh palet varian dashboard (dipakai tema landing & pratinjau admin). */
export const LANDING_PALETTES: Record<string, LandingPalette> = {
  orado: ORADO_PALETTE,
  nusantara: NUSANTARA_PALETTE,
  samudra: SAMUDRA_PALETTE,
  senja: SENJA_PALETTE,
};
