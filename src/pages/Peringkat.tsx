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
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-4xl items-center gap-3 px-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/lobby">
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <h1 className="flex items-center gap-2 font-semibold tracking-tight">
            <Trophy className="size-5 text-gold" /> Peringkat Turnamen
          </h1>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl px-4 py-8">
        <Card className="shadow-soft">
          <CardContent className="pt-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Papan Peringkat Pemain</h2>
              <Badge variant="secondary" className="text-[10px]">
                Hanya hasil turnamen yang dihitung
              </Badge>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Pemain</TableHead>
                  <TableHead className="text-center">Juara</TableHead>
                  <TableHead className="text-center">Set M</TableHead>
                  <TableHead className="text-center">Ronde M</TableHead>
                  <TableHead className="text-center">Ronde K</TableHead>
                  <TableHead className="text-center">Apollo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaderboard === undefined && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-sm text-muted-foreground">
                      Memuat…
                    </TableCell>
                  </TableRow>
                )}
                {leaderboard?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-sm text-muted-foreground">
                      Belum ada data turnamen. Daftar dan menangkan turnamen untuk masuk papan peringkat.
                    </TableCell>
                  </TableRow>
                )}
                {leaderboard?.map((row: Row, i: number) => (
                  <TableRow key={row.userId} className={user?._id === row.userId ? "bg-primary/5" : ""}>
                    <TableCell>{rankIcon(i)}</TableCell>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell className="text-center font-semibold text-gold">{row.tournamentsWon}</TableCell>
                    <TableCell className="text-center">{row.setsWon}</TableCell>
                    <TableCell className="text-center">{row.roundsWon}</TableCell>
                    <TableCell className="text-center text-muted-foreground">{row.roundsLost}</TableCell>
                    <TableCell className="text-center">
                      {row.apolloCount > 0 ? `✨ ${row.apolloCount}` : row.apolloCount}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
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
