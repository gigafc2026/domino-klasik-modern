import { Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLandscapeFullscreen } from "@/hooks/use-landscape-fullscreen";

interface FullscreenButtonProps {
  /** Tampilkan teks "Layar penuh" di samping ikon (untuk header halaman utama). */
  withLabel?: boolean;
  className?: string;
}

/** Tombol masuk/keluar layar penuh — mengunci orientasi lanskap bila didukung. */
export function FullscreenButton({ withLabel = false, className }: FullscreenButtonProps) {
  const { isFullscreen, toggleFullscreen } = useLandscapeFullscreen();
  const title = isFullscreen ? "Keluar dari layar penuh" : "Layar penuh";

  if (withLabel) {
    return (
      <Button
        variant="outline"
        size="sm"
        className={`gap-1.5 ${className ?? ""}`}
        title={title}
        onClick={() => void toggleFullscreen()}
      >
        {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        {isFullscreen ? "Keluar layar penuh" : "Layar penuh"}
      </Button>
    );
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      title={title}
      aria-label={title}
      onClick={() => void toggleFullscreen()}
    >
      {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
    </Button>
  );
}
