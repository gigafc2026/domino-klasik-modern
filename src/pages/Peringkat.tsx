import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { ArrowLeft, Crown, Medal, Trophy } from "lucide-react";
import { Link } from "react-router";
import { useQuery } from "convex/react";

type Row = {
  userId: string;
  name: string;
  roundsWon: number;
  roundsLost: number;
  apolloCount: number;
  setsWon: number;
  tournamentsWon: number;
};

const rankIcon = (i: number) =>
  i === 0 ? (
    <Crown className="size-4 text-gold" />
  ) : i < 3 ? (
    <Medal className="size-4 text-muted-foreground" />
  ) : (
    <span className="text-xs text-muted-foreground">{i + 1}</span>
  );

export default function Peringkat() {
  const { user } = useAuth();
  const leaderboard = useQuery(api.stats.leaderboard, {});

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 pt-safe backdrop-blur">
        <div className="mx-auto flex w-full max-w-4xl items-center gap-2 px-3 py-2 pb-safe sm:gap-3 sm:px-4 sm:py-0">
          <Button variant="ghost" size="icon" className="size-10 shrink-0" asChild>
            <Link to="/">
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <h1 className="flex min-w-0 items-center gap-2 text-base font-semibold tracking-tight sm:text-lg">
            <Trophy className="size-5 shrink-0 text-gold" />
            <span className="truncate">Peringkat Turnamen</span>
          </h1>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl px-3 py-5 sm:px-4 sm:py-8">
        <Card className="shadow-soft">
          <CardContent className="pt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
              <h2 className="text-sm font-semibold">Papan Peringkat Pemain</h2>
              <Badge variant="secondary" className="text-[10px]">
                Hanya hasil turnamen yang dihitung
              </Badge>
            </div>
            {/* Di HP tabel bisa digeser menyamping; kolom sekunder disembunyikan
                agar nama & angka utama tetap terbaca tanpa mengecil. */}
            <div className="-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0">
              <Table className="min-w-[22rem]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10 sm:w-12">#</TableHead>
                    <TableHead>Pemain</TableHead>
                    <TableHead className="text-center">Juara</TableHead>
                    <TableHead className="hidden text-center sm:table-cell">Set M</TableHead>
                    <TableHead className="text-center">Ronde M</TableHead>
                    <TableHead className="hidden text-center sm:table-cell">Ronde K</TableHead>
                    <TableHead className="text-center">Apollo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leaderboard === undefined && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-sm text-muted-foreground sm:hidden">
                        Memuat…
                      </TableCell>
                      <TableCell colSpan={7} className="hidden text-center text-sm text-muted-foreground sm:table-cell">
                        Memuat…
                      </TableCell>
                    </TableRow>
                  )}
                  {leaderboard?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-sm text-muted-foreground sm:hidden">
                        Belum ada data turnamen. Menangkan turnamen untuk masuk papan peringkat.
                      </TableCell>
                      <TableCell colSpan={7} className="hidden text-center text-sm text-muted-foreground sm:table-cell">
                        Belum ada data turnamen. Daftar dan menangkan turnamen untuk masuk papan
                        peringkat.
                      </TableCell>
                    </TableRow>
                  )}
                  {leaderboard?.map((row: Row, i: number) => (
                    <TableRow
                      key={row.userId}
                      className={user?._id === row.userId ? "bg-primary/5" : ""}
                    >
                      <TableCell>{rankIcon(i)}</TableCell>
                      <TableCell className="max-w-[8.5rem] truncate font-medium sm:max-w-none">
                        {row.name}
                      </TableCell>
                      <TableCell className="text-center font-semibold text-gold">
                        {row.tournamentsWon}
                      </TableCell>
                      <TableCell className="hidden text-center sm:table-cell">{row.setsWon}</TableCell>
                      <TableCell className="text-center">{row.roundsWon}</TableCell>
                      <TableCell className="hidden text-center text-muted-foreground sm:table-cell">
                        {row.roundsLost}
                      </TableCell>
                      <TableCell className="text-center">
                        {row.apolloCount > 0 ? `✨ ${row.apolloCount}` : row.apolloCount}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              Urutan berdasarkan jumlah juara turnamen, lalu set menang, ronde menang, dan Apollo.
              Hasil melawan bot tidak dihitung.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
