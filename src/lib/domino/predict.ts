// Menu Prediksi — bantu pemain memperkirakan batu yang dipegang pemain lain.
//
// Sesuai aturan orado/gaple yang dipakai engine aplikasi:
//  - Satu set = 28 batu (semua pasangan a:b dengan 0 ≤ a ≤ b ≤ 6, FULL_SET).
//  - Tiap pemain memegang 7 batu; batu yang sudah turun ke meja terlihat semua.
//  - Karena itu batu yang BELUM terlihat = 28 − (batu kita) − (batu yang turun),
//    dan hanya batu dari pool inilah yang mungkin dipegang pemain lain.
// Modul ini murni perhitungan (tanpa state) agar mudah dipakai & diuji.
import { FULL_SET, type Tile } from "./engine";

/** Mode meja: "single" = 1v3 (4 pemain bebas), "ganda" = 2v2 (berpasangan). */
export type PredictMode = "single" | "ganda";

/** Urutan belahan batu dinormalkan agar `12` dan `21` dianggap batu yang sama. */
export const normTile = (t: Tile): Tile => (t.a <= t.b ? t : { a: t.b, b: t.a });

/** Kunci unik sebuah batu, mis. {a:1,b:2} → "1:2". */
export const tileKey = (t: Tile): string => {
  const c = normTile(t);
  return `${c.a}:${c.b}`;
};

/** Label ringkas 2 digit, mis. {a:0,b:0} → "00", {a:1,b:2} → "12". */
export const tileDigits = (t: Tile): string => {
  const c = normTile(t);
  return `${c.a}${c.b}`;
};

export type ParseResult = { tiles: Tile[]; error: string | null };

/**
 * Cara input simple: cukup ketik dua angka per batu — `00` = batu 0:0,
 * `12` = batu 1:2, `21` juga dibaca sebagai 1:2. Spasi/koma diabaikan,
 * jadi `00 12 34` sama dengan `001234`. Angka harus 0–6 dan jumlahnya genap.
 */
export function parseTileInput(input: string): ParseResult {
  const digits = input.replace(/\D+/g, "");
  if (digits.length === 0) return { tiles: [], error: null };
  if (digits.length % 2 !== 0) {
    return {
      tiles: [],
      error: "Jumlah angka ganjil — tiap batu butuh 2 angka (contoh 00, 12).",
    };
  }
  const tiles: Tile[] = [];
  for (let i = 0; i < digits.length; i += 2) {
    const a = Number(digits[i]);
    const b = Number(digits[i + 1]);
    if (a > 6 || b > 6) {
      return { tiles: [], error: `Batu hanya 0–6 — “${digits.slice(i, i + 2)}” tidak valid.` };
    }
    tiles.push(normTile({ a, b }));
  }
  return { tiles, error: null };
}

/** Buang batu duplikat (berdasarkan kunci), mempertahankan urutan kemunculan. */
export function dedupeTiles(tiles: Tile[]): Tile[] {
  const seen = new Set<string>();
  const out: Tile[] = [];
  for (const t of tiles) {
    const k = tileKey(t);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(normTile(t));
  }
  return out;
}

/**
 * Batu yang belum terlihat = seluruh set dikurangi batu kita dan batu yang
 * sudah turun ke meja. Hanya batu inilah yang mungkin dipegang pemain lain.
 */
export function unseenPool(own: Tile[], played: Tile[]): Tile[] {
  const known = new Set<string>([...own, ...played].map(tileKey));
  return FULL_SET.filter((t) => !known.has(tileKey(t)));
}

// ── Kursi pemain ────────────────────────────────────────────────────────────

export type SeatRole = "you" | "partner" | "opponent";
export type Seat = {
  idx: number;
  /** posisi meja: 0 bawah (Anda), 1 kanan, 2 atas, 3 kiri */
  label: string;
  role: SeatRole;
};

const SEAT_LABELS = ["Bawah (Anda)", "Kanan", "Atas", "Kiri"];

