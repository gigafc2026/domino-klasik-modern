import {
  createContext,
  useContext,
  useEffect,
  type ReactNode,
} from "react";
import {
  DEFAULT_SITE_THEME_ID,
  getSiteTheme,
  type SiteTheme,
} from "./site-themes";

/**
 * Theme web aktif (bukan meja/batu). Menerapkan warna tema ke seluruh dokumen
 * melalui CSS custom property sehingga semua halaman memakai latar, kartu, dan
 * aksen yang sama — kecuali permukaan meja & batu domino yang punya theme
 * tersendiri (`themes.ts`).
 */
const SiteThemeContext = createContext<SiteTheme>(getSiteTheme(DEFAULT_SITE_THEME_ID));

export function SiteThemeProvider({
  theme,
  children,
}: {
  theme?: SiteTheme;
  children: ReactNode;
}) {
  const active = theme ?? getSiteTheme(DEFAULT_SITE_THEME_ID);

  useEffect(() => {
    const root = document.documentElement;
    const vars: Record<string, string> = {
      "--background": active.page,
      "--card": active.card,
      // Permukaan turunan agar dialog, popover, dan panel ikut bertema.
      "--popover": active.card,
      "--secondary": active.card,
      "--muted": active.card,
      "--sidebar": active.card,
      "--felt": active.from,
      "--felt-deep": active.to,
      "--gold": active.accent,
      "--site-accent": active.accent,
      "--site-glow": active.glow,
      "--site-from": active.from,
      "--site-to": active.to,
    };
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    return () => {
      for (const k of Object.keys(vars)) root.style.removeProperty(k);
    };
  }, [active]);

  return (
    <SiteThemeContext.Provider value={active}>{children}</SiteThemeContext.Provider>
  );
}

export function useSiteTheme(): SiteTheme {
  return useContext(SiteThemeContext);
}
