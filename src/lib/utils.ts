import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Padding area aman untuk browser HP: poni/notch (atas & samping) serta bilah
 * gestur (bawah). Dipakai kontainer meja domino supaya baris batu tangan tidak
 * tertutup bilah browser di iPhone/Android. Di desktop & HP tanpa poni semua
 * nilai env() bernilai 0, jadi tata letak tidak berubah sama sekali.
 *
 * Sengaja berupa style inline (bukan kelas utility) karena elemen pemakainya
 * sudah punya kelas padding sendiri — inline tidak bertabrakan dengannya.
 */
export const safeAreaInsets = {
  paddingTop: "env(safe-area-inset-top)",
  paddingBottom: "env(safe-area-inset-bottom)",
  paddingLeft: "env(safe-area-inset-left)",
  paddingRight: "env(safe-area-inset-right)",
} as const;
