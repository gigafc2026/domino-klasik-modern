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
 *  - Balak di barisan lurus tampil tegak (menyilang garis), seperti di meja asli.
 *
 * Koordinat dunia: x ke kanan, y ke bawah, satuan U = sisi pendek batu (40px).
 * Batu horizontal = 2U × U, batu tegak = U × 2U. Batu saling menempel ujung ke ujung.
 */
const U = 40;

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
      if (isBalak(chain[i])) {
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
      // baris atas mengalir ke KIRI
      const idx = k - 7;
      if (isBalak(chain[i])) {
        places[i] = { x: bendRightLeft - U - idx * U, y: -5 * (U / 2), w: U, h: 2 * U, vertical: true, swap: true };
      } else {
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
  }

  // ── Sisi kiri: maju ke kiri di baris tengah, lalu belok TURUN, lalu ke KANAN ──
  let xl = -U / 2; // tepi kiri batu terakhir
  let bendLeftLeft = 0; // tepi kiri kolom belok kiri
  for (let j = 1; j <= board.left.length; j++) {
    const i = c - j;
    if (j <= 4) {
      if (isBalak(chain[i])) {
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
      // baris bawah mengalir ke KANAN
      const idx = j - 7;
      if (isBalak(chain[i])) {
        places[i] = { x: bendLeftLeft + U + idx * U, y: (3 * U) / 2, w: U, h: 2 * U, vertical: true, swap: true };
      } else {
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
  }

  return { places, chain };
}

export function BoardView({ board, highlightEnds }: { board: BoardState; highlightEnds?: boolean }) {
  const { places, chain } = layoutSnake(board);
  const total = chain.length;

  const openLeft = board.left[0]?.a ?? board.right[0]?.a;
  const openRight = board.right[board.right.length - 1]?.b ?? board.left[board.left.length - 1]?.b;

  // Kotak dunia → kontainer simetris di sekitar balak pembuka (balak = tepat tengah).
  const BOX_H = 7 * U; // simetris: dari -3,5U sampai +3,5U, balak tepat di tengah vertikal
  if (total === 0) {
    return (
      <div className="flex h-[220px] w-full items-center justify-center rounded-xl border border-dashed border-white/25 text-sm text-white/60">
        Meja masih kosong — turunkan balak pembuka
      </div>
    );
  }

  let minX = Infinity;
  let maxX = -Infinity;
  for (const p of places) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x + p.w);
  }
  const reach = Math.max(-minX, maxX);
  const boxW = Math.max(2 * reach, 10 * U); // minimal lebar agar simetris & estetis
  const ox = boxW / 2; // origin dunia (0,0) = pusat kontainer = balak pembuka
  const oy = (7 * U) / 2;

  return (
    <div className="flex w-full flex-col items-center">
      <div className="w-full overflow-x-auto overflow-y-hidden pb-1">
        <div className="relative mx-auto" style={{ width: boxW, height: BOX_H }}>
          {chain.map((t, i) => {
            const p = places[i];
            const isEnd = i === 0 || i === total - 1;
            const shown: Tile = p.swap && t.a !== t.b ? { a: t.b, b: t.a } : t;
            return (
              <div
                key={i}
                className={[
                  "absolute flex items-center justify-center rounded-md transition-all",
                  isEnd && highlightEnds ? "bg-gold/20 p-0.5 shadow-[0_0_14px_rgba(214,175,55,0.4)]" : "",
                ].join(" ")}
                style={{
                  left: p.x + ox - (isEnd && highlightEnds ? 2 : 0),
                  top: p.y + oy - (isEnd && highlightEnds ? 2 : 0),
                  width: p.w + (isEnd && highlightEnds ? 4 : 0),
                  height: p.h + (isEnd && highlightEnds ? 4 : 0),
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
