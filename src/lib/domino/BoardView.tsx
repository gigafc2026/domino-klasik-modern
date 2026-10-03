import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { type BoardState, type Tile, isBalak } from "./engine";
import { DominoTile } from "./DominoTile";

/**
 * Layout ular (zig-zag) ala meja gaple sungguhan.
 *
 * Aturan penyusunan (permintaan desain):
 *  - Balak pembuka BERDIRI TEGAK tepat di tengah meja (titik (0,0) dunia).
 *  - Baris pertama (baris tengah) maksimal 9 batu = balak + 4 ke kanan + 4 ke kiri.
 *  - Batu ke-10 dari ujung KIRI  : belok TURUN maks 2 batu, lalu berbelok ke KANAN (baris bawah).
 *  - Batu ke-10 dari ujung KANAN : belok ATAS  maks 2 batu, lalu berbelok ke KIRI (baris atas).
 *  - Balak di baris pertama tampil tegak (menyilang garis); di baris kedua direbahkan
 *    mendatar searah aliran baris (termasuk balak urutan ke-7).
 *  - KHUSUS: balak yang jatuh tepat di posisi ke-4 dari balak pembuka (batu ke-10
 *    dari ujung kiri/kanan, yaitu batu pertama kolom belokan) diletakkan MENYAMPING
 *    (mendatar, 2U x U) agar tidak menyilang baris dan tidak menabrak kolom belokan.
 *
 * Koordinat dunia: x ke kanan, y ke bawah, satuan U = sisi pendek batu (40px).
 * Batu horizontal = 2U × U, batu tegak = U × 2U. Batu saling menempel ujung ke ujung.
 */
const U = 40;

// Ukuran panggung meja yang TETAP: cukup untuk ular penuh (baris tengah maks 9 batu
// + baris atas & bawah). Tinggi & lebar panggung tidak boleh berubah saat batu
// ditambah, agar beludru meja tidak "melebar" naik-turun di awal permainan.
const STAGE_W = 10 * U + 60;
// Tinggi panggung dirapatkan (dulu 7U+60) supaya batu di meja bisa tampil LEBIH BESAR
// di layar pendek/HP lanskap: konten nyata hanya setinggi 6U, sisa 60px dulu cuma margin
// kosong. Sisa margin 20px tetap cukup untuk zona drop ujung atas/bawah.
const STAGE_H = 7 * U + 20;

type Place = {
  x: number; // kiri kotak batu (dunia)
  y: number; // atas kotak batu (dunia)
  w: number;
  h: number;
  vertical: boolean;
  /** true bila orientasi pip perlu dibalik agar ujung penghubung menghadap batu sebelumnya */
  swap: boolean;
};

