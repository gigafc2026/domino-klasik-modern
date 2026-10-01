import { type BoardState } from "./engine";
import { DominoTile } from "./DominoTile";

/**
 * Papan meja: rantai batu tersusun urut dari ujung kiri ke ujung kanan.
 *
 * Konvensi engine (lihat placeTile):
 *  - right: batu APPEND dengan orientasi a=kiri (masuk), b=kanan (terbuka)
 *  - left : batu PREPEND dengan orientasi a=kiri (terbuka), b=kanan (masuk)
 *
 * Maka susunan visual dari kiri ke kanan adalah: board.left apa adanya
 * (karena index 0 = ujung kiri terbuka), lalu board.right apa adanya.
 * TIDAK perlu membalik left — membalik justru membalik urutan batu.
 */
export function BoardView({ board, highlightEnds }: { board: BoardState; highlightEnds?: boolean }) {
  const chain = [...board.left, ...board.right];
  const total = chain.length;
  const empty = total === 0;

  const openLeft = board.left[0]?.a ?? board.right[0]?.a;
  const openRight = board.right[board.right.length - 1]?.b ?? board.left[board.left.length - 1]?.b;

  // Balak (dobel) tampil berdiri (vertikal) seperti meja gaple sungguhan.
  const orientationOf = (i: number) => {
    const t = chain[i];
    if (t.a === t.b) return "vertical" as const;
    return "horizontal" as const;
  };

  return (
    <div className="relative flex h-full min-h-[170px] w-full flex-col justify-center">
      {empty ? (
        <div className="flex h-full min-h-[120px] w-full items-center justify-center rounded-xl border border-dashed border-white/25 text-sm text-white/60">
          Meja masih kosong — turunkan balak pembuka
        </div>
      ) : (
        <div className="flex items-center justify-start gap-1 overflow-x-auto overflow-y-hidden px-4 py-3">
          {chain.map((t, i) => {
            const isLeftEnd = i === 0;
            const isRightEnd = i === total - 1;
            const vert = orientationOf(i) === "vertical";
            return (
              <div
                key={i}
                className={[
                  "relative flex shrink-0 items-center rounded-md transition-all",
                  (isLeftEnd || isRightEnd) && highlightEnds
                    ? "bg-gold/20 p-0.5 shadow-[0_0_14px_rgba(214,175,55,0.35)]"
                    : "",
                ].join(" ")}
                title={
                  isLeftEnd
                    ? `Ujung kiri: ${openLeft}`
                    : isRightEnd
                      ? `Ujung kanan: ${openRight}`
                      : undefined
                }
              >
                <DominoTile
                  tile={t}
                  orientation={vert ? "vertical" : "horizontal"}
                  className={t.a === t.b ? "bg-gradient-to-b from-amber-50 to-amber-200" : undefined}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Penanda ujung meja */}
      {!empty && (
        <div className="flex items-center justify-between px-5 pb-1 text-[10px] font-medium uppercase tracking-wider text-white/55">
          <span>
            Ujung kiri: <b className="text-gold">{openLeft}</b>
          </span>
          <span>
            Ujung kanan: <b className="text-gold">{openRight}</b>
          </span>
        </div>
      )}
    </div>
  );
}
