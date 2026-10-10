import { createContext, useContext, type ReactNode } from "react";
import { useDominoTheme } from "./theme-context";
import { getTileSize, tileSkinOf, type TileSkin } from "./tile-styles";

/**
 * Gaya BATU domino (muka/pip/punggung) yang dipilih admin di menu "Tema Batu",
 * terpisah dari gaya meja. `null` = ikuti tema meja & batu yang sedang aktif.
 */
const TileSkinContext = createContext<TileSkin | null>(null);

/** Faktor ukuran batu domino (1 = bawaan). */
const TileScaleContext = createContext(1);

/** Terapkan pilihan tema batu + ukuran batu ke seluruh batu domino di halaman. */
export function DominoTileStyleProvider({
  styleId,
  sizeId,
  children,
}: {
  /** id tema batu (lihat `TILE_STYLES`); null/undefined = otomatis. */
  styleId?: string | null;
  /** id ukuran batu (lihat `TILE_SIZES`); null/undefined = sedang (100%). */
  sizeId?: string | null;
  children: ReactNode;
}) {
  return (
    <TileScaleContext.Provider value={getTileSize(sizeId).scale}>
      <TileSkinContext.Provider value={tileSkinOf(styleId)}>
        {children}
      </TileSkinContext.Provider>
    </TileScaleContext.Provider>
  );
}

/** Kulit batu penimpa; `null` bila batu mengikuti tema meja. */
export function useTileSkin(): TileSkin | null {
  return useContext(TileSkinContext);
}

/** Faktor ukuran batu domino yang aktif (1 = bawaan). */
export function useTileScale(): number {
  return useContext(TileScaleContext);
}

/**
 * Kulit batu EFEKTIF: pilihan menu Tema Batu bila ada, selain itu bagian batu
 * dari tema meja yang sedang aktif (perilaku lama).
 */
export function useEffectiveTileSkin(): TileSkin {
  const override = useContext(TileSkinContext);
  const theme = useDominoTheme();
  return override ?? theme;
}
