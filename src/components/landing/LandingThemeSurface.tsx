import type { ReactNode } from "react";
import { getLandingTheme } from "@/lib/domino/landing-themes";
import { ThemeTokenSurface } from "@/lib/domino/ThemeTokenSurface";

/**
 * Menerapkan tema LANDING PAGE pilihan admin ke halaman produk (mis. lobby),
 * supaya peralihan halaman depan → lobby memakai warna & aksen yang sama.
 *
 * Tema "Klasik" tidak punya penimpaan token, sehingga halaman tetap memakai
 * tema web biasa (perilaku lama).
 */
export function LandingThemeSurface({
  landingId,
  children,
}: {
  /** id tema landing page aktif (`settings.getSiteAppearance().landing`). */
  landingId?: string | null;
  children: ReactNode;
}) {
  return (
    <ThemeTokenSurface tokens={getLandingTheme(landingId).tokens}>{children}</ThemeTokenSurface>
  );
}
