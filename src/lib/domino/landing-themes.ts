/**
 * Tema LANDING PAGE (halaman depan "/") — daftar OPSI tampilan yang bisa dipilih
 * admin di menu Admin → Landing Page.
 *
 * - `klasik` — tampilan landing page sebelumnya (bawaan/default).
 * - `orado`  — tema baru bergaya aplikasi "Orado" (rujukan: landing_page.htm):
 *   beludru hijau + pita merah, panel biru malam, kartu putih, aksen emas.
 *
 * Tema di sini hanya menentukan TAMPILAN landing page. Warna meja & batu domino
 * tetap diatur di `themes.ts` (menu Admin → Tampilan), dan warna situs lain di
 * `site-themes.ts` (menu Admin → Tema Web).
 */
export type LandingTheme = {
  id: string;
  name: string;
  tagline: string;
};

export const LANDING_THEMES: LandingTheme[] = [
  {
    id: "klasik",
    name: "Klasik (bawaan)",
    tagline:
      "Tampilan landing page sebelumnya — hero beludru hijau, kartu fitur, dan pratinjau meja mini.",
  },
  {
    id: "orado",
    name: "Orado Arena",
    tagline:
      "Tema baru bergaya Orado: layar terbelah beludru hijau + pita merah, panel biru malam, kartu putih, dan aksen emas.",
  },
];

/** Tema landing page bawaan (tampilan sebelumnya). */
export const DEFAULT_LANDING_THEME_ID = "klasik";

/**
 * Tujuan sebuah CTA landing page: langsung ke halaman produk bila pengunjung
 * sudah masuk, atau ke halaman login dengan `returnTo` agar setelah masuk ia
 * dikembalikan ke tujuan semula (bukan ke halaman depan).
 */
export function landingTarget(path: string, isAuthenticated: boolean): string {
  return isAuthenticated ? path : `/auth?returnTo=${encodeURIComponent(path)}`;
}

/** Ambil tema landing page berdasarkan id; jatuh ke tema bawaan bila tidak dikenal. */
export function getLandingTheme(id?: string | null): LandingTheme {
  return LANDING_THEMES.find((t) => t.id === id) ?? LANDING_THEMES[0]!;
}
