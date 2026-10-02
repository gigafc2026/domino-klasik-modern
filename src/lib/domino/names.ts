import { randomAvatar } from "../avatars";

export type Person = { name: string; gender: "male" | "female" };

/** Identitas tampilan: nama Indonesia + foto wajah. */
export type Identity = { name: string; avatar: string };

/** Kumpulan nama orang Indonesia untuk bot (kiri/kanan/atas/bawah). */
export const INDO_PEOPLE: Person[] = [
  { name: "Budi", gender: "male" },
  { name: "Siti", gender: "female" },
  { name: "Agus", gender: "male" },
  { name: "Dewi", gender: "female" },
  { name: "Rudi", gender: "male" },
  { name: "Ayu", gender: "female" },
  { name: "Joko", gender: "male" },
  { name: "Sri", gender: "female" },
  { name: "Hendra", gender: "male" },
  { name: "Rina", gender: "female" },
  { name: "Dedi", gender: "male" },
  { name: "Maya", gender: "female" },
  { name: "Bayu", gender: "male" },
  { name: "Lestari", gender: "female" },
  { name: "Tono", gender: "male" },
  { name: "Wulan", gender: "female" },
  { name: "Eko", gender: "male" },
  { name: "Ratna", gender: "female" },
  { name: "Hari", gender: "male" },
  { name: "Indah", gender: "female" },
  { name: "Yudi", gender: "male" },
  { name: "Sari", gender: "female" },
  { name: "Putra", gender: "male" },
  { name: "Nadia", gender: "female" },
  { name: "Rizal", gender: "male" },
  { name: "Fitri", gender: "female" },
  { name: "Doni", gender: "male" },
  { name: "Rani", gender: "female" },
  { name: "Fajar", gender: "male" },
  { name: "Anisa", gender: "female" },
  { name: "Gilang", gender: "male" },
  { name: "Putri", gender: "female" },
  { name: "Arif", gender: "male" },
  { name: "Dian", gender: "female" },
  { name: "Bagus", gender: "male" },
  { name: "Melati", gender: "female" },
  { name: "Wahyu", gender: "male" },
  { name: "Anggun", gender: "female" },
  { name: "Sapto", gender: "male" },
  { name: "Yuni", gender: "female" },
];

/** Pilih nama acak, opsional hindari nama yang sudah dipakai. */
export function randomPerson(taken: string[] = []): Person {
  const pool = INDO_PEOPLE.filter((p) => !taken.includes(p.name));
  const list = pool.length ? pool : INDO_PEOPLE;
  return list[Math.floor(Math.random() * list.length)]!;
}

/** Identitas acak (nama + foto) untuk sejumlah kursi bot. */
export function randomBotIdentities(count = 3): Identity[] {
  return randomBotPeople(count).map((p) => ({
    name: p.name,
    avatar: randomAvatar(p.gender),
  }));
}

/** Hasilkan 3 nama bot unik (untuk kursi kanan/atas/kiri). */
export function randomBotPeople(count = 3): Person[] {
  const out: Person[] = [];
  const taken: string[] = [];
  for (let i = 0; i < count; i++) {
    const p = randomPerson(taken);
    taken.push(p.name);
    out.push(p);
  }
  return out;
}
