import type { CSSProperties } from "react";

/**
 * Tema WEB (situs) secara keseluruhan — terpisah dari theme meja/batu domino
 * (`themes.ts`). Admin memilih satu tema dan seluruh halaman web (landing, auth,
 * lobby, berita, peringkat, aturan, latar aplikasi, aksen emas) ikut berubah.
 *
 * Meja dan batu domino TIDAK terpengaruh — keduanya memakai `themes.ts`.
 */
export type SiteTheme = {
  id: string;
  name: string;
  tagline: string;
  /** Gradien hero / permukaan "felt": warna pusat. */
  from: string;
  /** Gradien hero: warna tepi (lebih gelap). */
  to: string;
  /** Warna latar halaman web (menggantikan --background). */
  page: string;
  /** Warna kartu / panel (menggantikan --card). */
  card: string;
  /** Cahaya (glow) halaman di bagian atas. */
  glow: string;
  /** Warna aksen (badge, tombol, aksen emas). */
  accent: string;
  /**
   * id tema MEJA & BATU domino (`themes.ts`) yang serasi dengan tema web ini.
   * Dipakai agar mengganti tema web otomatis menyesuaikan tema meja.
   */
  dominoThemeId: string;
};

export const SITE_THEMES: SiteTheme[] = [
  {
    id: "zamrud",
    name: "Zamrud Gelap",
    tagline: "Beludru hijau tua klasik dengan aksen emas",
    dominoThemeId: "zamrud",
    from: "oklch(0.34 0.06 165)",
    to: "oklch(0.22 0.05 167)",
    page: "oklch(0.16 0.012 165)",
    card: "oklch(0.205 0.015 165)",
    glow: "rgba(16,185,129,0.16)",
    accent: "#d6af37",
  },
  {
    id: "biru-malam",
    name: "Biru Malam",
    tagline: "Biru royal dalam dengan aksen emas",
    dominoThemeId: "marmer",
    from: "oklch(0.33 0.09 258)",
    to: "oklch(0.20 0.07 262)",
    page: "oklch(0.155 0.02 262)",
    card: "oklch(0.20 0.025 260)",
    glow: "rgba(56,120,248,0.18)",
    accent: "#e8c860",
  },
  {
    id: "anggur",
    name: "Anggur",
    tagline: "Merah maroon hangat dengan aksen tembaga",
    dominoThemeId: "ruby",
    from: "oklch(0.34 0.11 20)",
    to: "oklch(0.21 0.08 22)",
    page: "oklch(0.16 0.02 22)",
    card: "oklch(0.205 0.025 22)",
    glow: "rgba(220,70,80,0.16)",
    accent: "#efb14d",
  },
  {
    id: "ungu-royal",
    name: "Ungu Royal",
    tagline: "Ungu amethyst dengan aksen keemasan",
    dominoThemeId: "ametis",
    from: "oklch(0.30 0.11 300)",
    to: "oklch(0.19 0.08 300)",
    page: "oklch(0.15 0.02 300)",
    card: "oklch(0.195 0.025 300)",
    glow: "rgba(168,85,247,0.18)",
    accent: "#e7b95a",
  },
  {
    id: "arang-emas",
    name: "Arang Emas",
    tagline: "Charcoal gelap elegan dengan aksen emas",
    dominoThemeId: "obsidian",
    from: "oklch(0.23 0.012 265)",
    to: "oklch(0.14 0.01 265)",
    page: "oklch(0.12 0.008 265)",
    card: "oklch(0.17 0.012 265)",
    glow: "rgba(214,175,55,0.16)",
    accent: "#d6af37",
  },
  {
    id: "teal-tropis",
    name: "Teal Tropis",
    tagline: "Teal segar pesisir dengan aksen pasir",
    dominoThemeId: "akrilik",
    from: "oklch(0.33 0.07 195)",
    to: "oklch(0.21 0.05 198)",
    page: "oklch(0.155 0.015 198)",
    card: "oklch(0.20 0.02 198)",
    glow: "rgba(20,184,166,0.18)",
    accent: "#f0d27a",
  },
  {
    id: "jingga-senja",
    name: "Jingga Senja",
    tagline: "Oranye senja hangat dengan aksen madu",
    dominoThemeId: "mahoni",
    from: "oklch(0.34 0.10 55)",
    to: "oklch(0.22 0.07 52)",
    page: "oklch(0.165 0.02 52)",
    card: "oklch(0.21 0.025 52)",
    glow: "rgba(245,158,11,0.18)",
    accent: "#ffe0a3",
  },
  // ── Koleksi Luxury ────────────────────────────────────────────────
  {
    id: "onyx-emas",
    name: "Onyx & Emas",
    tagline: "Hitam onyx pekat dengan kemewahan emas champagne",
    dominoThemeId: "obsidian",
    from: "oklch(0.25 0.015 265)",
    to: "oklch(0.13 0.01 265)",
    page: "oklch(0.11 0.008 265)",
    card: "oklch(0.16 0.012 265)",
    glow: "rgba(232,197,106,0.2)",
    accent: "#e8c56a",
  },
  {
    id: "safir-kaisar",
    name: "Safir Kaisar",
    tagline: "Safir malam kekaisaran dengan aksen emas putih",
    dominoThemeId: "marmer",
    from: "oklch(0.30 0.10 262)",
    to: "oklch(0.15 0.08 265)",
    page: "oklch(0.115 0.025 265)",
    card: "oklch(0.165 0.03 263)",
    glow: "rgba(99,132,255,0.22)",
    accent: "#e6cb84",
  },
  {
    id: "zamrud-maharaja",
    name: "Zamrud Maharaja",
    tagline: "Zamrud kerajaan dalam dengan kilau emas champagne",
    dominoThemeId: "zamrud",
    from: "oklch(0.32 0.085 165)",
    to: "oklch(0.15 0.065 168)",
    page: "oklch(0.12 0.018 167)",
    card: "oklch(0.17 0.022 166)",
    glow: "rgba(52,211,153,0.18)",
    accent: "#edd48e",
  },
  {
    id: "velvet-bordeaux",
    name: "Velvet Bordeaux",
    tagline: "Beludru bordeaux dengan aksen rose gold",
    dominoThemeId: "ruby",
    from: "oklch(0.30 0.10 15)",
    to: "oklch(0.15 0.07 18)",
    page: "oklch(0.115 0.02 18)",
    card: "oklch(0.165 0.025 17)",
    glow: "rgba(244,63,94,0.18)",
    accent: "#e9b98a",
  },
  // ── Padanan tema meja "Orado" (biru malam + beludru + emas) ────────
  {
    id: "orado",
    name: "Orado",
    tagline: "Biru malam + beludru hijau + pita merah dengan aksen emas",
    dominoThemeId: "orado",
    from: "#1c6b57",
    to: "#0a2f5c",
    page: "#0a2f5c",
    card: "#0a2340",
    glow: "rgba(242,193,78,0.18)",
    accent: "#f2c14e",
  },
];

