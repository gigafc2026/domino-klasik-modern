import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/convex/_generated/api";
import { ArrowLeft, CalendarDays, Newspaper } from "lucide-react";
import { Link } from "react-router";
import { useQuery } from "convex/react";

export default function Berita() {
  const news = useQuery(api.news.list, { publishedOnly: true });

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 pt-safe backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4">
          <Button variant="ghost" size="icon" className="size-10 shrink-0" asChild>
            <Link to="/" aria-label="Kembali ke beranda">
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <h1 className="flex min-w-0 items-center gap-2 text-base font-semibold tracking-tight sm:text-lg">
            <Newspaper className="size-5 shrink-0 text-primary" />
            <span className="truncate">Berita Domino</span>
          </h1>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-3 py-5 sm:px-4 sm:py-8">
        {news === undefined && <p className="text-sm text-muted-foreground">Memuat…</p>}
        {news?.length === 0 && (
          <p className="text-sm text-muted-foreground">Belum ada berita yang dipublikasikan.</p>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {news?.map((n) => (
            <Link key={n._id} to={`/berita/${n._id}`}>
              <Card className="h-full shadow-soft transition-transform hover:-translate-y-0.5">
                <CardContent className="flex gap-4 pt-6">
                  <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted text-3xl">
                    {n.imageEmoji ?? "📰"}
                  </div>
                  <div className="min-w-0">
                    <Badge variant="secondary" className="text-[10px]">{n.category}</Badge>
                    <h2 className="mt-1.5 font-semibold leading-snug">{n.title}</h2>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{n.summary}</p>
                    <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground/70">
                      <CalendarDays className="size-3" />
                      {new Date(n.publishedAt ?? n.createdAt).toLocaleDateString("id-ID", {
                        day: "numeric", month: "long", year: "numeric",
                      })} · {n.author}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
