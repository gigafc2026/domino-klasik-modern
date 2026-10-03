import * as React from "react";

/** API fullscreen lintas browser (termasuk prefix webkit di iPad Safari). */
interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface OrientationApi {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
}

function getOrientation(): OrientationApi | undefined {
  return screen.orientation as unknown as OrientationApi | undefined;
}

function isFullscreenActive(): boolean {
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

/**
 * Fitur layar penuh + penguncian orientasi lanskap.
 * Mencoba `screen.orientation.lock("landscape")` setelah masuk fullscreen
 * (Android Chrome); jika browser tidak mendukung, tetap masuk fullscreen.
 */
export function useLandscapeFullscreen() {
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  React.useEffect(() => {
    const doc = document as FullscreenDocument;
    const sync = () => setIsFullscreen(isFullscreenActive());
    sync();
    doc.addEventListener("fullscreenchange", sync);
    doc.addEventListener("webkitfullscreenchange", sync);
    return () => {
      doc.removeEventListener("fullscreenchange", sync);
      doc.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);

  const enterLandscapeFullscreen = React.useCallback(async () => {
    const el = document.documentElement as FullscreenElement;
    try {
      if (!isFullscreenActive()) {
        if (typeof el.requestFullscreen === "function") {
          await el.requestFullscreen();
        } else if (typeof el.webkitRequestFullscreen === "function") {
          await el.webkitRequestFullscreen();
        }
      }
      const orientation = getOrientation();
      if (typeof orientation?.lock === "function") {
        try {
          await orientation.lock("landscape");
        } catch {
          /* browser menolak kunci orientasi — abaikan */
        }
      }
    } catch {
      /* browser menolak fullscreen (mis. iPhone) — abaikan */
    }
  }, []);

  const exitFullscreen = React.useCallback(async () => {
    const doc = document as FullscreenDocument;
    try {
      const orientation = getOrientation();
      if (typeof orientation?.unlock === "function") orientation.unlock();
      if (doc.fullscreenElement) {
        await doc.exitFullscreen();
      } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
    } catch {
      /* abaikan */
    }
  }, []);

  const toggleFullscreen = React.useCallback(async () => {
    if (isFullscreenActive()) await exitFullscreen();
    else await enterLandscapeFullscreen();
  }, [enterLandscapeFullscreen, exitFullscreen]);

  return { isFullscreen, toggleFullscreen, enterLandscapeFullscreen, exitFullscreen };
}

/** True hanya di hp yang sedang mode potret — untuk saran putar ke lanskap. */
export function usePortraitMobile() {
  const [portraitMobile, setPortraitMobile] = React.useState(false);

  React.useEffect(() => {
    const mql = window.matchMedia("(max-width: 767px) and (orientation: portrait)");
    const sync = () => setPortraitMobile(mql.matches);
    sync();
    mql.addEventListener("change", sync);
    return () => mql.removeEventListener("change", sync);
  }, []);

  return portraitMobile;
}
