export type Gender = "male" | "female";

export const AVATAR_MEN = Array.from(
  { length: 8 },
  (_, i) => `/avatars/men/${i}.jpg`,
);
export const AVATAR_WOMEN = Array.from(
  { length: 8 },
  (_, i) => `/avatars/women/${i}.jpg`,
);

export const AVATAR_COUNT = 8;

/** Semua pilihan avatar untuk pengguna (lelaki & perempuan). */
export const AVATAR_OPTIONS: { src: string; gender: Gender }[] = [
  ...AVATAR_MEN.map((src) => ({ src, gender: "male" as Gender })),
  ...AVATAR_WOMEN.map((src) => ({ src, gender: "female" as Gender })),
];

/** Avatar acak berdasarkan jenis kelamin (untuk bot). */
export function randomAvatar(gender: Gender): string {
  const list = gender === "male" ? AVATAR_MEN : AVATAR_WOMEN;
  return list[Math.floor(Math.random() * list.length)]!;
}

/** Avatar berdasarkan indeks deterministik (stabel per slot). */
export function avatarFor(gender: Gender, index: number): string {
  const list = gender === "male" ? AVATAR_MEN : AVATAR_WOMEN;
  return list[((index % list.length) + list.length) % list.length]!;
}

/**
 * Jenis kelamin pemain dari path avatar (`/avatars/women/…` ⇒ perempuan).
 * Avatar di luar format itu (foto eksternal, belum dipilih) dianggap laki-laki
 * agar efek suara tetap punya default yang pasti.
 */
export function avatarGender(avatar?: string | null): Gender {
  return avatar?.includes("/avatars/women/") ? "female" : "male";
}

/** Validasi path avatar milik pengguna (hanya file di /avatars). */
export function isValidAvatar(src: unknown): src is string {
  return (
    typeof src === "string" &&
    /^\/avatars\/(men|women)\/[0-7]\.jpg$/.test(src)
  );
}
