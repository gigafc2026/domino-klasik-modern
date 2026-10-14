import { useLayoutEffect, type ReactNode } from "react";
import { useSiteTheme } from "./site-theme-context";
import { siteThemeVars } from "./site-themes";

/**
 * Memasang penimpaan token warna (CSS custom property) milik sebuah tema ke
 * seluruh dokumen SELAMA halaman yang memakainya terbuka — sehingga kartu,
 * dialog, border, dan aksen ikut bertema — lalu MEMULIHKAN token tema web saat
 * halaman ditutup agar halaman lain tidak ikut berubah.
 *
 * Dipakai tema landing (halaman lobby) dan tema meja bergaya arena (mis. "Orado
 * Gaple") yang mengubah seluruh tampilan halaman, bukan hanya satu permukaan.
 */
export function ThemeTokenSurface({
  tokens,
  children,
}: {
  /** Token yang ditimpakan; kosong/undefined = tanpa perubahan (perilaku lama). */
  tokens?: Record<string, string>;
  children: ReactNode;
}) {
  const siteTheme = useSiteTheme();

  useLayoutEffect(() => {
    if (!tokens) return;
    const root = document.documentElement;
    const keys = Object.keys(tokens);
    for (const [k, v] of Object.entries(tokens)) root.style.setProperty(k, v);
    return () => {
      const base = siteThemeVars(siteTheme);
      for (const k of keys) {
        const v = base[k];
        if (v) root.style.setProperty(k, v);
        else root.style.removeProperty(k);
      }
    };
  }, [tokens, siteTheme]);

  return <>{children}</>;
}
