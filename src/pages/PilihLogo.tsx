import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DEFAULT_LOGO_ID,
  LOGO_OPTIONS,
  applyFavicon,
  getSelectedLogoId,
  getSelectedLogoSrc,
  setSelectedLogoId,
} from "@/lib/branding";
import { ArrowLeft, Check, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

/**
 * Galeri kandidat logo Orado Metro. Logo baru BELUM dipasang ke tampilan web
 * sampai pengunjung memilih — sebelum itu situs tetap memakai logo lama.
 */
export default function PilihLogo() {
  const [selected, setSelected] = useState<string>(() => getSelectedLogoId() ?? DEFAULT_LOGO_ID);

  const choose = (id: string) => {
    setSelectedLogoId(id);
    setSelected(id);
    applyFavicon(LOGO_OPTIONS.find((o) => o.id === id)?.src ?? null);
  };

  const reset = () => {
    setSelectedLogoId(null);
    setSelected(DEFAULT_LOGO_ID);
    applyFavicon(getSelectedLogoSrc());
  };

  const previewSrc = getSelectedLogoSrc();

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border/60 pt-safe">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-4">
          <Link
            to="/"
            className="-mx-2 flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-5" />
            Kembali ke beranda
          </Link>
          <Badge variant="outline" className="shrink-0 border-gold/40 text-gold">
            Pratinjau logo
          </Badge>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-3 py-6 sm:px-4 sm:py-10">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Pilih Logo Orado Metro</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Empat kandidat logo ditampilkan di bawah. Logo baru{" "}
          <strong className="text-foreground">belum</strong> dipasang ke tampilan web —
          pilih salah satu untuk mulai menggunakannya di header, halaman masuk, dan favicon.
        </p>

        {/* Pratinjau ukuran asli seperti di navbar */}
        <Card className="mt-6">
          <CardContent className="flex items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-2.5">
              {previewSrc ? (
                <img src={previewSrc} alt="" className="size-8 rounded-xl object-cover" />
              ) : (
                <span className="flex size-8 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">
                  O
                </span>
              )}
              <span className="text-lg font-bold tracking-tight">Orado Metro</span>
            </div>
            <span className="text-xs text-muted-foreground">tampilan di navbar</span>
          </CardContent>
        </Card>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {LOGO_OPTIONS.map((o) => {
            const active = selected === o.id;
            return (
              <Card key={o.id} className={active ? "border-primary ring-1 ring-primary" : undefined}>
                <CardContent className="flex flex-col items-center gap-3 p-5 text-center">
                  <div className="flex size-32 items-center justify-center rounded-2xl border border-border/60 bg-card-foreground/5 p-3">
                    <img
                      src={o.src}
                      alt={`Logo ${o.label}`}
                      className="size-28 rounded-xl object-contain"
                    />
                  </div>
                  <div>
                    <p className="font-semibold">{o.label}</p>
                    <p className="text-xs text-muted-foreground">{o.hint}</p>
                  </div>
                  <Button
                    size="sm"
                    variant={active ? "default" : "outline"}
                    className="gap-1.5"
                    onClick={() => choose(o.id)}
                  >
                    {active && <Check className="size-3.5" />}
                    {active ? "Sedang dipakai" : "Pilih logo ini"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Logo aktif terpasang di seluruh tampilan web. Pilihan di halaman ini
            menimpa logo default (Monogram).
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            onClick={reset}
            disabled={!selected}
          >
            <RotateCcw className="size-3.5" />
            Kembalikan logo bawaan
          </Button>
        </div>
      </main>
    </div>
  );
}
