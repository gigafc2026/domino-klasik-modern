import {
  createContext,
  useContext,
  useLayoutEffect,
  type ReactNode,
} from "react";
import {
  DEFAULT_SITE_THEME_ID,
  getSiteTheme,
  siteThemeVars,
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

  // `useLayoutEffect`: token dipasang SEBELUM browser melukis, jadi halaman tidak
  // sempat tampil dengan warna tema bawaan lalu berpindah ke tema pilihan admin.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const vars = siteThemeVars(active);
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