function layoutSnake(board: BoardState): { places: Place[]; chain: Tile[] } {
  const chain = [...board.left, ...board.right];
  const places: Place[] = new Array(chain.length);
  const c = board.left.length; // indeks balak pembuka

  // Balak pembuka: tegak, tepat di tengah (0,0) — menyilang garis tengah.
  places[c] = { x: -U / 2, y: -U / 2, w: U, h: 2 * U, vertical: true, swap: false };

  // ── Sisi kanan: maju ke kanan di baris tengah, lalu belok ATAS, lalu ke KIRI ──
  let xr = U / 2; // tepi kanan batu terakhir
  let bendRightLeft = 0; // tepi kiri kolom belok kanan
  for (let k = 1; k < board.right.length; k++) {
    const i = c + k;
    if (k <= 4) {
      // Balak ke-4 dari balak pembuka (batu ke-10 dari ujung kanan) direbahkan
      // MENYAMPING: kalau dibiarkan tegak, badannya (U x 2U) menabrak kolom belokan
      // yang naik dari titik ini. Mendatar 2U x U menutup baris dengan rapi.
      if (isBalak(chain[i]) && k === 4) {
        places[i] = { x: xr, y: 0, w: 2 * U, h: U, vertical: false, swap: false };
        xr += 2 * U;
      } else if (isBalak(chain[i])) {
        places[i] = { x: xr, y: -U / 2, w: U, h: 2 * U, vertical: true, swap: false };
        xr += U;
      } else {
        places[i] = { x: xr, y: 0, w: 2 * U, h: U, vertical: false, swap: false };
        xr += 2 * U;
      }
    } else if (k === 5) {
      // batu ke-10 dari ujung kanan: belok ke atas (tegak, menyilang garis)
      bendRightLeft = xr;
      places[i] = { x: xr, y: -U / 2, w: U, h: 2 * U, vertical: true, swap: true };
    } else if (k === 6) {
      // batu belok ke-2: tegak di atas kolom belok
      places[i] = { x: bendRightLeft, y: -5 * (U / 2), w: U, h: 2 * U, vertical: true, swap: true };
    } else {
      // baris atas mengalir ke KIRI — semua batu (termasuk balak) direbahkan mendatar
      const idx = k - 7;
      places[i] = {
        x: bendRightLeft - 2 * U - idx * 2 * U,
        y: -2 * U,
        w: 2 * U,
        h: U,
        vertical: false,
        swap: true,
      };
    }
  }

  // ── Sisi kiri: maju ke kiri di baris tengah, lalu belok TURUN, lalu ke KANAN ──
  let xl = -U / 2; // tepi kiri batu terakhir
  let bendLeftLeft = 0; // tepi kiri kolom belok kiri
  for (let j = 1; j <= board.left.length; j++) {
    const i = c - j;
    if (j <= 4) {
      // Cermin sisi kanan: balak ke-4 dari balak pembuka (batu ke-10 dari ujung
      // kiri) direbahkan MENYAMPING agar tidak menabrak kolom belokan yang turun.
      if (isBalak(chain[i]) && j === 4) {
        places[i] = { x: xl - 2 * U, y: 0, w: 2 * U, h: U, vertical: false, swap: false };
        xl -= 2 * U;
      } else if (isBalak(chain[i])) {
        places[i] = { x: xl - U, y: -U / 2, w: U, h: 2 * U, vertical: true, swap: false };
        xl -= U;
      } else {
        places[i] = { x: xl - 2 * U, y: 0, w: 2 * U, h: U, vertical: false, swap: false };
        xl -= 2 * U;
      }
    } else if (j === 5) {
      // batu ke-10 dari ujung kiri: belok turun (tegak, menyilang garis)
      bendLeftLeft = xl - U;
      places[i] = { x: bendLeftLeft, y: -U / 2, w: U, h: 2 * U, vertical: true, swap: true };
    } else if (j === 6) {
      // batu belok ke-2: tegak di bawah kolom belok
      places[i] = { x: bendLeftLeft, y: (3 * U) / 2, w: U, h: 2 * U, vertical: true, swap: true };
    } else {
      // baris bawah mengalir ke KANAN — semua batu (termasuk balak) direbahkan mendatar
      const idx = j - 7;
      places[i] = {
        x: bendLeftLeft + U + idx * 2 * U,
        y: 2 * U,
        w: 2 * U,
        h: U,
        vertical: false,
        swap: true,
      };
    }
  }

  return { places, chain };
}

/** Hitung kotak kontainer: simetris di sekitar balak pembuka (balak = tepat di tengah meja). */
export function layoutBoard(board: BoardState): {
  places: Place[];
  chain: Tile[];
  boxW: number;
  boxH: number;
} {
  const { places, chain } = layoutSnake(board);
  if (chain.length === 0) return { places, chain, boxW: STAGE_W, boxH: STAGE_H };
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of places) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x + p.w);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y + p.h);
  }
  const reachX = Math.max(-minX, maxX);
  // Garis tengah visual rantai ada di dunia y = U/2 (sumbu batu mendatar); konten
  // simetris terhadap sumbu itu → balak (pusat di U/2) jatuh tepat di tengah kotak.
  const reachY = Math.max(U / 2 - minY, maxY - U / 2);
  // Origin dunia (0,0) = pusat horizontal balak pembuka; margin minimal U/2 keliling.
  const boxW = Math.max(2 * reachX + U + 60, STAGE_W); // +60 ruang zona drop ujung
  const boxH = Math.max(2 * reachY + U + 60, STAGE_H);
  return { places, chain, boxW, boxH };
}

export type DropZoneInfo = {
  openLeft: number | null;
  openRight: number | null;
  legalLeft: boolean;
  legalRight: boolean;
  hoverSide: "left" | "right" | null;
};

