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
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center gap-3 px-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/berita"><ArrowLeft className="size-4" /></Link>
          </Button>
          <span className="font-semibold tracking-tight">Berita Domino</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl px-4 py-10">
        {article === undefined && <p className="text-sm text-muted-foreground">Memuat…</p>}
        {article === null && (
          <p className="text-sm text-muted-foreground">Berita tidak ditemukan.</p>
        )}
        {article && (
          <article>
            <div className="text-5xl">{article.imageEmoji ?? "📰"}</div>
            <Badge variant="secondary" className="mt-4 text-[10px]">{article.category}</Badge>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">{article.title}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays className="size-3.5" />
              {new Date(article.publishedAt ?? article.createdAt).toLocaleDateString("id-ID", {
                day: "numeric", month: "long", year: "numeric",
              })} · oleh {article.author}
            </p>
            <div className="mt-6 rounded-2xl border border-border/60 bg-card p-6 shadow-soft">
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
