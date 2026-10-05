import { useEffect, useState } from "react";

/**
 * Jeda 10 detik setelah ronde/set berakhir, lalu ronde/set berikutnya
 * AUTOMATIS dimulai — user tidak perlu klik Lanjut ronde.
 *
 * @param ended   true bila ronde/set/permainan baru saja berakhir
 * @return true hanya bila ronde berakhir DAN jeda 10 detik sudah lewat
 */
export function useRoundEndDelay(ended: boolean, delayMs = 10000): boolean {
  const [passed, setPassed] = useState(false);

  useEffect(() => {
    if (!ended) {
      setPassed(false);
      return;
    }
    setPassed(false);
    // Dijalankan di efek (bukan render), jadi tanpa setPassed(sync) di render.
    const timer = window.setTimeout(() => setPassed(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [ended, delayMs]);

  // `ended &&` memastikan dialog tertutup saat ronde berikutnya dimulai.
  return ended && passed;
}
