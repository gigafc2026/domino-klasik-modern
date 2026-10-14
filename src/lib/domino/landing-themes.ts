/**
 * Tema LANDING PAGE (halaman depan "/") — daftar OPSI tampilan yang bisa dipilih
 * admin di menu Admin → Landing Page.
 *
 * Tema ini juga berlaku untuk HALAMAN PRODUK (lobby `/lobby`): aksen, latar, dan
 * panelnya mengikuti tema landing yang sama. Catatan: halaman lobby sudah tidak
 * dipakai dalam alur (semua tautannya diarahkan ke beranda), tetapi bila dibuka
 * langsung ia tetap bertema sama.
 *
 * - `klasik` — tampilan landing page sebelumnya (bawaan): landing & lobby
 *   memakai gaya aslinya (lobby mengikuti tema web dari menu "Tema Web").
 * - `orado`  — tema baru bergaya aplikasi "Orado" (rujukan: landing_page.htm):
 *   beludru hijau + pita merah, panel biru malam, kartu putih, aksen emas.
 *
 * Warna meja & batu domino tetap diatur di `themes.ts` (menu Admin → Tampilan).
 */
import {
  ORADO,
  ORADO_HERO_BG,
  ORADO_PAGE_BAND,
  ORADO_PAGE_BG,
  ORADO_TOKENS,
} from "./orado";

export type LandingTheme = {
  id: string;
  name: string;
  tagline: string;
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

export const LANDING_THEMES: LandingTheme[] = [
  {
    id: "klasik",
    name: "Klasik (bawaan)",
    tagline:
      "Tampilan landing page sebelumnya — hero beludru hijau, kartu fitur, dan pratinjau meja mini. Warna halaman mengikuti tema web yang dipilih di menu Tema Web.",
  },
  {
    id: "orado",
    name: "Orado Arena",
    tagline:
      "Tema baru bergaya Orado: layar terbelah beludru hijau + pita merah, panel biru malam, kartu putih, dan aksen emas. Berlaku juga untuk halaman produk (lobby) bila dibuka langsung.",
    // Palet Orado (rujukan: variabel --orado-* + .felt pada landing_page.htm/meja.html).
    accent: ORADO.gold,
    heroBg: ORADO_HERO_BG,
    glow: "rgba(242,193,78,0.18)",
    pageBg: ORADO_PAGE_BG,
    band: ORADO_PAGE_BAND,
    tokens: ORADO_TOKENS,
  },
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
