import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { ArrowLeft, CalendarDays } from "lucide-react";
import { Link, useParams } from "react-router";
import { useQuery } from "convex/react";

export default function BeritaDetail() {
  const { id } = useParams<{ id: string }>();
  const article = useQuery(api.news.get, { id: (id ?? "") as never });

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 pt-safe backdrop-blur">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4">
          <Button variant="ghost" size="icon" className="size-10 shrink-0" asChild>
            <Link to="/berita" aria-label="Kembali ke daftar berita">
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <span className="truncate font-semibold tracking-tight">Berita Domino</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl px-3 py-6 sm:px-4 sm:py-10">
        {article === undefined && <p className="text-sm text-muted-foreground">Memuat…</p>}
        {article === null && (
          <p className="text-sm text-muted-foreground">Berita tidak ditemukan.</p>
        )}
        {article && (
          <article>
            <div className="text-5xl">{article.imageEmoji ?? "📰"}</div>
            <Badge variant="secondary" className="mt-4 text-[10px]">{article.category}</Badge>
            <h1 className="mt-2 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
              {article.title}
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays className="size-3.5" />
              {new Date(article.publishedAt ?? article.createdAt).toLocaleDateString("id-ID", {
                day: "numeric", month: "long", year: "numeric",
              })} · oleh {article.author}
            </p>
            <div className="mt-5 rounded-2xl border border-border/60 bg-card p-4 shadow-soft sm:mt-6 sm:p-6">
              <p className="text-sm font-medium leading-6 text-foreground/90">{article.summary}</p>
              <hr className="my-4 border-border/60" />
              <div className="space-y-3 text-sm leading-7 text-muted-foreground">
                {article.content.split("\n").filter(Boolean).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </div>
          </article>
        )}
      </main>
    </div>
  );
}
