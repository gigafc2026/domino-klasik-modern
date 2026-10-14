import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useDominoTheme } from "./theme-context";
import { ThemeTokenSurface } from "./ThemeTokenSurface";

/**
 * Pembungkus HALAMAN meja — dipakai halaman 2v2 (`/meja`), 1v3 (`/single`), dan
 * latihan online (`/latihan-online`).
 *
 * Bila tema meja yang aktif mendefinisikan latar halaman (`pageBg`) dan/atau
 * pita samping (`pageBand`) — mis. tema "Orado Gaple" yang mengikuti meja.html —
 * SELURUH halaman ikut bertema: latar halaman diganti, pita diagonal muncul di
 * kiri-kanan, dan token warna tema (`tokens`) dipakai kartu serta dialog — bukan
 * hanya permukaan meja & batunya.
 *
 * Tema lain (tanpa `pageBg`) tetap memakai latar bawaan (`bg-background`)
 * dengan susunan yang sama seperti sebelumnya.
 */
export function DominoPageFrame({
  children,
  className,
}: {
  children: ReactNode;
  /** Kelas tambahan untuk kebutuhan tata letak halaman (mis. memusatkan pesan). */
  className?: string;
}) {
  const theme = useDominoTheme();
  const themed = Boolean(theme.pageBg || theme.pageBand);

  if (!themed) {
    return (
      <ThemeTokenSurface tokens={theme.tokens}>
        <div className={cn("relative flex min-h-dvh flex-col bg-background", className)}>
          {children}
        </div>
      </ThemeTokenSurface>
    );
  }

  return (
    <ThemeTokenSurface tokens={theme.tokens}>
    <div
      className="relative min-h-dvh overflow-x-clip"
      style={theme.pageBg ? { background: theme.pageBg } : undefined}
    >
      {theme.pageBand && (
        <>
          <div
            className="pointer-events-none absolute -left-20 top-0 h-full w-32 rotate-6 opacity-80"
            style={{ background: theme.pageBand }}
          />
          <div
            className="pointer-events-none absolute -right-20 top-0 h-full w-32 -rotate-6 opacity-80"
            style={{ background: theme.pageBand }}
          />
        </>
      )}
      {/* Isi halaman berada di atas lapisan latar & pita. */}
      <div className={cn("relative z-10 flex min-h-dvh flex-col", className)}>{children}</div>
    </div>
    </ThemeTokenSurface>
  );
}
