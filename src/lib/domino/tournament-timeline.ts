/**
 * Linimasa turnamen — satu sumber kebenaran untuk frontend (Lobby/MejaOnline)
 * dan backend Convex (register/unregister, auto-start meja).
 */

/** Pendaftaran ditutup 5 menit sebelum jadwal mulai turnamen. */
export const REGISTRATION_CLOSE_BEFORE_MS = 5 * 60_000;

/** Setelah jadwal, peserta telat ditunggu 3 menit sebelum permainan dipaksa jalan. */
export const LATE_JOIN_GRACE_MS = 3 * 60_000;

/** Momen pendaftaran ditutup. */
export function registrationClosesAt(startsAt: number): number {
  return startsAt - REGISTRATION_CLOSE_BEFORE_MS;
}

/** Batas akhir menunggu peserta telat (jadwal + 3 menit). */
export function graceEndsAt(startsAt: number): number {
  return startsAt + LATE_JOIN_GRACE_MS;
}

/** Apakah pendaftaran sudah ditutup pada waktu `now`? */
export function isRegistrationClosed(startsAt: number, now: number = Date.now()): boolean {
  return now >= registrationClosesAt(startsAt);
}
