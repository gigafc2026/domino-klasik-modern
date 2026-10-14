/**
 * Token tema "Orado" untuk TEMA MEJA & HALAMAN MEJA (`themes.ts`), diambil dari
 * rujukan desain `landing_page.htm` / `meja.html` (variabel CSS `--orado-*`,
 * `.felt`, `.gaple-rail`, `.gaple-felt`).
 *
 * Palet warna untuk varian landing page bergaya Orado ada di
 * `landing-palettes.ts` (termasuk "Orado Arena" yang warnanya sama dengan
 * konstanta di sini).
 */

/** Beludru halaman/meja (rujukan: `.felt`) — hijau tua ke biru malam. */
export const ORADO_PAGE_BG =
  "radial-gradient(circle at 50% 40%, #1c6b57 0%, #124a86 45%, #0a2f5c 100%)";

/** Pita merah diagonal di sisi kiri & kanan halaman. */
export const ORADO_PAGE_BAND = "linear-gradient(to bottom, #e14b3b, #8e1f16)";

/**
 * Penimpaan token warna (CSS custom property) tema Orado untuk halaman yang
 * memakainya (lobby & halaman meja) — kartu, dialog, border, dan aksen ikut
 * berubah. Dipasang selama halaman dibuka lalu dipulihkan ke tema web.
 */
export const ORADO_TOKENS: Record<string, string> = {
  "--background": "#0a2f5c",
  "--foreground": "#f4f7fb",
  "--card": "#0a2340",
  "--card-foreground": "#f4f7fb",
  "--popover": "#0b2745",
  "--popover-foreground": "#f4f7fb",
  "--secondary": "#12335c",
  "--secondary-foreground": "#f4f7fb",
  "--muted": "#12335c",
  "--muted-foreground": "rgba(244,247,251,0.68)",
  "--accent": "#12335c",
  "--accent-foreground": "#f4f7fb",
  "--border": "rgba(242,193,78,0.22)",
  "--input": "rgba(255,255,255,0.18)",
  "--ring": "rgba(242,193,78,0.55)",
  "--primary": "#f2c14e",
  "--primary-foreground": "#0a2f5c",
  "--destructive": "#e14b3b",
  "--sidebar": "#0a2340",
  "--gold": "#f2c14e",
  "--felt": "#1f8a61",
  "--felt-deep": "#073a29",
};
