import { useEffect, useState } from "react";

/**
 * Tunda munculnya dialog/skor akhir ronde selama 1.5 detik setelah ronde
 * berakhir, agar batu terakhir yang diturunkan terlihat jelas di meja
 * terlebih dahulu sebelum perhitungan skor ditampilkan.
 *
 * @param ended   true bila ronde/set/permainan baru saja berakhir
 * @param delayMs jeda sebelum skor boleh tampil (default 1500 ms)
 * @return true hanya bila ronde berakhir DAN jeda sudah lewat
 */
export function useRoundEndDelay(ended: boolean, delayMs = 1500): boolean {
  const [passed, setPassed] = useState(false);

  useEffect(() => {
    if (!ended) {
      setPassed(false);
      return;
    }
    setPassed(false);
    const timer = window.setTimeout(() => setPassed(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [ended, delayMs]);

  // `ended &&` memastikan dialog langsung tertutuh saat ronde berikutnya dimulai.
  return ended && passed;
}
