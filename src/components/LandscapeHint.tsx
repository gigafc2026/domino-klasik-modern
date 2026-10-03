import { useState } from "react";
import { Maximize2, RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLandscapeFullscreen, usePortraitMobile } from "@/hooks/use-landscape-fullscreen";

/**
 * Saran tampilan lanskap: muncul hanya di hp mode potret,
 * bisa ditutup, dan menawarkan tombol layar penuh (yang mencoba mengunci lanskap).
 */
export function LandscapeHint() {
  const isPortraitMobile = usePortraitMobile();
  const { toggleFullscreen } = useLandscapeFullscreen();
  const [dismissed, setDismissed] = useState(false);

  if (!isPortraitMobile || dismissed) return null;

  return (
    <div className="fixed inset-x-3 bottom-3 z-50 flex items-center gap-2 rounded-2xl border border-gold/40 bg-card/95 p-2.5 shadow-soft backdrop-blur">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-gold">
        <RotateCw className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold leading-tight">Tampilan lanskap lebih presisi</div>
        <p className="text-[11px] leading-tight text-muted-foreground">
          Putar ponsel Anda atau buka layar penuh.
        </p>
      </div>
      <Button size="sm" className="shrink-0 gap-1" onClick={() => void toggleFullscreen()}>
        <Maximize2 className="size-3.5" /> Layar penuh
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-7 shrink-0"
        aria-label="Tutup saran lanskap"
        onClick={() => setDismissed(true)}
      >
        <X className="size-4" />
      </Button>
    </div>
  );
}
