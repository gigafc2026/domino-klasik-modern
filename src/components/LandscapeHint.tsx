import { useEffect, useState } from "react";
import { Maximize2, RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLandscapeFullscreen, usePortraitMobile } from "@/hooks/use-landscape-fullscreen";

/**
 * Saran tampilan lanskap untuk pengunjung HP mode potret.
 *
 * Dulu banner ini menempel di BAWAH layar dan menutupi baris batu tangan —
 * bagian paling penting untuk disentuh pemain. Sekarang letaknya di ATAS
 * (di bawah poni/notch), ringkas, dan menutup sendiri setelah 12 detik supaya
 * tidak pernah menghalangi meja ataupun tombol aksi di bagian bawah.
 */
export function LandscapeHint() {
  const isPortraitMobile = usePortraitMobile();
  const { toggleFullscreen } = useLandscapeFullscreen();
  const [dismissed, setDismissed] = useState(false);

  // Hilang sendiri agar tidak mengganggu permainan.
  useEffect(() => {
    if (!isPortraitMobile || dismissed) return;
    const t = window.setTimeout(() => setDismissed(true), 12_000);
    return () => window.clearTimeout(t);
  }, [isPortraitMobile, dismissed]);

  if (!isPortraitMobile || dismissed) return null;

  return (
    <div className="fixed inset-x-2 top-safe z-50 flex items-center gap-2 rounded-2xl border border-gold/40 bg-card/95 px-2.5 py-2 shadow-soft backdrop-blur">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-gold">
        <RotateCw className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold leading-tight">Tampilan lanskap lebih presisi</div>
        <p className="text-[11px] leading-tight text-muted-foreground">
          Putar ponsel Anda, atau ketuk layar penuh.
        </p>
      </div>
      <Button size="sm" className="h-9 shrink-0 gap-1 px-2.5" onClick={() => void toggleFullscreen()}>
        <Maximize2 className="size-4" />
        <span className="hidden min-[380px]:inline">Layar penuh</span>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-9 shrink-0"
        aria-label="Tutup saran lanskap"
        onClick={() => setDismissed(true)}
      >
        <X className="size-4" />
      </Button>
    </div>
  );
}
