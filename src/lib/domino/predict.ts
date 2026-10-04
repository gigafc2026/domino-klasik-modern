// Menu Prediksi — mesin penalaran untuk memperkirakan batu yang dipegang lawan.
//
// Pemain memasukkan batu miliknya, lalu mencatat langkah-langkah di meja:
//  - "buang": siapa membuang batu apa (untuk hitung kartu & baca pola), dan
//  - "pas": siapa lewat saat ujung meja menunjukkan angka berapa (info paling
//    berharga — mengeliminasi seluruh batu berangka ujung tsb dari pemain itu).
//
// Logika yang dipakai (aturan orado/gaple):
//  1. Eliminasi angka: tiap angka 0–6 muncul 7× dalam set 28 batu. Sisa angka di
//     luar = 7 − (angka yang terlihat di tangan kita + di meja).
//  2. "Pas": lawan yang pas saat ujung = {x,y} tidak memegang batu berangka x
//     maupun y → semua batu berangka itu dicoret dari kemungkinan miliknya.
//  3. Dominasi balak: balak n-n yang belum keluar padahal angka n sudah sering
//     terlihat → peluang besar ditahan pemain yang memegang angka n.
//  4. Pola serangan: angka yang paling sering dibuang seorang pemain → tanda ia
//     memegang banyak angka tsb.
import { FULL_SET, type Tile } from "./engine";

/** Mode meja: "single" = 1v3 (4 pemain bebas), "ganda" = 2v2 (berpasangan). */
export type PredictMode = "single" | "ganda";

/** Tiap pemain mulai dengan 7 batu. */
export const TILES_PER_PLAYER = 7;
/** Tiap angka 0–6 muncul sebanyak 7 kali dalam satu set 28 batu. */
export const APPEARANCES_PER_NUMBER = 7;
export const NUMBERS = [0, 1, 2, 3, 4, 5, 6] as const;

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
 * `12` = batu 1:2, `21` juga dibaca sebagai 1:2. Spasi/koma diabaikan.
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