/** Kursi lawan/partner yang harus diprediksi (selain kursi Anda = 0). */
export function seatsForMode(mode: PredictMode): Seat[] {
  return [1, 2, 3].map((idx) => {
    // 2v2: tim 0 = kursi 0 & 2 → kursi 2 adalah partner; kursi 1 & 3 lawan.
    // 1v3: tidak ada partner, semua kursi lain lawan.
    const role: SeatRole = mode === "ganda" && idx === 2 ? "partner" : "opponent";
    return { idx, label: SEAT_LABELS[idx]!, role };
  });
}

// ── Analisis konsistensi prediksi ───────────────────────────────────────────

export type PredictionAnalysis = {
  /** jumlah batu yang diprediksi per kursi (index = seat idx) */
  perSeatCount: number[];
  /** batu yang diprediksi ganda (di kursi berbeda atau dobel di kursi yang sama) */
  duplicates: Tile[];
  /** prediksi di luar pool belum-terlihat (batu itu sudah terlihat / tidak mungkin) */
  outsidePool: Tile[];
  /** banyak batu belum-terlihat yang belum dialokasikan ke siapa pun */
  unassigned: number;
  /** total batu diprediksi */
  totalPredicted: number;
  /** true bila seluruh pool belum-terlihat habis dibagi ke ketiga kursi */
  complete: boolean;
  /** peringatan siap-tampil (bahasa manusia) */
  warnings: string[];
};

/**
 * Periksa apakah prediksi konsisten dengan aturan orado: batu yang diprediksi
 * harus berasal dari pool belum-terlihat, tidak boleh dipakai dua kali, dan
 * jumlah per pemain tidak melebihi sisa batu yang wajar.
 */
export function analyzePredictions(opts: {
  pool: Tile[];
  predictions: Record<number, Tile[]>;
}): PredictionAnalysis {
  const { pool, predictions } = opts;
  const poolKeys = new Set(pool.map(tileKey));
  const counts = new Map<string, number>();
  const outsidePool: Tile[] = [];
  const perSeatCount = [0, 0, 0, 0];
  let totalPredicted = 0;

  for (const [seatStr, tiles] of Object.entries(predictions)) {
    const seat = Number(seatStr);
    perSeatCount[seat] = (perSeatCount[seat] ?? 0) + tiles.length;
    for (const t of tiles) {
      totalPredicted += 1;
      const k = tileKey(t);
      counts.set(k, (counts.get(k) ?? 0) + 1);
      if (!poolKeys.has(k)) outsidePool.push(normTile(t));
    }
  }

  const duplicates: Tile[] = [];
  for (const [k, n] of counts) {
    if (n > 1) {
      const [a, b] = k.split(":").map(Number);
      duplicates.push({ a: a!, b: b! });
    }
  }

  // Batu pool yang sudah tercakup minimal satu prediksi valid (di dalam pool).
  let covered = 0;
  for (const t of pool) {
    if (counts.has(tileKey(t))) covered += 1;
  }
  const unassigned = Math.max(0, pool.length - covered);
  const complete = pool.length > 0 && unassigned === 0 && duplicates.length === 0;

  const warnings: string[] = [];
  if (outsidePool.length) {
    warnings.push(
      `${outsidePool.length} prediksi bukan batu belum-terlihat (sudah terlihat di tangan Anda atau di meja): ${outsidePool
        .map(tileDigits)
        .join(", ")}.`,
    );
  }
  if (duplicates.length) {
    warnings.push(
      `Batu yang sama diprediksi lebih dari sekali: ${duplicates.map(tileDigits).join(", ")}.`,
    );
  }
  if (pool.length > 0 && unassigned > 0 && totalPredicted > 0) {
    warnings.push(`Masih ada ${unassigned} batu belum-terlihat yang belum Anda prediksikan.`);
  }

  return {
    perSeatCount,
    duplicates,
    outsidePool,
    unassigned,
    totalPredicted,
    complete,
    warnings,
  };
}
