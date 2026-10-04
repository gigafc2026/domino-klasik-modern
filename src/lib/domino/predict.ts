// Menu Prediksi — bantu pemain memperkirakan batu yang dipegang pemain lain.
//
// Alur sesuai kebutuhan:
//  1. Pemain memasukkan 7 batu miliknya, lalu menekan "Prediksi".
//  2. Pemain mencatat batu yang sudah dikeluarkan pemain lain, LANGKAH DEMI
//     LANGKAH (tiap langkah = satu kursi + satu batu).
//  3. Pada tiap langkah, kolom prediksi tiap pemain diperbarui: batu apa saja
//     yang masih MUNGKIN dipegang pemain itu (bukan satu kolom gabungan).
//
// Aturan orado/gaple dari engine aplikasi:
//  - Satu set = 28 batu (FULL_SET: semua pasangan a:b dengan 0 ≤ a ≤ b ≤ 6).
//  - Tiap pemain memegang 7 batu; batu yang sudah turun ke meja terlihat semua.
//  - Sisa batu tiap pemain = 7 − jumlah batu yang sudah ia keluarkan.
//  - Batu belum terlihat = 28 − (batu kita) − (batu yang turun) → inilah yang
//    mungkin dipegang pemain lain.
import { FULL_SET, type Tile } from "./engine";

/** Mode meja: "single" = 1v3 (4 pemain bebas), "ganda" = 2v2 (berpasangan). */
export type PredictMode = "single" | "ganda";

/** Tiap pemain mulai dengan 7 batu. */
export const TILES_PER_PLAYER = 7;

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

/** Kursi pemain lain yang harus diprediksi (selain kursi Anda = 0). */
export function seatsForMode(mode: PredictMode): Seat[] {
  return [1, 2, 3].map((idx) => {
    // 2v2: tim 0 = kursi 0 & 2 → kursi 2 adalah partner; kursi 1 & 3 lawan.
    // 1v3: tidak ada partner, semua kursi lain lawan.
    const role: SeatRole = mode === "ganda" && idx === 2 ? "partner" : "opponent";
    return { idx, label: SEAT_LABELS[idx]!, role };
  });
}

// ── Log langkah batu yang dikeluarkan pemain lain ───────────────────────────

/** Satu langkah: batu yang dikeluarkan oleh seorang pemain (berdasarkan kursinya). */
export type PlayedStep = { slot: number; tile: Tile };

/** Jumlah batu yang sudah dikeluarkan tiap kursi (index = seat idx). */
export function playedCounts(steps: PlayedStep[]): number[] {
  const counts = [0, 0, 0, 0];
  for (const s of steps) counts[s.slot] = (counts[s.slot] ?? 0) + 1;
  return counts;
}

// ── Prediksi per pemain ─────────────────────────────────────────────────────

export type SeatPrediction = {
  idx: number;
  label: string;
  role: SeatRole;
  /** batu tebakan yang diketik pemain (dinormalkan & tanpa duplikat) */
  predicted: Tile[];
  /** batu tebakan yang masih mungkin (ada di pool belum-terlihat) */
  valid: Tile[];
  /** batu tebakan yang sudah terlihat (sudah turun / milik kita) */
  conflicts: Tile[];
  /** batu tebakan yang sama juga ditebak untuk kursi lain */
  sharedWithOthers: Tile[];
  /** batu yang MASIH MUNGKIN dipegang kursi ini (pool minus tebakan kursi lain) */
  candidates: Tile[];
  /** sisa batu yang masih dipegang kursi ini = 7 − batu yang sudah ia keluarkan */
  remainingCount: number;
};

export type PredictionBoard = {
  seats: SeatPrediction[];
  /** batu belum terlihat (pool) */
  pool: Tile[];
  /** total batu belum-terlihat yang belum ditebak siapa pun */
  unassigned: Tile[];
  /** true bila seluruh pool sudah tertebak tepat sekali (tanpa bentrok) */
  complete: boolean;
};

/**
 * Susun papan prediksi per pemain. Setiap kolom berisi:
 *  - `predicted`: tebakan pemain untuk kursi itu,
 *  - `candidates`: batu yang masih mungkin dipegang kursi itu — pool belum
 *    terlihat dikurangi batu yang sudah ditebak untuk kursi LAIN (karena satu
 *    batu hanya bisa ada di satu tangan),
 *  - `remainingCount`: sisa batu yang pasti (7 − batu yang sudah ia keluarkan).
 */
export function buildPredictionBoard(opts: {
  mode: PredictMode;
  own: Tile[];
  steps: PlayedStep[];
  predictions: Record<number, Tile[]>;
}): PredictionBoard {
  const { mode, own, steps, predictions } = opts;
  const seats = seatsForMode(mode);
  const playedTiles = steps.map((s) => s.tile);
  const pool = unseenPool(own, playedTiles);
  const poolKeys = new Set(pool.map(tileKey));
  const counts = playedCounts(steps);

  // Kumpulan kunci yang ditebak untuk tiap kursi (untuk mendeteksi bentrok antar kolom).
  const keyedBySeat: Record<number, Set<string>> = {};
  for (const seat of seats) {
    keyedBySeat[seat.idx] = new Set((predictions[seat.idx] ?? []).map(tileKey));
  }

  const seatPreds: SeatPrediction[] = seats.map((seat) => {
    const predicted = dedupeTiles(predictions[seat.idx] ?? []);
    const valid = predicted.filter((t) => poolKeys.has(tileKey(t)));
    const conflicts = predicted.filter((t) => !poolKeys.has(tileKey(t)));
    const sharedWithOthers = predicted.filter((t) =>
      seats.some((other) => other.idx !== seat.idx && keyedBySeat[other.idx]!.has(tileKey(t))),
    );
    // Kandidat = pool dikurangi tebakan yang sudah dipakai untuk kursi lain.
    const candidates = pool.filter(
      (t) =>
        !seats.some(
          (other) => other.idx !== seat.idx && keyedBySeat[other.idx]!.has(tileKey(t)),
        ),
    );
    const remainingCount = Math.max(0, TILES_PER_PLAYER - (counts[seat.idx] ?? 0));
    return {
      idx: seat.idx,
      label: seat.label,
      role: seat.role,
      predicted,
      valid,
      conflicts,
      sharedWithOthers,
      candidates,
      remainingCount,
    };
  });

  // Batu pool yang belum ditebak tepat sekali.
  const claimed = new Set<string>();
  for (const seat of seatPreds) for (const t of seat.valid) claimed.add(tileKey(t));
  const unassigned = pool.filter((t) => !claimed.has(tileKey(t)));
  const hasDuplicates = seatPreds.some((s) => s.sharedWithOthers.length > 0);
  const complete = pool.length > 0 && unassigned.length === 0 && !hasDuplicates;

  return { seats: seatPreds, pool, unassigned, complete };
}