/**
 * Ukuran lebar kontainer papan (px), di-update oleh ResizeObserver.
 * Dipakai agar papan ikut mengecil/membesar mengikuti lebar browser
 * (HP, tablet, desktop) tanpa pengguna harus menggeser layar sendiri.
 */
function useAvailableWidth<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [key]);

  return [ref, width] as const;
}

export function BoardView({
  board,
  highlightEnds,
  highlightLast,
  dropZone,
}: {
  board: BoardState;
  highlightEnds?: boolean;
  /** Sorot tegas batu terakhir yang diturunkan (saat ronde berakhir). */
  highlightLast?: boolean;
  dropZone?: DropZoneInfo;
}) {
  const { places, chain, boxW, boxH } = layoutBoard(board);
  const total = chain.length;
  const lastIdx = board.lastSide === "left" ? 0 : total - 1;

  // ── Auto-resize: seluruh panggung di-scale agar muat di lebar kontainer ──
  const [hostRef, availW] = useAvailableWidth<HTMLDivElement>(total === 0);
  // ── Skala tinggi: panggung harus muat di sisa ruang layar pendek (HP lanskap
  // ~400-440px). Cadangan chrome halaman (header + kursi atas + baris tangan) ≈ 160px
  // — baris klasemen/pass dibuang, avatar menempel di barisan batu, kursi menumpuk
  // di tepi beludru, header & padding dirapatkan → batu meja jauh lebih besar
  // (ramah mata pemain senior). Layar tinggi tak terdampak.
  const [vh, setVh] = useState(() =>
    typeof window === "undefined" ? 0 : window.innerHeight,
  );
  useEffect(() => {
    const onResize = () => setVh(window.innerHeight);
    onResize();
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);
  const heightCap = vh > 0 ? Math.max(100, vh - 160) : Number.POSITIVE_INFINITY;
  const scaleH = boxH > heightCap ? heightCap / boxH : 1;
  const fitW = boxW + 24; // cadangan ruang agar zona drop ujung tidak terpotong
  const scale = Math.min(availW > 0 ? Math.min(1, availW / fitW) : 1, scaleH);
  const offsetX = availW > 0 ? Math.max(0, (availW - boxW * scale) / 2) : 0;
  const stageStyle = {
    width: boxW,
    height: boxH,
    transform: `translateX(${offsetX}px) scale(${scale})`,
    transformOrigin: "0 0",
  } as const;

  const openLeft = board.left[0]?.a ?? board.right[0]?.a;
  const openRight = board.right[board.right.length - 1]?.b ?? board.left[board.left.length - 1]?.b;

  if (total === 0) {
    // Panggung kosong memakai ukuran yang SAMA dengan panggung bermain, sehingga
    // beludru meja tidak berubah tinggi saat balak pembuka pertama diturunkan.
    return (
      <div className="flex w-full flex-col items-center">
        <div
          ref={hostRef}
          className="relative w-full"
          style={{ height: Math.round(boxH * scale) }}
        >
          <div className="absolute left-0 top-0" style={stageStyle}>
            <div className="absolute inset-0 flex items-center justify-center rounded-xl border border-dashed border-white/25 text-sm text-white/60">
              Meja masih kosong — turunkan balak pembuka
            </div>
          </div>
        </div>
      </div>
    );
  }

  const ox = boxW / 2; // origin dunia (0,0) = pusat horizontal balak pembuka
  const oy = boxH / 2 - U / 2; // pusat vertikal kotak = sumbu rantai (dunia y = U/2)

  return (
    <div className="flex w-full flex-col items-center">
      <div
        ref={hostRef}
        className="relative w-full"
        style={{ height: Math.round(boxH * scale) }}
      >
        <div className="absolute left-0 top-0" style={stageStyle}>
          {chain.map((t, i) => {
            const p = places[i];
            const isEnd = i === 0 || i === total - 1;
            const isLast = !!highlightLast && i === lastIdx;
            const glow = (isEnd && !!highlightEnds) || isLast;
            const pad = glow ? 2 : 0;
            const shown: Tile = p.swap && t.a !== t.b ? { a: t.b, b: t.a } : t;
            return (
              <div
                key={i}
                className={[
                  "absolute flex items-center justify-center rounded-md transition-all",
                  glow ? "bg-gold/20 p-0.5 shadow-[0_0_14px_rgba(214,175,55,0.4)]" : "",
                  isLast
                    ? "z-10 bg-gold/30 ring-2 ring-gold shadow-[0_0_26px_rgba(214,175,55,0.9)]"
                    : "",
                ].join(" ")}
                style={{
                  left: p.x + ox - pad,
                  top: p.y + oy - pad,
                  width: p.w + pad * 2,
                  height: p.h + pad * 2,
                }}
                title={
                  i === 0
                    ? `Ujung kiri: ${openLeft}`
                    : i === total - 1
                      ? `Ujung kanan: ${openRight}`
                      : undefined
                }
              >
                <DominoTile
                  tile={shown}
                  orientation={p.vertical ? "vertical" : "horizontal"}
                  className="h-full w-full"
                />
              </div>
            );
          })}

          {/* Zona drop tepat di sisi luar batu paling ujung (kiri & kanan rantai) */}
          {dropZone &&
            (["left", "right"] as const).map((side) => {
              const i = side === "left" ? 0 : Math.max(0, total - 1);
              // Papan kosong (pembukaan ronde): zona di posisi balak akan berada (pusat).
              const p =
                total > 0
                  ? places[i]
                  : { x: -U / 2, y: 0, w: U, h: 2 * U, vertical: true, swap: false };
              const off = 46;
              const ccx = p.x + p.w / 2;
              const ccy = p.y + p.h / 2;
              const cIdx = total > 0 ? board.left.length : 0;
              let ax: number;
              let ay: number;
              if (i === cIdx) {
                ax = side === "left" ? ccx - p.w / 2 - off : ccx + p.w / 2 + off;
                ay = ccy;
              } else if (side === "left") {
                if (!p.vertical) {
                  ax = p.y > 0 ? ccx + p.w / 2 + off : ccx - p.w / 2 - off;
                  ay = ccy;
                } else if (board.left.length === 5) {
                  ax = ccx;
                  ay = ccy + p.h / 2 + off;
                } else {
                  ax = ccx + p.w / 2 + off;
                  ay = ccy;
                }
              } else {
                if (!p.vertical) {
                  ax = p.y < 0 ? ccx - p.w / 2 - off : ccx + p.w / 2 + off;
                  ay = ccy;
                } else if (i - cIdx === 5) {
                  ax = ccx;
                  ay = ccy - p.h / 2 - off;
                } else {
                  ax = ccx - p.w / 2 - off;
                  ay = ccy;
                }
              }
              const legal = side === "left" ? dropZone.legalLeft : dropZone.legalRight;
              const hot = dropZone.hoverSide === side && legal;
              const value = side === "left" ? dropZone.openLeft : dropZone.openRight;
              // Zona drop ±1 domino: ukuran visual dikompensasi agar tetap ±U (40px)
              // di layar berapa pun skalanya — sasaran drag&drop jauh lebih responsif.
              const zone = Math.max(46, Math.round(U / Math.max(scale, 0.2)));
              return (
                <div
                  key={`dz-${side}`}
                  data-drop-side={side}
                  className={cn(
                    "absolute z-20 flex items-center justify-center rounded-full border-2 border-dashed text-xs font-bold transition-all duration-150",
                    hot
                      ? "scale-125 border-gold bg-gold/35 text-gold shadow-[0_0_22px_rgba(214,175,55,0.6)]"
                      : legal
                        ? "border-amber-300/60 bg-amber-300/10 text-amber-200/90"
                        : "border-white/15 bg-black/40 text-white/30 opacity-50",
                  )}
                  style={{ left: ax + ox - zone / 2, top: ay + oy - zone / 2, width: zone, height: zone }}
                >
                  {value ?? "–"}
                </div>
              );
            })}
        </div>
      </div>

      {/* Penanda ujung meja */}
      <div className="flex w-full items-center justify-between px-5 pb-1 text-[10px] font-medium uppercase tracking-wider text-white/55">
        <span>
          Ujung kiri: <b className="text-gold">{openLeft}</b>
        </span>
        <span>
          Ujung kanan: <b className="text-gold">{openRight}</b>
        </span>
      </div>
    </div>
  );
}
