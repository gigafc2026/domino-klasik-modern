import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_THEME_ID, getTheme, type DominoTheme } from "./themes";

/** Theme aktif saat ini; default ke "Klasik Hijau" sampai admin memilih lainnya. */
const DominoThemeContext = createContext<DominoTheme>(getTheme(DEFAULT_THEME_ID));

export function DominoThemeProvider({
  theme,
  children,
}: {
  theme?: DominoTheme;
  children: ReactNode;
}) {
  return (
    <DominoThemeContext.Provider value={theme ?? getTheme(DEFAULT_THEME_ID)}>
      {children}
    </DominoThemeContext.Provider>
  );
}

export function useDominoTheme(): DominoTheme {
  return useContext(DominoThemeContext);
}
