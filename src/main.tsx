import '@vly-ai/integrations';
import { Toaster } from "@/components/ui/sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { VlyToolbar } from "../vly-toolbar-readonly.tsx";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { DominoThemeProvider } from "@/lib/domino/theme-context";
import { DominoTileStyleProvider } from "@/lib/domino/tile-context";
import { getTheme } from "@/lib/domino/themes";
import { SiteThemeProvider } from "@/lib/domino/site-theme-context";
import { DEFAULT_SITE_THEME_ID, getSiteTheme } from "@/lib/domino/site-themes";
import { applyFavicon, getSelectedLogoSrc } from "@/lib/branding";
import { playLandingJingleOnce } from "@/lib/landing-jingle";
import React, { StrictMode, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, useLocation } from "react-router";
import "./index.css";

// Lazy load route components for better code splitting
const Landing = lazy(() => import("./pages/Landing.tsx"));
const AuthPage = lazy(() => import("./pages/Auth.tsx"));
const Lobby = lazy(() => import("./pages/Lobby.tsx"));
const Meja = lazy(() => import("./pages/Meja.tsx"));
const Single = lazy(() => import("./pages/Single.tsx"));
const MejaOnline = lazy(() => import("./pages/MejaOnline.tsx"));
const Berita = lazy(() => import("./pages/Berita.tsx"));
const BeritaDetail = lazy(() => import("./pages/BeritaDetail.tsx"));
const Peringkat = lazy(() => import("./pages/Peringkat.tsx"));
const Aturan = lazy(() => import("./pages/Aturan.tsx"));
const Admin = lazy(() => import("./pages/Admin.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const PilihLogo = lazy(() => import("./pages/PilihLogo.tsx"));
const RuangTungguTurnamen = lazy(() => import("./pages/RuangTungguTurnamen.tsx"));
const Prediksi = lazy(() => import("./pages/Prediksi.tsx"));
const EfekSuara = lazy(() => import("./pages/EfekSuara.tsx"));

// Simple loading fallback for route transitions
function RouteLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-pulse text-muted-foreground">Loading...</div>
    </div>
  );
}

/** Silent error boundary — if VlyToolbar crashes it renders nothing instead of
 *  crashing the whole app (e.g. hook errors in the browser runtime). */
class ToolbarErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: Error) {
    console.warn("[VlyToolbar] Caught error, toolbar disabled:", err.message);
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

/** Hard guard so runtime errors never leave the preview as a blank page. */
class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string; stack: string }
> {
  state = { hasError: false, message: "", stack: "" };
  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error.message || "Unknown runtime error",
      stack: error.stack || "",
    };
  }
  componentDidCatch(err: Error) {
    console.error("[Preview] Root crash:", err);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
          <div className="max-w-lg text-center">
            <p className="text-sm font-semibold">Preview runtime error</p>
            <p className="mt-2 text-xs text-muted-foreground break-words">
              {this.state.message}
            </p>
            {this.state.stack && (
              <pre className="mt-3 text-left text-[10px] leading-4 text-muted-foreground/80 max-h-40 overflow-auto rounded border border-border/60 p-2">
                {this.state.stack}
              </pre>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);

// Pasang favicon sesuai logo pilihan pengunjung (bila sudah memilih).
applyFavicon(getSelectedLogoSrc());

// Jingle pembuka: coba putar secepat mungkin saat tampilan awal (/) dibuka,
// bahkan sebelum chunk Landing selesai dimuat — tanpa menunggu apa pun di
// sisi kita. Bila browser memblokir (kebijakan autoplay), jingle otomatis
// berbunyi pada gestur pertama pengunjung.
if (window.location.pathname === "/") playLandingJingleOnce();

/**
 * Terapkan theme meja & batu domino pilihan admin ke seluruh halaman, plus
 * TEMA BATU dan UKURAN BATU dari menu Admin → Tema Batu (bisa beda dari meja).
 */
function ThemeGate({ children }: { children: React.ReactNode }) {
  const appearance = useQuery(api.settings.getAppearance, {});
  return (
    <DominoThemeProvider theme={getTheme(appearance?.theme)}>
      <DominoTileStyleProvider styleId={appearance?.tileStyle} sizeId={appearance?.tileSize}>
        {children}
      </DominoTileStyleProvider>
    </DominoThemeProvider>
  );
}

/** Terapkan tema WEB pilihan admin ke seluruh situs (selain meja & batu domino). */
function SiteThemeGate({ children }: { children: React.ReactNode }) {
  const siteAppearance = useQuery(api.settings.getSiteAppearance, {});
  return (
    <SiteThemeProvider theme={getSiteTheme(siteAppearance?.theme ?? DEFAULT_SITE_THEME_ID)}>
      {children}
    </SiteThemeProvider>
  );
}


function RouteSyncer() {
  const location = useLocation();
  useEffect(() => {
    window.parent.postMessage(
      { type: "iframe-route-change", path: location.pathname },
      "*",
    );
  }, [location.pathname]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.data?.type === "navigate") {
        if (event.data.direction === "back") window.history.back();
        if (event.data.direction === "forward") window.history.forward();
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return null;
}


createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RootErrorBoundary>
      <ToolbarErrorBoundary>
        <VlyToolbar />
      </ToolbarErrorBoundary>
      <ConvexAuthProvider client={convex}>
        <SiteThemeGate>
        <ThemeGate>
        <BrowserRouter>
          <RouteSyncer />
          <Suspense fallback={<RouteLoading />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route
                path="/auth"
                element={<AuthPage redirectAfterAuth="/" />}
              />
              {/* Rute lama: halaman lobby tidak lagi dipakai dalam alur (semua tautan
                  "ke lobby" sudah diarahkan ke beranda "/"), tetapi rutenya tetap
                  didaftarkan agar halaman bisa dibuka langsung bila diperlukan. */}
              <Route
                path="/lobby"
                element={
                  <RequireAuth>
                    <Lobby />
                  </RequireAuth>
                }
              />
              <Route
                path="/meja"
                element={
                  <RequireAuth>
                    <Meja />
                  </RequireAuth>
                }
              />
              <Route
                path="/single"
                element={
                  <RequireAuth>
                    <Single />
                  </RequireAuth>
                }
              />
              <Route
                path="/latihan-online"
                element={
                  <RequireAuth>
                    <MejaOnline />
                  </RequireAuth>
                }
              />
              <Route
                path="/turnamen/:id"
                element={
                  <RequireAuth>
                    <RuangTungguTurnamen />
                  </RequireAuth>
                }
              />
              <Route
                path="/prediksi"
                element={
                  <RequireAuth>
                    <Prediksi />
                  </RequireAuth>
                }
              />
              <Route path="/berita" element={<Berita />} />
              <Route path="/berita/:id" element={<BeritaDetail />} />
              <Route
                path="/peringkat"
                element={
                  <RequireAuth>
                    <Peringkat />
                  </RequireAuth>
                }
              />
              <Route
                path="/aturan"
                element={
                  <RequireAuth>
                    <Aturan />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin"
                element={
                  <RequireAuth>
                    <Admin />
                  </RequireAuth>
                }
              />
              <Route path="/pilih-logo" element={<PilihLogo />} />
              {/* Audisi suara: dengarkan & pilih suara meja domino (tanpa login). */}
              <Route path="/efek-suara" element={<EfekSuara />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        </ThemeGate>
        </SiteThemeGate>
        <Toaster />
      </ConvexAuthProvider>
    </RootErrorBoundary>
  </StrictMode>,
);
