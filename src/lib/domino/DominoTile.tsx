import { cn } from "@/lib/utils";
import { type Tile } from "./engine";

const PIP_RED = "#c9332b";
const PIP_BLACK = "#1c1d21";

/** Titik (pip) satu sisi domino — warna standar gaple Indonesia. */
function Pips({ n }: { n: number }) {
  const dots: Record<number, [number, number][]> = {
    0: [],
    1: [[1, 1]],
    2: [
      [0, 0],
      [2, 2],
    ],
    3: [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
    4: [
      [0, 0],
      [0, 2],
      [2, 0],
      [2, 2],
    ],
    5: [
      [0, 0],
      [0, 2],
      [1, 1],
      [2, 0],
      [2, 2],
    ],
    6: [
      [0, 0],
      [0, 1],
      [0, 2],
      [2, 0],
      [2, 1],
      [2, 2],
    ],
  };
  // 1 & 4 merah; 2, 3, 5 hitam; 6 sebagian merah sebagian hitam.
  const colorFor = (row: number) => {
    if (n === 6) return row === 0 ? PIP_RED : PIP_BLACK;
    return n === 1 || n === 4 ? PIP_RED : PIP_BLACK;
  };
  return (
    <div className="grid h-full w-full grid-cols-3 grid-rows-3 gap-[8%] p-[16%]">
      {Array.from({ length: 9 }).map((_, i) => {
        const row = Math.floor(i / 3);
        const col = i % 3;
        const on = dots[n].some(([r, c]) => r === row && c === col);
        return (
          <span key={i} className="flex items-center justify-center">
            {on && (
              <span
                className="rounded-full"
                style={{
                  // Titik angka 1 sedikit lebih besar dari titik lainnya.
                  width: n === 1 ? "88%" : "70%",
                  height: n === 1 ? "88%" : "70%",
                  background: colorFor(row),
                  boxShadow:
                    "inset 0 -1.5px 2px rgba(0,0,0,0.35), inset 0 1px 1px rgba(255,255,255,0.25)",
                }}
              />
            )}
          </span>
        );
      })}
    </div>
  );
}

export function DominoTile({
  tile,
  orientation = "horizontal",
  className,
  onClick,
  disabled,
  playable,
  selected,
  faceDown,
}: {
  tile: Tile;
  orientation?: "horizontal" | "vertical";
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
  playable?: boolean;
  selected?: boolean;
  faceDown?: boolean;
}) {
  const horizontal = orientation === "horizontal";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !onClick}
      className={cn(
        "group relative select-none rounded-lg border bg-gradient-to-b from-stone-50 via-stone-100 to-stone-300",
        "border-black/25 shadow-[0_2px_6px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.7)]",
        "transition-all duration-150",
        horizontal ? "flex h-10 w-20 items-stretch" : "flex h-20 w-10 flex-col items-stretch",
        onClick && !disabled && "hover:-translate-y-1 hover:shadow-[0_8px_18px_rgba(0,0,0,0.45)]",
        playable && !disabled && "ring-2 ring-primary/70 ring-offset-1 ring-offset-transparent",
        selected && "-translate-y-2 ring-2 ring-gold",
        disabled && "opacity-60",
        faceDown && "from-stone-700 to-stone-900",
        className,
      )}
    >
      {faceDown ? (
        <div className="flex h-full w-full items-center justify-center">
          <span className="size-1.5 rounded-full bg-white/20" />
        </div>
      ) : (
        <>
          <div className={cn("flex-1", horizontal ? "border-r-2 border-black/25" : "border-b-2 border-black/25")}>
            <Pips n={tile.a} />
          </div>
          <div className="flex-1">
            <Pips n={tile.b} />
          </div>
        </>
      )}
    </button>
  );
}
