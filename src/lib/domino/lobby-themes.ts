import type { CSSProperties } from "react";

/**
 * Kulit (skin) visual untuk HALAMAN LOBBY — terpisah dari theme meja/batu domino
 * (`themes.ts`). Admin dapat memilih tema lobby secara independen.
 */
export type LobbyTheme = {
  id: string;
  name: string;
  tagline: string;
  /** Gradien radial hero: warna pusat. */
  from: string;
  /** Gradien radial hero: warna tepi (lebih gelap). */
  to: string;
  /** Cahaya (glow) halaman di bagian atas. */
  glow: string;
  /** Warna aksen (badge, tombol utama). */
  accent: string;
};

export const LOBBY_THEMES: LobbyTheme[] = [
  {
    id: "zamrud",
    name: "Zamrud Gelap",
    tagline: "Beludru hijau tua klasik dengan aksen emas",
    from: "oklch(0.34 0.06 165)",
    to: "oklch(0.22 0.05 167)",
    glow: "rgba(16,185,129,0.16)",
    accent: "#d6af37",
  },
  {
    id: "biru-malam",
    name: "Biru Malam",
    tagline: "Biru royal dalam dengan aksen emas",
    from: "oklch(0.33 0.09 258)",
    to: "oklch(0.20 0.07 262)",
    glow: "rgba(56,120,248,0.18)",
    accent: "#e8c860",
  },
  {
    id: "anggur",
    name: "Anggur",
    tagline: "Merah maroon hangat dengan aksen tembaga",
    from: "oklch(0.34 0.11 20)",
    to: "oklch(0.21 0.08 22)",
    glow: "rgba(220,70,80,0.16)",
    accent: "#efb14d",
  },
  {
    id: "ungu-royal",
    name: "Ungu Royal",
    tagline: "Ungu amethyst dengan aksen keemasan",
    from: "oklch(0.30 0.11 300)",
    to: "oklch(0.19 0.08 300)",
    glow: "rgba(168,85,247,0.18)",
    accent: "#e7b95a",
  },
  {
    id: "arang-emas",
    name: "Arang Emas",
    tagline: "Charcoal gelap elegan dengan aksen emas",
    from: "oklch(0.23 0.012 265)",
    to: "oklch(0.14 0.01 265)",
    glow: "rgba(214,175,55,0.16)",
    accent: "#d6af37",
  },
  {
    id: "teal-tropis",
    name: "Teal Tropis",
    tagline: "Teal segar pesisir dengan aksen pasir",
    from: "oklch(0.33 0.07 195)",
    to: "oklch(0.21 0.05 198)",
    glow: "rgba(20,184,166,0.18)",
    accent: "#f0d27a",
  },
  {
    id: "jingga-senja",
    name: "Jingga Senja",
    tagline: "Oranye senja hangat dengan aksen madu",
    from: "oklch(0.34 0.10 55)",
    to: "oklch(0.22 0.07 52)",
    glow: "rgba(245,158,11,0.18)",
    accent: "#ffe0a3",
  },
];

export const DEFAULT_LOBBY_THEME_ID = "zamrud";

/** Ambil tema lobby berdasarkan id; jatuh ke tema default bila tidak dikenal. */
export function getLobbyTheme(id?: string | null): LobbyTheme {
  return LOBBY_THEMES.find((t) => t.id === id) ?? LOBBY_THEMES[0];
}

/** Gaya gradien hero lobby. */
export function lobbyHeroStyle(t: LobbyTheme): CSSProperties {
  return {
    background: `radial-gradient(120% 160% at 30% 0%, ${t.from} 0%, ${t.to} 75%)`,
  };
}
