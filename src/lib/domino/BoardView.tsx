import { type BoardState } from "./engine";
import { DominoTile } from "./DominoTile";

/**
 * Papan: rantai batu mengalir dari ujung kiri ke kanan.
 * Untuk kesederhanaan visual, seluruh rantai di-render satu baris
 * dengan scroll horizontal; batu pertama (balak pembuka) di tengah.
 */
export function BoardView({ board, highlightEnds }: { board: BoardState; highlightEnds?: boolean }) {
  const chain = [...board.left].reverse().concat(board.right);
  if (chain.length === 0) {
    return (
      <div className="flex h-full min-h-[120px] w-full items-center justify-center rounded-xl border border-dashed border-white/15 text-sm text-white/50">
        Meja masih kosong — turunkan balak pembuka
      </div>
    );
  }
  const ends = board.left.length + board.right.length > 0
    ? [board.left[0]?.a, board.right[board.right.length - 1]?.b]
    : [];
  return (
    <div className="flex h-full w-full items-center gap-1 overflow-x-auto px-3 py-2">
      {chain.map((t, i) => {
        const isEnd = i === 0 || i === chain.length - 1;
        const vertical = t.a !== t.b && chain.length > 1 && (i === 0 || i === chain.length - 1);
        return (
          <div
            key={i}
            className={cnHighlight(isEnd && highlightEnds)}
            title={isEnd ? `Ujung: ${isEnd ? (i === 0 ? ends[0] : ends[1]) : ""}` : undefined}
          >
            <DominoTile
              tile={t}
              orientation={vertical ? "vertical" : "horizontal"}
              faceDown={false}
              className={t.a === t.b ? "bg-gradient-to-b from-amber-50 to-amber-200" : undefined}
            />
          </div>
        );
      })}
    </div>
  );
}

function cnHighlight(active?: boolean) {
  return [
    "flex shrink-0 items-center rounded-md transition-colors",
    active ? "bg-primary/25 p-0.5" : "",
  ].join(" ");
}
