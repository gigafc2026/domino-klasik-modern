/**
 * Palet & token tema "Orado" — satu sumber untuk tema LANDING PAGE (`landing-themes.ts`)
 * dan tema MEJA (`themes.ts`), diambil dari rujukan desain `landing_page.htm` /
 * `meja.html` (variabel CSS `--orado-*`, `.felt`, `.gaple-rail`, `.gaple-felt`).
 */
export const ORADO = {
  blue: "#124a86",
  blueLight: "#1e6fc0",
  blueDark: "#0a2f5c",
  red: "#c0392b",
  redLight: "#e14b3b",
  redDark: "#8e1f16",
  gold: "#f2c14e",
  goldDark: "#d4a032",
  panel: "#0a2340",
};

/** Beludru halaman/meja (rujukan: `.felt`) — hijau tua ke biru malam. */
export const ORADO_PAGE_BG =
  "radial-gradient(circle at 50% 40%, #1c6b57 0%, #124a86 45%, #0a2f5c 100%)";

/** Beludru meja yang lebih terang (rujukan: `.gaple-felt`). */
export const ORADO_FELT_BG =
  "radial-gradient(circle at 50% 40%, #1f8a61 0%, #147150 42%, #0b5139 74%, #073a29 100%)";

/** Pita merah diagonal di sisi kiri & kanan halaman. */
export const ORADO_PAGE_BAND = "linear-gradient(to bottom, #e14b3b, #8e1f16)";

/** Gradien panel hero lobby. */
export const ORADO_HERO_BG = "linear-gradient(120deg, #0a2f5c 0%, #124a86 52%, #8e1f16 100%)";

/**
 * Penimpaan token warna (CSS custom property) tema Orado untuk halaman yang
 * memakainya (lobby & halaman meja) — kartu, dialog, border, dan aksen ikut
 * berubah. Dipasang selama halaman dibuka lalu dipulihkan ke tema web.
 */
export const ORADO_TOKENS: Record<string, string> = {
  "--background": ORADO.blueDark,
  "--foreground": "#f4f7fb",
  "--card": ORADO.panel,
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
  "--primary": ORADO.gold,
  "--primary-foreground": ORADO.blueDark,
  "--destructive": ORADO.redLight,
  "--sidebar": ORADO.panel,
  "--gold": ORADO.gold,
  "--felt": "#1f8a61",
  "--felt-deep": "#073a29",
};
