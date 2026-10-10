import { useEffect, useState } from "react";

/**
 * Urutan akhir ronde yang baru:
 *   1. batu terakhir diletakkan → ronde selesai,
 *   2. hasil skor muncul (jeda singkat supaya batu terakhir masih terlihat),
 *   3. jeda 10 detik dengan HITUNG MUNDUR yang ditampilkan, lalu ronde berikutnya
 *      dimulai otomatis — hanya bila belum ada yang mencapai skor 101.
 *
 * Bila set/permainan sudah selesai (`final`: setEnd/gameEnd, yaitu ada yang
 * mencapai 101 atau aturan akhir lain), hitung mundur TIDAK dijalankan sehingga
 * dialog hasil akhir tetap terbuka sampai pemain memilih tombolnya.
 */

/** Jeda singkat sebelum dialog hasil skor muncul (batu terakhir masih terlihat). */
export const ROUND_RESULT_SHOW_DELAY_MS = 800;
/** Lama hitung mundur sebelum ronde berikutnya dimulai (detik). */
export const ROUND_COUNTDOWN_SECONDS = 10;

type SetTimer = (fn: () => void, ms: number) => unknown;
type ClearTimer = (id: unknown) => void;

/**
 * Mesin urutan akhir ronde — murni (tanpa React/DOM) sehingga bisa diuji dengan
 * penjadwal waktu buatan. Mengembalikan fungsi pembatalan.
 *
 * `onShow` dipanggil saat hasil skor ditampilkan; `onCountdown(0)` adalah sinyal
 * bagi halaman untuk memulai ronde berikutnya.
 */
export function runRoundEndSequence({
  final,
  seconds = ROUND_COUNTDOWN_SECONDS,
  showDelayMs = ROUND_RESULT_SHOW_DELAY_MS,
  setTimer,
  clearTimer,
  onShow,
  onCountdown,
}: {
  final: boolean;
  seconds?: number;
  showDelayMs?: number;
  setTimer: SetTimer;
  clearTimer: ClearTimer;
  onShow: () => void;
  onCountdown: (remaining: number) => void;
}): () => void {
  let cancelled = false;
  let pending: unknown = null;

  pending = setTimer(() => {
    if (cancelled) return;
    onShow();
    if (final) return; // set/permainan selesai → tanpa hitung mundur
    onCountdown(seconds);
    let left = seconds;
    const tick = () => {
      if (cancelled) return;
      left -= 1;
      onCountdown(left);
      if (left > 0) pending = setTimer(tick, 1000);
    };
    pending = setTimer(tick, 1000);
  }, showDelayMs);

  return () => {
    cancelled = true;
    if (pending !== null) clearTimer(pending);
  };
}

export type RoundEndSequence = {
  /** Tampilkan dialog hasil skor ronde. */
  show: boolean;
  /** Sisa detik hitung mundur; null = tidak ada hitung mundur (mis. set selesai). */
  remaining: number | null;
};

/**
 * Hook pembungkus `runRoundEndSequence`: mengembalikan apakah dialog hasil
 * ditampilkan dan sisa detik hitung mundur. Halaman memulai ronde berikutnya
 * saat `remaining === 0` (tidak lagi otomatis pada saat dialog muncul).
 */
export function useRoundEndSequence({
  ended,
  final,
  seconds = ROUND_COUNTDOWN_SECONDS,
  showDelayMs = ROUND_RESULT_SHOW_DELAY_MS,
}: {
  /** ronde/set/permainan baru saja berakhir */
  ended: boolean;
  /** set/permainan selesai (mis. ada yang mencapai 101) → tanpa hitung mundur */
  final: boolean;
  seconds?: number;
  showDelayMs?: number;
}): RoundEndSequence {
  const [show, setShow] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    setShow(false);
    setRemaining(null);
    if (!ended) return;
    return runRoundEndSequence({
      final,
      seconds,
      showDelayMs,
      setTimer: (fn, ms) => window.setTimeout(fn, ms),
      clearTimer: (id) => window.clearTimeout(id as number),
      onShow: () => setShow(true),
      onCountdown: (left) => setRemaining(left),
    });
  }, [ended, final, seconds, showDelayMs]);

  // `ended &&` memastikan dialog tertutup saat ronde berikutnya sudah dimulai.
  return { show: ended && show, remaining: ended ? remaining : null };
}