export const DEFAULT_SITE_THEME_ID = "zamrud";

/** Ambil tema web berdasarkan id; jatuh ke tema default bila tidak dikenal. */
export function getSiteTheme(id?: string | null): SiteTheme {
  return SITE_THEMES.find((t) => t.id === id) ?? SITE_THEMES[0];
}

/**
 * id tema MEJA & BATU domino (`themes.ts`) yang serasi dengan sebuah tema web.
 * Dipakai saat admin mengganti tema web: tema meja ikut menyesuaikan otomatis.
 */
export function dominoThemeForSiteTheme(id?: string | null): string {
  return getSiteTheme(id).dominoThemeId;
}

/** Gaya gradien hero (dipakai hero lobby, landing, dan CTA bertema). */
export function siteHeroStyle(t: SiteTheme): CSSProperties {
  return {
    background: `radial-gradient(120% 160% at 30% 0%, ${t.from} 0%, ${t.to} 75%)`,
  };
}

/**
 * Daftar CSS custom property (token warna) sebuah tema web. Dipakai provider
 * untuk memasang tema ke seluruh dokumen, dan untuk MEMULIHKAN tema web saat
 * halaman yang menimpanya (mis. lobby dengan tema landing Orado) ditutup.
 */
export function siteThemeVars(t: SiteTheme): Record<string, string> {
  return {
    "--background": t.page,
    "--card": t.card,
    // Permukaan turunan agar dialog, popover, dan panel ikut bertema.
    "--popover": t.card,
    "--secondary": t.card,
    "--muted": t.card,
    "--sidebar": t.card,
    "--felt": t.from,
    "--felt-deep": t.to,
    "--gold": t.accent,
    "--site-accent": t.accent,
    "--site-glow": t.glow,
    "--site-from": t.from,
    "--site-to": t.to,
  };
}

/** Gaya cahaya (glow) di bagian atas halaman. */
export function siteGlowStyle(t: SiteTheme): CSSProperties {
  return {
    background: `radial-gradient(60% 100% at 50% 0%, ${t.glow} 0%, transparent 70%)`,
  };
}