/** Parse angka ujung meja (2 angka, mis. `46` = ujung 4 dan 6). */
export function parseEndsInput(input: string): { ends: [number, number] | null; error: string | null } {
  const digits = input.replace(/\D+/g, "");
  if (digits.length === 0) return { ends: null, error: null };
  if (digits.length !== 2) {
    return { ends: null, error: "Isi 2 angka ujung meja (contoh 46, atau 44 bila sama)." };
  }
  const a = Number(digits[0]);
  const b = Number(digits[1]);
  if (a > 6 || b > 6) return { ends: null, error: "Angka ujung hanya 0–6." };
  return { ends: [a, b], error: null };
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
 * Batu yang belum terlihat = seluruh set (28) dikurangi batu kita dan batu
 * yang sudah turun ke meja. Hanya batu inilah yang mungkin dipegang pemain lain.
 */
export function unseenPool(own: Tile[], played: Tile[]): Tile[] {
  const known = new Set<string>([...own, ...played].map(tileKey));
  return FULL_SET.filter((t) => !known.has(tileKey(t)));
}

// ── Kursi pemain ────────────────────────────────────────────────────────────

export type SeatRole = "you" | "partner" | "opponent";
export type Seat = { idx: number; label: string; role: SeatRole };

const SEAT_LABELS = ["Bawah (Anda)", "Kanan", "Atas", "Kiri"];

/** Kursi pemain lain yang diprediksi (selain kursi Anda = 0). */
export function seatsForMode(mode: PredictMode): Seat[] {
  return [1, 2, 3].map((idx) => {
    const role: SeatRole = mode === "ganda" && idx === 2 ? "partner" : "opponent";
    return { idx, label: SEAT_LABELS[idx]!, role };
  });
}

// ── Log langkah di meja ─────────────────────────────────────────────────────

export type LogEntry =
  | { kind: "play"; slot: number; tile: Tile }
  | { kind: "pass"; slot: number; ends: [number, number] };

/**
 * Sisa batu di tangan Anda setelah beberapa batu Anda sendiri ikut dibuang
 * (kursi 0). Simulasi tetap akurat seiring permainan berjalan, sehingga
 * perkiraan batu lawan makin mendekati kenyataan.
 */
export function remainingOwn(own: Tile[], log: LogEntry[]): Tile[] {
  const playedKeys = new Set(
    log.filter((e) => e.kind === "play" && e.slot === 0).map((e) => tileKey((e as { tile: Tile }).tile)),
  );
  return own.filter((t) => !playedKeys.has(tileKey(t)));
}

// ── Laporan penalaran ───────────────────────────────────────────────────────

export type NumberStat = {
  n: number;
  /** berapa kali angka n terlihat (tangan kita + meja) */
  seen: number;
  /** berapa batu berangka n yang masih di luar (dipegang pemain lain) */
  remaining: number;
};

export type NoteKind = "eliminasi" | "pas" | "balak" | "pola" | "umum";
export type Note = { kind: NoteKind; text: string };

export type SeatReport = {
  idx: number;
  label: string;
  role: SeatRole;
  playedTiles: Tile[];
  playedCount: number;
  /** sisa batu yang dipegang = 7 − batu yang sudah ia buang */
  remainingCount: number;
  /** frekuensi angka yang ia buang (index = angka 0–6) — untuk baca pola */
  pattern: number[];
  /** semua batu pool yang MASIH MUNGKIN ia pegang (setelah eliminasi "pas") */
  candidates: Tile[];
  /** batu pool yang tercoret karena pemain ini pernah pas di angka tsb */
  eliminated: Tile[];
  /** tebakan terurut (hasil alokasi global; panjang ≤ remainingCount) */
  predicted: Tile[];
  /** true bila kandidat lebih sedikit dari sisa batu wajib (input tidak konsisten) */
  inconsistent: boolean;
};

export type BalakStat = {
  n: number;
  tile: Tile;
  /** sudah keluar ke meja (terlihat) */
  out: boolean;
  /** berapa kali angka n terlihat */
  seen: number;
  /** kursi-kursi yang masih mungkin memegang balak ini */
  possibleHolders: number[];
};

export type PredictionReport = {
  pool: Tile[];
  numbers: NumberStat[];
  seats: SeatReport[];
  balaks: BalakStat[];
  /** batu pool yang belum dialokasikan ke pemain mana pun */
  unassigned: Tile[];
  notes: Note[];
};

/**
 * Susun laporan prediksi dari batu sendiri + log langkah.
 * Murni perhitungan, tanpa efek samping, agar mudah diuji.
 */
export function buildReport(opts: {
  mode: PredictMode;
  own: Tile[];
  log: LogEntry[];
}): PredictionReport {
  const { mode, own: ownInitial, log } = opts;
  const seats = seatsForMode(mode);
  // Batu yang sudah turun ke meja — termasuk batu yang Anda sendiri buang.
  const played = log.filter((e): e is { kind: "play"; slot: number; tile: Tile } => e.kind === "play").map((e) => e.tile);
  // Sisa batu di tangan Anda (batu Anda yang sudah dibuang tidak lagi di tangan).
  const own = remainingOwn(ownInitial, log);
  const pool = unseenPool(own, played);
  const poolKeys = new Set(pool.map(tileKey));

  // 1. Eliminasi angka — hitung batu yang terlihat. Tiap angka 0–6 muncul pada
  //    7 batu, jadi sebuah batu menambah 1 untuk tiap angka yang dibawanya
  //    (balak 5-5 menambah 1 untuk angka 5, bukan 2).
  const bumpNumber = (arr: number[], t: Tile) => {
    arr[t.a] = (arr[t.a] ?? 0) + 1;
    if (t.b !== t.a) arr[t.b] = (arr[t.b] ?? 0) + 1;
  };
  const seenCount = [0, 0, 0, 0, 0, 0, 0];
  for (const t of [...own, ...played]) bumpNumber(seenCount, t);
  const numbers: NumberStat[] = NUMBERS.map((n) => ({
    n,
    seen: seenCount[n] ?? 0,
    remaining: Math.max(0, APPEARANCES_PER_NUMBER - (seenCount[n] ?? 0)),
  }));

  // 2. "Pas" — coret batu berangka ujung dari pemain yang pas.
  const passEndsBySeat: Record<number, [number, number][]> = {};
  const playedBySeat: Record<number, Tile[]> = {};
  const patternBySeat: Record<number, number[]> = {};
  for (const seat of seats) {
    passEndsBySeat[seat.idx] = [];
    playedBySeat[seat.idx] = [];
    patternBySeat[seat.idx] = [0, 0, 0, 0, 0, 0, 0];
  }
  for (const e of log) {
    if (e.kind === "play") {
      (playedBySeat[e.slot] ??= []).push(e.tile);
      const pat = (patternBySeat[e.slot] ??= [0, 0, 0, 0, 0, 0, 0]);
      pat[e.tile.a] = (pat[e.tile.a] ?? 0) + 1;
      if (e.tile.b !== e.tile.a) pat[e.tile.b] = (pat[e.tile.b] ?? 0) + 1;
    } else {
      (passEndsBySeat[e.slot] ??= []).push(e.ends);
    }
  }

  // 5. Batu penyeimbang: saat pemain membuang batu yang membuat KEDUA ujung meja
  //    bernilai sama (mis. ujung meja {2,6} lalu ia membuang 6:2 sehingga kedua
  //    ujung menjadi 6), pemain itu cenderung masih memegang batu berangka ujung
  //    tsb. Kita runut ujung meja sepanjang log (memakai info "pas" sebagai acuan
  //    dan menyimpulkan sisi permainan dari langkah sesudahnya bila memungkinkan).
  type EqualizeEvent = { seat: number; tile: Tile; ends: number[] };
  const equalizeEvents: EqualizeEvent[] = [];
  {
    let tableEnds: [number, number] | null = null;
    for (let i = 0; i < log.length; i++) {
      const e = log[i]!;
      if (e.kind === "pass") {
        tableEnds = e.ends;
        continue;
      }
      const t = normTile(e.tile);
      if (!tableEnds) {
        // Batu pertama yang dicatat membentuk meja.
        tableEnds = [t.a, t.b];
        continue;
      }
      const [x, y]: [number, number] = tableEnds;
      const fitsX = t.a === x || t.b === x;
      const fitsY = t.a === y || t.b === y;
      if (!fitsX && !fitsY) {
        // Tidak cocok dengan ujung mana pun — resync dari batu ini.
        tableEnds = [t.a, t.b];
        continue;
      }
      if (t.a === t.b) continue; // balak tidak mengubah ujung meja
      if (fitsX && fitsY && x !== y) {
        // Menjembatani kedua ujung yang berbeda → ujung berikutnya jadi sama.
        // Ujung baru bisa x atau y tergantung sisi yang dimainkan; persempit
        // dengan langkah berikutnya (pas yang sudah sama, atau batu berikutnya).
        let cands: number[] = [x, y];
        const next = i + 1 < log.length ? log[i + 1]! : null;
        if (next && next.kind === "pass") {
          if (next.ends[0] === next.ends[1]) cands = [next.ends[0]!];
        } else if (next) {
          const u = normTile(next.tile);
          const filtered = cands.filter((n) => u.a === n || u.b === n);
          if (filtered.length) cands = filtered;
        }
        equalizeEvents.push({ seat: e.slot, tile: t, ends: cands });
        tableEnds = [cands[0]!, cands[0]!];
      } else if (fitsX && fitsY && x === y) {
        // Kedua ujung sudah sama; membuang {x,z} mengubah ujung menjadi z.
        const other = t.a === x ? t.b : t.a;
        tableEnds = [x, other];
      } else if (fitsX) {
        const other = t.a === x ? t.b : t.a;
        tableEnds = [other, y];
      } else {
        const other = t.a === y ? t.b : t.a;
        tableEnds = [x, other];
      }
    }
  }
  // Hitung berapa kali tiap kursi "menyeimbangkan" ujung ke sebuah angka.
  const equalizeBoostBySeat: Record<number, number[]> = {};
  for (const ev of equalizeEvents) {
    const arr = (equalizeBoostBySeat[ev.seat] ??= [0, 0, 0, 0, 0, 0, 0]);
    for (const n of ev.ends) arr[n] = (arr[n] ?? 0) + 1;
  }

  const eliminatedKeysBySeat: Record<number, Set<string>> = {};
  for (const seat of seats) {
    const banned = new Set<number>();
    for (const [x, y] of passEndsBySeat[seat.idx] ?? []) {
      banned.add(x);
      banned.add(y);
    }
    const elim = new Set<string>();
    for (const t of pool) {
      if (banned.has(t.a) || banned.has(t.b)) elim.add(tileKey(t));
    }
    eliminatedKeysBySeat[seat.idx] = elim;
  }

  // Pemain mana saja yang masih mungkin memegang sebuah angka (setelah eliminasi).
  const canHoldNumber: Record<number, number[]> = {};
  for (const n of NUMBERS) {
    canHoldNumber[n] = seats
      .filter((seat) =>
        pool.some((t) => (t.a === n || t.b === n) && !eliminatedKeysBySeat[seat.idx]!.has(tileKey(t))),
      )
      .map((s) => s.idx);
  }

  // 4. Pola serangan: angka yang paling sering dibuang tiap pemain.
  const playerTopNumber = (idx: number): number | null => {
    const pat = patternBySeat[idx] ?? [];
    let best: number | null = null;
    let bestCount = 0;
    for (const n of NUMBERS) {
      if ((pat[n] ?? 0) > bestCount) {
        bestCount = pat[n]!;
        best = n;
      }
    }
    return bestCount >= 2 ? best : null; // minimal 2× agar bukan kebetulan
  };

  const notes: Note[] = [];

  // 3. Dominasi balak.
  const balaks: BalakStat[] = NUMBERS.map((n) => {
    const tile: Tile = { a: n, b: n };
    const out = !poolKeys.has(tileKey(tile));
    return {
      n,
      tile,
      out,
      seen: seenCount[n] ?? 0,
      possibleHolders: out ? [] : canHoldNumber[n] ?? [],
    };
  });

  // Kecenderungan "turunkan balak lebih dahulu": pemain yang memegang balak n-n
  // DAN masih punya opsi batu sejenis (berangka n) lain — contoh pegang 6:6 dan
  // 6:4 — cenderung membuang balaknya lebih dulu. Hitung berapa opsi sejenis yang
  // masih bisa dipegang tiap kursi (di luar balaknya sendiri).
  const sameNumberOptionsBySeat: Record<number, number[]> = {};
  for (const seat of seats) {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    for (const t of pool) {
      if (t.a === t.b) continue; // balak sendiri bukan "batu sejenis"
      if (eliminatedKeysBySeat[seat.idx]!.has(tileKey(t))) continue;
      counts[t.a] = (counts[t.a] ?? 0) + 1;
      counts[t.b] = (counts[t.b] ?? 0) + 1;
    }
    sameNumberOptionsBySeat[seat.idx] = counts;
  }

  // Apakah kursi ini masih mungkin memegang balak n-n (ada di pool & tidak
  // tereliminasi oleh catatan "pas"-nya)?
  const canHoldBalak = (seatIdx: number, n: number): boolean => {
    const key = tileKey({ a: n, b: n });
    return poolKeys.has(key) && !eliminatedKeysBySeat[seatIdx]!.has(key);
  };

  // Skor alokasi global: prioritas balak, pola angka, dan angka yang hanya bisa
  // dipegang satu pemain.
  const scoreFor = (seatIdx: number, t: Tile): number => {
    if (eliminatedKeysBySeat[seatIdx]!.has(tileKey(t))) return Number.NEGATIVE_INFINITY;
    let score = 0;
    if (t.a === t.b) {
      score += 100 + (seenCount[t.a]! >= 5 ? 50 : seenCount[t.a]! * 4);
      // Punya balak + batu sejenis lain → balak diprioritaskan keluar lebih dulu,
      // jadi skornya naik makin banyak opsi sejenis yang masih bisa dipegang.
      const sameOpts = sameNumberOptionsBySeat[seatIdx]?.[t.a] ?? 0;
      score += Math.min(sameOpts, 4) * 20;
    } else {
      // Batu sejenis dengan balak yang mungkin ia pegang → kelompok kedua:
      // balak keluar duluan, batu sejenis (mis. 6:4 saat pegang 6:6) menyusul.
      if (canHoldBalak(seatIdx, t.a) || canHoldBalak(seatIdx, t.b)) score += 10;
    }
    const pat = patternBySeat[seatIdx] ?? [];
    score += ((pat[t.a] ?? 0) + (pat[t.b] ?? 0)) * 12;
    // Angka yang hanya mungkin dipegang pemain ini → sinyal kuat.
    score += (canHoldNumber[t.a]?.length === 1 ? 25 : 0);
    score += (canHoldNumber[t.b]?.length === 1 ? 25 : 0);
    // Seri (angka) yang sisanya tipis lebih mungkin ditahan.
    score += Math.max(0, 3 - (numbers[t.a]?.remaining ?? 0)) * 3;
    score += Math.max(0, 3 - (numbers[t.b]?.remaining ?? 0)) * 3;
    // Efek batu penyeimbang: pemain yang membuat kedua ujung meja sama
    // cenderung masih memegang batu berangka ujung tsb.
    const eqBoost = equalizeBoostBySeat[seatIdx];
    if (eqBoost) {
      if (eqBoost[t.a]) score += eqBoost[t.a]! * 30;
      if (t.b !== t.a && eqBoost[t.b]) score += eqBoost[t.b]! * 30;
    }
    return score;
  };

  const remainingCountBySeat: Record<number, number> = {};
  for (const seat of seats)
    remainingCountBySeat[seat.idx] = Math.max(0, TILES_PER_PLAYER - (playedBySeat[seat.idx] ?? []).length);

  // Alokasi: dahulukan batu yang pilihannya paling sedikit (paling terbatas —
  // mis. batu yang hanya mungkin dipegang satu pemain), lalu skor tertinggi.
  type Plan = { tile: Tile; options: { seat: number; score: number }[] };
  const plans: Plan[] = [];
  for (const t of pool) {
    const options = seats
      .map((s) => ({ seat: s.idx, score: scoreFor(s.idx, t) }))
      .filter((o) => Number.isFinite(o.score))
      .sort((a, b) => b.score - a.score);
    if (options.length) plans.push({ tile: t, options });
  }
  plans.sort(
    (a, b) =>
      a.options.length - b.options.length ||
      b.options[0]!.score - a.options[0]!.score ||
      tileKey(a.tile).localeCompare(tileKey(b.tile)),
  );

  const capacity: Record<number, number> = { ...remainingCountBySeat };
  const assigned = new Set<string>();
  const predictedBySeat: Record<number, Tile[]> = {};
  for (const seat of seats) predictedBySeat[seat.idx] = [];
  for (const plan of plans) {
    const pick = plan.options.find((o) => (capacity[o.seat] ?? 0) > 0);
    if (!pick) continue;
    capacity[pick.seat] = (capacity[pick.seat] ?? 0) - 1;
    assigned.add(tileKey(plan.tile));
    predictedBySeat[pick.seat]!.push(plan.tile);
  }
  // Urutkan tebakan tiap pemain dari skor tertinggi (prioritas).
  for (const seat of seats) {
    predictedBySeat[seat.idx]!.sort(
      (x, y) => scoreFor(seat.idx, y) - scoreFor(seat.idx, x) || tileKey(x).localeCompare(tileKey(y)),
    );
  }

  const seatReports: SeatReport[] = seats.map((seat) => {
    const eliminated = pool.filter((t) => eliminatedKeysBySeat[seat.idx]!.has(tileKey(t)));
    const candidates = pool.filter((t) => !eliminatedKeysBySeat[seat.idx]!.has(tileKey(t)));
    const remainingCount = remainingCountBySeat[seat.idx]!;
    return {
      idx: seat.idx,
      label: seat.label,
      role: seat.role,
      playedTiles: playedBySeat[seat.idx] ?? [],
      playedCount: (playedBySeat[seat.idx] ?? []).length,
      remainingCount,
      pattern: patternBySeat[seat.idx] ?? [0, 0, 0, 0, 0, 0, 0],
      candidates,
      eliminated,
      predicted: predictedBySeat[seat.idx]!,
      inconsistent: candidates.length < remainingCount,
    };
  });

  const unassigned = pool.filter((t) => !assigned.has(tileKey(t)));

  // ── Catatan penalaran (bahasa manusia) ──
  const ownNumberCount = (n: number) => own.filter((t) => t.a === n || t.b === n).length;
  for (const stat of numbers) {
    if (stat.remaining > 0 && stat.seen > 0) {
      notes.push({
        kind: "eliminasi",
        text: `Angka ${stat.n}: terlihat ${stat.seen}/7 (termasuk ${ownNumberCount(stat.n)} di tangan Anda) → sisa ${stat.remaining} batu berangka ${stat.n} di luar.`,
      });
    }
  }
  for (const seat of seatReports) {
    const passes = passEndsBySeat[seat.idx] ?? [];
    if (passes.length && seat.eliminated.length) {
      const endsLabel = passes.map(([x, y]) => (x === y ? `${x}` : `${x} & ${y}`)).join(", ");
      notes.push({
        kind: "pas",
        text: `${seat.label} pas saat ujung ${endsLabel} → ${seat.eliminated.length} batu berangka itu dicoret dari kemungkinan miliknya.`,
      });
    }
    const top = playerTopNumber(seat.idx);
    if (top !== null) {
      notes.push({
        kind: "pola",
        text: `${seat.label} sering membuang angka ${top} (${seat.pattern[top]}×) → kemungkinan memegang sisa angka ${top}.`,
      });
    }
    if (seat.playedCount > TILES_PER_PLAYER) {
      notes.push({
        kind: "umum",
        text: `${seat.label} tercatat membuang ${seat.playedCount} batu (lebih dari 7) — periksa kembali catatan langkah.`,
      });
    }
    if (seat.inconsistent) {
      notes.push({
        kind: "umum",
        text: `${seat.label} wajib sisa ${seat.remainingCount} batu, tetapi hanya ${seat.candidates.length} kemungkinan — periksa lagi batu yang dicatat.`,
      });
    }
  }
  // Batu penyeimbang — pemain yang menyamakan kedua ujung meja.
  for (const ev of equalizeEvents) {
    if (ev.seat === 0) continue; // batu Anda sendiri, bukan tebakan
    const label = SEAT_LABELS[ev.seat] ?? `Kursi ${ev.seat}`;
    const endsLabel = ev.ends.join(" atau ");
    notes.push({
      kind: "pola",
      text: `${label} membuang ${tileDigits(ev.tile)} hingga kedua ujung meja menjadi sama (${endsLabel}) → kemungkinan besar masih memegang minimal 1 batu berangka ${endsLabel}.`,
    });
  }
  for (const b of balaks) {
    if (!b.out && b.seen >= 4) {
      const holders = b.possibleHolders.map((i) => SEAT_LABELS[i]).join(", ");
      notes.push({
        kind: "balak",
        text: `Balak ${b.n}-${b.n} belum keluar padahal angka ${b.n} sudah terlihat ${b.seen}× → kemungkinan besar ditahan ${holders || "pemain lain"}.`,
      });
    }
  }
  // Kecenderungan menurunkan balak lebih dulu bila masih ada batu sejenis.
  for (const seat of seatReports) {
    for (const t of seat.predicted) {
      if (t.a !== t.b) continue;
      const sameOthers = seat.candidates.filter(
        (c) => c.a !== c.b && (c.a === t.a || c.b === t.a),
      );
      if (sameOthers.length > 0) {
        notes.push({
          kind: "balak",
          text: `${seat.label} diprediksi memegang balak ${t.a}-${t.a} dengan ${sameOthers.length} opsi batu sejenis berangka ${t.a} (mis. ${tileDigits(sameOthers[0]!)}) → cenderung menurunkan balak lebih dahulu, batu sejenis menyusul setelahnya.`,
        });
      }
    }
  }
  for (const n of NUMBERS) {
    const holders = canHoldNumber[n] ?? [];
    const remaining = numbers[n]?.remaining ?? 0;
    if (remaining > 0 && holders.length === 1) {
      notes.push({
        kind: "umum",
        text: `Sisa ${remaining} batu berangka ${n} hanya mungkin dipegang ${SEAT_LABELS[holders[0]!]}.`,
      });
    }
  }

  return { pool, numbers, seats: seatReports, balaks, unassigned, notes };
}
