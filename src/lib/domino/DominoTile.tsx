import { type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { cn } from "@/lib/utils";
import { type Tile } from "./engine";
import { useEffectiveTileSkin, useTileScale } from "./tile-context";
import { type PipPalette } from "./themes";

function pipColor(
  n: number,
  row: number,
  col: number,
  horizontal: boolean,
  theme: { pipRed: PipPalette; pipBlack: PipPalette },
) {
  // 6: satu grup merah, satu "hitam" — pemisahnya ikut arah batu,
  // jadi saat batu rebah garis merah/hitam ikut menyamping (baris atas merah).
  if (n === 6) return (horizontal ? row === 0 : col === 0) ? theme.pipRed : theme.pipBlack;
  return n === 1 || n === 4 ? theme.pipRed : theme.pipBlack;
}

/** Titik (pip) satu sisi domino — efek terbor (concave) seperti batu sungguhan. */
function Pips({ n, horizontal }: { n: number; horizontal: boolean }) {
  // Gaya batu dari menu "Tema Batu" bila dipilih admin, selain itu dari tema meja.
  const theme = useEffectiveTileSkin();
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
      [1, 0],
      [2, 0],
      [0, 2],
      [1, 2],
      [2, 2],
    ],
  };
  // Batu MENYAMPING: susunan titik 6 ikut direbahkan (kolom → baris),
  // bukan tetap tegak. Angka lain (0/1/4/5 simetris; 2/3 pula diagonal)
  // sudah tampak benar tanpa diputar.
  const pts = horizontal && n === 6
    ? dots[n].map(([r, c]) => [c, r] as [number, number])
    : dots[n];
  return (
    <div className="grid h-full w-full grid-cols-3 grid-rows-3 gap-[5%] p-[12%]">
      {Array.from({ length: 9 }).map((_, i) => {
        const row = Math.floor(i / 3);
        const col = i % 3;
        const on = pts.some(([r, c]) => r === row && c === col);
        if (!on) return <span key={i} />;
        const c = pipColor(n, row, col, horizontal, theme);
        const one = n === 1; // titik angka 1 sedikit lebih besar
        return (
          <span key={i} className="flex items-center justify-center">
            <span
              className="rounded-full"
              style={{
                width: one ? "98%" : "90%",
                height: one ? "98%" : "90%",
                background: `radial-gradient(circle at 34% 30%, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0) 26%), radial-gradient(circle at 50% 60%, ${c.light} 0%, ${c.base} 58%, ${c.dark} 100%)`,
                // Tema akrilik/kaca: pip MENYALA (glow) alih-alih terukir ke dalam.
                boxShadow: theme.pipGlow
                  ? `0 0 6px ${theme.pipGlow}, 0 0 13px ${theme.pipGlow}, inset 0 0 3px rgba(255,255,255,0.9)`
                  : `inset 0 1.5px 2px rgba(0,0,0,0.6), inset 0 -1px 1px rgba(255,255,255,0.25), 0 0 0 1.25px rgba(0,0,0,0.42), 0 1px 1px rgba(255,255,255,0.4)`,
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
  autoScale,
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
  /**
   * Terapkan faktor ukuran batu (menu "Ukuran Batu") pada batu ini. Matikan di
   * papan domino (BoardView) karena di sana seluruh panggung sudah diskalakan.
   */
  autoScale?: boolean;
}) {
  const theme = useEffectiveTileSkin();
  const tileScale = useTileScale();
  const horizontal = orientation === "horizontal";
  // `zoom` menskalakan batu SEKALIGUS ruang tata letaknya, sehingga baris/bagian
  // batu tetap rapi (bukan bertumpuk seperti transform: scale).
  const sizeStyle: CSSProperties | undefined =
    autoScale === false || tileScale === 1 ? undefined : { zoom: tileScale };
  return (
    <button
      type="button"
      onClick={onClick}
      onPointerDown={onPointerDown}
      disabled={disabled || !onClick}
      className={cn(
        "group relative select-none rounded-[7px] border",
        "shadow-[0_3px_7px_rgba(0,0,0,0.45),0_1px_2px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.8),inset_0_-2px_4px_rgba(0,0,0,0.1)]",
        "transition-all duration-150",
        horizontal ? "flex h-10 w-20 items-stretch" : "flex h-20 w-10 flex-col items-stretch",
        onClick && !disabled && "hover:-translate-y-1 hover:shadow-[0_9px_20px_rgba(0,0,0,0.5)]",
        playable && !disabled && "ring-2 ring-primary/70 ring-offset-1 ring-offset-transparent",
        selected && "-translate-y-2 ring-2 ring-gold",
        disabled && onClick && "opacity-60",
        className,
      )}
      style={
        faceDown
          ? {
              borderColor: theme.backEdge,
              background: `linear-gradient(135deg, ${theme.backFrom}, ${theme.backVia}, ${theme.backTo})`,
              boxShadow:
                "0 3px 6px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)",
              ...sizeStyle,
            }
          : {
              borderColor: theme.edge,
              // `faceTexture` (bila ada) tampil di ATAS gradien dasar batu — dipakai
              // untuk serpihan emas (mahoni), kilau kaca (akrilik), atau batu bening.
              background: theme.faceTexture
                ? `${theme.faceTexture}, linear-gradient(135deg, ${theme.faceFrom}, ${theme.faceVia}, ${theme.faceTo})`
                : `linear-gradient(135deg, ${theme.faceFrom}, ${theme.faceVia}, ${theme.faceTo})`,
              ...sizeStyle,
            }
      }
    >
      {faceDown ? (
        <div className="flex h-full w-full items-center justify-center">
          <span
            className="size-2 rotate-45 rounded-[2px] opacity-80 shadow-[0_0_4px_rgba(0,0,0,0.8)]"
            style={{ background: theme.backGem }}
          />
        </div>
      ) : (
        <>
          <div
            className={cn("flex-1", horizontal ? "border-r" : "border-b")}
            style={{ borderColor: theme.separator }}
          >
            <Pips n={tile.a} horizontal={horizontal} />
          </div>
          <div className="flex-1">
            <Pips n={tile.b} horizontal={horizontal} />
          </div>
          {/* garis pembatas + kilau permukaan */}
          <div className="pointer-events-none absolute inset-0">
            {horizontal ? (
              <div
                className="absolute inset-y-[8%] left-1/2 w-[2px] -translate-x-1/2 rounded"
                style={{ background: theme.divider }}
              />
            ) : (
              <div
                className="absolute inset-x-[8%] top-1/2 h-[2px] -translate-y-1/2 rounded"
                style={{ background: theme.divider }}
              />
            )}
            <div
              className="absolute inset-0 rounded-[7px]"
              style={{ background: theme.glaze }}
            />
          </div>
        </>
      )}
    </button>
  );
}
