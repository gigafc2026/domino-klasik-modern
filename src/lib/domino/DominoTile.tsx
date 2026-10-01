import { type PointerEvent as ReactPointerEvent } from "react";
import { cn } from "@/lib/utils";
import { type Tile } from "./engine";

/** Warna pip standar gaple — versi lebih terang/cerah: merah untuk 1 & 4, hitam untuk 2/3/5, 6 campur. */
const PIP_RED = { light: "#ff8f7a", base: "#e8483b", dark: "#a8211a" };
const PIP_BLACK = { light: "#7c8494", base: "#2e323c", dark: "#0d0e12" };

function pipColor(n: number, row: number) {
  if (n === 6) return row === 0 ? PIP_RED : PIP_BLACK; // 6: baris atas merah, bawah hitam
  return n === 1 || n === 4 ? PIP_RED : PIP_BLACK;
}

/** Titik (pip) satu sisi domino — efek terbor (concave) seperti batu sungguhan. */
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
  return (
    <div className="grid h-full w-full grid-cols-3 grid-rows-3 gap-[5%] p-[12%]">
      {Array.from({ length: 9 }).map((_, i) => {
        const row = Math.floor(i / 3);
        const col = i % 3;
        const on = dots[n].some(([r, c]) => r === row && c === col);
        if (!on) return <span key={i} />;
        const c = pipColor(n, row);
        const one = n === 1; // titik angka 1 sedikit lebih besar
        return (
          <span key={i} className="flex items-center justify-center">
            <span
              className="rounded-full"
              style={{
                width: one ? "96%" : "86%",
                height: one ? "96%" : "86%",
                background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0) 34%), radial-gradient(circle at 50% 58%, ${c.light} 0%, ${c.base} 52%, ${c.dark} 100%)`,
                boxShadow:
                  "inset 0 1.5px 2.5px rgba(0,0,0,0.42), inset 0 -1px 1px rgba(255,255,255,0.3), 0 1px 1px rgba(255,255,255,0.35)",
              }}
            />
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
  onPointerDown,
  disabled,
  playable,
  selected,
  faceDown,
}: {
  tile: Tile;
  orientation?: "horizontal" | "vertical";
  className?: string;
  onClick?: () => void;
  onPointerDown?: (e: ReactPointerEvent<HTMLButtonElement>) => void;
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
      onPointerDown={onPointerDown}
      disabled={disabled || !onClick}
      className={cn(
        "group relative select-none rounded-[7px] border border-stone-400/60",
        "bg-gradient-to-br from-[#fffef8] via-[#faf3e0] to-[#e8dcc0]",
        "shadow-[0_3px_7px_rgba(0,0,0,0.42),0_1px_2px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(0,0,0,0.08)]",
        "transition-all duration-150",
        horizontal ? "flex h-10 w-20 items-stretch" : "flex h-20 w-10 flex-col items-stretch",
        onClick && !disabled && "hover:-translate-y-1 hover:shadow-[0_9px_20px_rgba(0,0,0,0.5)]",
        playable && !disabled && "ring-2 ring-primary/70 ring-offset-1 ring-offset-transparent",
        selected && "-translate-y-2 ring-2 ring-gold",
        disabled && onClick && "opacity-60",
        faceDown &&
          "border-black/60 bg-gradient-to-br from-[#2e4038] via-[#1b2822] to-[#0c130f] shadow-[0_3px_6px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)]",
        className,
      )}
    >
      {faceDown ? (
        <div className="flex h-full w-full items-center justify-center">
          <span
            className="size-2 rotate-45 rounded-[2px] opacity-80 shadow-[0_0_4px_rgba(0,0,0,0.8)]"
            style={{
              background: "radial-gradient(circle at 35% 30%, #ecd98f 0%, #a8842f 70%, #6e5318 100%)",
            }}
          />
        </div>
      ) : (
        <>
          <div className={cn("flex-1", horizontal ? "border-r border-black/10" : "border-b border-black/10")}>
            <Pips n={tile.a} />
          </div>
          <div className="flex-1">
            <Pips n={tile.b} />
          </div>
          {/* garis pembatas + kilau permukaan */}
          <div className="pointer-events-none absolute inset-0">
            {horizontal ? (
              <div className="absolute inset-y-[8%] left-1/2 w-[2px] -translate-x-1/2 rounded bg-black/15" />
            ) : (
              <div className="absolute inset-x-[8%] top-1/2 h-[2px] -translate-y-1/2 rounded bg-black/15" />
            )}
            <div className="absolute inset-0 rounded-[7px] bg-gradient-to-b from-white/55 via-white/10 to-black/5" />
          </div>
        </>
      )}
    </button>
  );
}
