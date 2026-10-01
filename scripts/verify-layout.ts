// Cek aturan layout ular BoardView (koordinat dunia: origin (0,0) = pusat kontainer = balak pembuka):
// - balak pembuka tepat di tengah (pusat dunia 0,0) dan TEGAK
// - baris pertama: balak + maks 4 kiri + 4 kanan, mendatar, sedikit di bawah garis tengah (y pusat = +U/2)
// - batu ke-5 sisi kanan: TEGAK & belok ATAS (pusat y < 0)
// - batu ke-5 sisi kiri : TEGAK & belok BAWAH (pusat y > 0)
// - baris kedua kanan mengalir ke KIRI; baris kedua kiri mengalir ke KANAN
import { layoutBoard } from "../src/lib/domino/BoardView";
import type { BoardState } from "../src/lib/domino/engine";

const U = 40;

function fakeBoard(nLeft: number, nRight: number): BoardState {
  const left: { a: number; b: number }[] = [];
  const right: { a: number; b: number }[] = [];
  // right[0] = balak pembuka (0-0); sisanya batu biasa (tanpa balak tak sengaja)
  right.push({ a: 0, b: 0 });
  for (let i = 1; i < nRight; i++) right.push({ a: 6 - ((i % 5) + 1), b: 6 });
  for (let i = 0; i < nLeft; i++) left.push({ a: 6, b: 6 - ((i % 5) + 1) });
  return { left, right };
}

let failures = 0;

const cases: [number, number][] = [
  [0, 1], [0, 4], [0, 5], [0, 6], [0, 9],
  [1, 1], [4, 4], [5, 5], [6, 6], [9, 9],
];

for (const [nl, nr] of cases) {
  const { places, chain } = layoutBoard(fakeBoard(nl, nr));
  const c = nl; // indeks balak pembuka dalam chain
  const label = `${nl}L/${nr}R`;
  const cx = (i: number) => places[i].x + places[i].w / 2;
  const cy = (i: number) => places[i].y + places[i].h / 2;

  // Balak tepat di pusat dunia SUMBU RANTAI (y = U/2), x = 0, dan TEGAK
  if (Math.abs(cx(c)) > 0.01 || Math.abs(cy(c) - U / 2) > 0.01) {
    console.log(`GAGAL [${label}]: balak tidak di pusat (cx=${cx(c)}, cy=${cy(c)})`);
    failures++;
  }
  if (!places[c].vertical) {
    console.log(`GAGAL [${label}]: balak pembuka tidak tegak`);
    failures++;
  }

  // Baris tengah: 4 batu tiap sisi, mendatar, pusat y = +U/2 (di bawah garis tengah)
  const inMidRow = (i: number) => !places[i].vertical && Math.abs(cy(i) - U / 2) < 0.01;
  for (let k = 1; k <= Math.min(4, nr - 1); k++) {
    const i = c + k;
    if (!inMidRow(i)) {
      console.log(`GAGAL [${label}]: batu kanan ke-${k} (idx ${i}) harus di baris tengah & mendatar`);
      failures++;
    }
  }
  for (let j = 1; j <= Math.min(4, nl); j++) {
    const i = c - j;
    if (!inMidRow(i)) {
      console.log(`GAGAL [${label}]: batu kiri ke-${j} (idx ${i}) harus di baris tengah & mendatar`);
      failures++;
    }
  }

  // Belokan ke-5: TEGAK menyilang sumbu rantai (pusat y = U/2, seperti balak);
  // arah belok dibuktikan batu ke-6: kanan harus di ATAS sumbu, kiri di BAWAH sumbu.
  if (nr - 1 >= 5) {
    const i = c + 5;
    if (!(places[i].vertical && Math.abs(cy(i) - U / 2) < 0.01)) {
      console.log(`GAGAL [${label}]: batu ke-5 kanan harus TEGAK menyilang sumbu (cy=${cy(i)})`);
      failures++;
    }
  }
  if (nl >= 5) {
    const i = c - 5;
    if (!(places[i].vertical && Math.abs(cy(i) - U / 2) < 0.01)) {
      console.log(`GAGAL [${label}]: batu ke-5 kiri harus TEGAK menyilang sumbu (cy=${cy(i)})`);
      failures++;
    }
  }
  if (nr - 1 >= 6) {
    const i = c + 6;
    if (!(places[i].vertical && cy(i) < U / 2 - 0.01)) {
      console.log(`GAGAL [${label}]: batu ke-6 kanan harus TEGAK di ATAS sumbu (belok ATAS) (cy=${cy(i)})`);
      failures++;
    }
  }
  if (nl >= 6) {
    const i = c - 6;
    if (!(places[i].vertical && cy(i) > U / 2 + 0.01)) {
      console.log(`GAGAL [${label}]: batu ke-6 kiri harus TEGAK di BAWAH sumbu (belok BAWAH) (cy=${cy(i)})`);
      failures++;
    }
  }
  // Batu ke-6 belokan: tetap di kolom belok (x sama dengan ke-5)
  if (nr - 1 >= 6) {
    if (Math.abs(cx(c + 6) - cx(c + 5)) > 0.01) {
      console.log(`GAGAL [${label}]: batu ke-6 kanan harus satu kolom dengan ke-5`);
      failures++;
    }
  }
  if (nl >= 6) {
    if (Math.abs(cx(c - 6) - cx(c - 5)) > 0.01) {
      console.log(`GAGAL [${label}]: batu ke-6 kiri harus satu kolom dengan ke-5`);
      failures++;
    }
  }
  // Baris kedua: kanan (idx c+7 vs c+8) mengalir KIRI → x menurun; kiri (c-7 vs c-8) mengalir KANAN → x meningkat
  if (nr - 1 >= 8) {
    if (!(cx(c + 8) < cx(c + 7) - 0.01)) {
      console.log(`GAGAL [${label}]: baris kedua kanan harus mengalir ke KIRI (${cx(c + 7)} → ${cx(c + 8)})`);
      failures++;
    }
  }
  if (nl >= 8) {
    if (!(cx(c - 8) > cx(c - 7) + 0.01)) {
      console.log(`GAGAL [${label}]: baris kedua kiri harus mengalir ke KANAN (${cx(c - 7)} → ${cx(c - 8)})`);
      failures++;
    }
  }
  void chain;
}

console.log(failures === 0 ? "OK: aturan layout ular terpenuhi di semua kasus." : `${failures} pelanggaran layout.`);
process.exit(failures === 0 ? 0 : 1);
