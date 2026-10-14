/**
 * Tema LANDING PAGE (halaman depan "/") — daftar OPSI tampilan yang bisa dipilih
 * admin di menu Admin → Landing Page.
 *
 * Tema ini juga berlaku untuk HALAMAN PRODUK (lobby `/lobby`): aksen, latar, dan
 * panelnya mengikuti tema landing yang sama. Catatan: halaman lobby sudah tidak
 * dipakai dalam alur (semua tautannya diarahkan ke beranda), tetapi bila dibuka
 * langsung ia tetap bertema sama.
 *
 * Dua keluarga tampilan:
 * - `layout: "klasik"` (bawaan) — tampilan landing page sebelumnya: hero beludru
 *   hijau, kartu fitur, pratinjau meja mini; warna halaman mengikuti tema web.
 * - `layout: "dashboard"` — keluarga "Orado Arena": layar terbelah beludru +
 *   pita diagonal, panel kaca, kartu mode, mini meja mengikuti tema meja aktif.
 *   Tersedia beberapa pilihan palet warna dengan susunan yang sama.
 *
 * Warna meja & batu domino tetap diatur di `themes.ts` (menu Admin → Tampilan),
 * dan warna situs lain di `site-themes.ts` (menu Admin → Tema Web).
 */
import {
  NUSANTARA_PALETTE,
  ORADO_PALETTE,
  SAMUDRA_PALETTE,
  SENJA_PALETTE,
  type LandingPalette,
} from "./landing-palettes";

export type LandingTheme = {
  id: string;
  name: string;
  tagline: string;
  /** Keluarga tampilan: "klasik" (bawaan) atau "dashboard" (gaya Orado Arena). */
  layout?: "klasik" | "dashboard";
  /** Palet warna — wajib diisi untuk `layout: "dashboard"`. */
  palette?: LandingPalette;
  /** Kata merek tampilan dashboard (judul header, hero, watermark, footer). */
  wordmark?: string;
  /** Aksen utama halaman produk/lobby (tombol & badge) — bawaan: aksen tema web. */
  accent?: string;
  /** Gradien panel hero lobby (menggantikan gradien tema web). */
  heroBg?: string;
  /** Cahaya (glow) di bagian atas halaman lobby. */
  glow?: string;
  /** Latar halaman lobby (beludru/pita) — opsional. */
  pageBg?: string;
  /** Pita diagonal kiri-kanan halaman lobby. */
  band?: string;
  /**
   * Penimpaan token warna (CSS custom property) untuk halaman produk — mis.
   * `--background`, `--card`, `--gold`. Diterapkan selama halaman lobby dibuka
   * lalu dipulihkan ke tema web saat halaman ditutup, sehingga halaman lain
   * tidak ikut berubah.
   */
  tokens?: Record<string, string>;
};

/** Token warna halaman produk dari sebuah palet: kartu, border, aksen, beludru. */
function dashboardTokens(p: LandingPalette): Record<string, string> {
  return {
    "--background": p.blueDark,
    "--foreground": "#f4f7fb",
    "--card": p.panel,
    "--card-foreground": "#f4f7fb",
    "--popover": p.panel,
    "--popover-foreground": "#f4f7fb",
    "--secondary": p.blue,
    "--secondary-foreground": "#f4f7fb",
    "--muted": p.blue,
    "--muted-foreground": "rgba(244,247,251,0.68)",
    "--accent": p.blue,
    "--accent-foreground": "#f4f7fb",
    "--border": `${p.gold}38`,
    "--input": "rgba(255,255,255,0.18)",
    "--ring": `${p.gold}8c`,
    "--primary": p.gold,
    "--primary-foreground": p.blueDark,
    "--destructive": p.red,
    "--sidebar": p.panel,
    "--gold": p.gold,
    "--felt": p.feltColor,
    "--felt-deep": p.feltDeep,
  };
}

/** Susun satu tema landing bergaya "dashboard" dari sebuah palet warna. */
function dashboardTheme(
  id: string,
  name: string,
  tagline: string,
  wordmark: string,
  p: LandingPalette,
): LandingTheme {
  return {
    id,
    name,
    tagline,
    layout: "dashboard",
    palette: p,
    wordmark,
    accent: p.gold,
    heroBg: `linear-gradient(120deg, ${p.blueDark} 0%, ${p.blue} 52%, ${p.redDark} 100%)`,
    glow: `${p.gold}30`,
    pageBg: p.felt,
    band: p.band,
    tokens: dashboardTokens(p),
  };
}

export const LANDING_THEMES: LandingTheme[] = [
  {
    id: "klasik",
    name: "Klasik (bawaan)",
    tagline:
      "Tampilan landing page sebelumnya — hero beludru hijau, kartu fitur, dan pratinjau meja mini. Warna halaman mengikuti tema web yang dipilih di menu Tema Web.",
  },
  dashboardTheme(
    "orado",
    "Orado Arena",
    "Biru malam, merah bata, dan emas di atas beludru hijau — gaya asli rujukan. Pasangkan dengan tema web/meja \"Orado\" untuk tampilan penuh.",
    "ORADO",
    ORADO_PALETTE,
  ),
  dashboardTheme(
    "nusantara",
    "Nusantara Merah",
    "Kirmizi & emas tembaga dengan panel marun gelap — hangat dan meriah.",
    "NUSANTARA",
    NUSANTARA_PALETTE,
  ),
  dashboardTheme(
    "samudra",
    "Samudra Biru",
    "Biru laut dalam dengan aksen koral dan keemasan pucat — sejuk dan tegas.",
    "SAMUDRA",
    SAMUDRA_PALETTE,
  ),
  dashboardTheme(
    "senja",
    "Senja Jingga",
    "Jingga senja dengan merah bata dan emas hangat — dramatis seperti senja.",
    "SENJA",
    SENJA_PALETTE,
  ),
];

/** Tema landing page bawaan (tampilan sebelumnya). */
export const DEFAULT_LANDING_THEME_ID = "klasik";

/** Ambil tema landing page berdasarkan id; jatuh ke tema bawaan bila tidak dikenal. */
export function getLandingTheme(id?: string | null): LandingTheme {
  return LANDING_THEMES.find((t) => t.id === id) ?? LANDING_THEMES[0]!;
}

/**
 * Tujuan sebuah CTA landing page: langsung ke halaman produk bila pengunjung
 * sudah masuk, atau ke halaman login dengan `returnTo` agar setelah masuk ia
 * dikembalikan ke tujuan semula (bukan ke halaman depan).
 */
export function landingTarget(path: string, isAuthenticated: boolean): string {
  return isAuthenticated ? path : `/auth?returnTo=${encodeURIComponent(path)}`;
}
