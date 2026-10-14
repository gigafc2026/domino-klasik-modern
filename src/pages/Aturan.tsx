import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, BookOpen } from "lucide-react";
import { Link } from "react-router";

const SECTIONS: { title: string; items: string[] }[] = [
  {
    title: "Istilah Penting",
    items: [
      "Balak — batu dengan jumlah titik sama di kedua sisi (0-0 sampai 6-6).",
      "Shuffle — proses mengacak batu sebelum dibagikan.",
      "Lewat / Pass — melewatkan giliran karena tidak punya batu yang cocok.",
      "Batu Macet / Beradu — permainan berhenti karena tak ada batu yang bisa dimainkan.",
      "Ronde — satu kali shuffle batu, diawali penurunan balak wajib.",
      "Set — kumpulan ronde sampai salah satu pihak menang.",
      "Pass Palsu — menyatakan pass padahal punya batu cocok (diblokir sistem).",
      "Apollo — kemenangan 2 set sekaligus bila lawan tetap 0 poin.",
    ],
  },
  {
    title: "Pemain Pertama Tiap Ronde",
    items: [
      "Ronde 1: pemain yang memegang Balak Kosong (0-0).",
      "Ronde 2: pemegang Balak 1 (1-1); ronde berikutnya balak 2, 3, dan seterusnya.",
      "Setelah Balak 6, kembali ke Balak Kosong bila set belum berakhir.",
      "Aturan reset dari awal setiap set baru.",
    ],
  },    {
      title: "Prosedur Permainan",
      items: [
        "Batu pertama diletakkan lurus menghadap partner.",
        "Permainan dilanjutkan bergiliran ke kanan (berlawanan arah jarum jam).",
        "Batu diletakkan di salah satu ujung yang sesuai seri batu yang ada.",
        "Pemain dengan 5–6 balak berhak minta shuffle ulang (otomatis di sini); melanjutkan berarti ronde sah.",
      ],
    },
  {
    title: "Akhir Ronde & Pemenang",
    items: [
      "Ronde berakhir bila seseorang menghabiskan batu atau terjadi beradu.",
      "Pemenang habis batu: pemain yang habis lebih dulu.",
      "Beradu: penutup menang bila titiknya paling kecil; seri menguntungkan lawan.",
      "Balak kosong mati dihitung 13 titik bila semua seri kosong telah turun kecuali balak kosong.",
    ],
  },
  {
    title: "Perhitungan Poin",
    items: [
      "Habis normal: poin = total titik sisa tangan tim lawan.",
      "Habis dua ujung cocok: poin = 2× titik sisa lawan.",
      "Habis balak sempurna: titik sisa lawan + 50 poin.",
      "Beradu menang: seluruh titik sisa di meja menjadi poin pemenang.",
      "Beradu seri: poin separuh sisa batu untuk lawan (aturan single: 11 poin bila ganda).",
      "Beradu kalah: 2× seluruh titik sisa untuk tim lawan.",
      "Tujuh balak / satu seri lengkap: langsung menang set dengan skor 101 (Apollo tidak berlaku).",
    ],
  },    {
      title: "Set & Penalti",
      items: [
        "Tim yang lebih dulu mencapai 101 poin memenangkan 1 set.",
        "Apollo: menang 101–0 memenangkan 2 set sekaligus (tidak berlaku di ronde pertama).",
        "Set tidak dibatasi jumlah ronde — setelah Balak 6, kembali ke Balak Kosong hingga 101 tercapai.",      "Batas waktu 30 detik per giliran — mode 2v2: kena penalti +11 poin untuk tim lawan.",
    ],
  },
  {
    title: "Mode Single (FFA · 4 Pemain)",
    items: [
      "4 pemain bebas (FFA) — skor individual, bukan beregu.",
      "Menang: pertama mencapai 101 poin. Setelah Ronde 7 wajib 101 — ronde berlanjut (Ronde 8 otomatis Balak 0).",
      "Saat seri di 101 → tiebreak: titik sisa paling sedikit → batu paling sedikit → seri (suit) terkecil.",
      "Membuat lawan pass (termasuk saat beradu): +7 poin untuk yang menurunkan batu.",
      "Habis normal: + jumlah titik sisa 3 lawan.",
      "Habis dua ujung cocok: 2× jumlah titik sisa lawan.",
      "Habis balak sempurna: titik sisa lawan + 50 bonus.",
      "Beradu menang: pemenang ambil semua titik sisa di meja (termasuk batu sendiri).",
      "Beradu seri: pemegang seri (selain penutup) — bila 1 penerima: ½ semua titik sisa; bila banyak: +11 masing-masing.",
      "Batas waktu 30 detik: TANPA penalti poin & tanpa pass — batu rekomendasi versi bot otomatis diturunkan ke meja, lalu giliran dilanjutkan ke pemain berikutnya.",
      "Sisa 5 detik giliran berbunyi detikan (makin tinggi tiap detik) agar pemain sadar waktu.",
    ],
  },
];

export default function Aturan() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 pt-safe backdrop-blur">
        <div className="mx-auto flex w-full max-w-4xl items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4">
          <Button variant="ghost" size="icon" className="size-10 shrink-0" asChild>
            <Link to="/" aria-label="Kembali ke beranda">
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <h1 className="flex min-w-0 items-center gap-2 text-base font-semibold tracking-tight sm:text-lg">
            <BookOpen className="size-5 shrink-0 text-primary" />
            <span className="truncate">Aturan Domino Klasik</span>
          </h1>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl px-3 py-5 sm:px-4 sm:py-8">
        <p className="mb-5 max-w-2xl text-sm leading-6 text-muted-foreground sm:mb-6">
          Aturan lengkap yang diterapkan sistem di meja Domino Klasik. Semua perhitungan — dari balak
          pembuka hingga Apollo — dieksekusi otomatis.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          {SECTIONS.map((s) => (
            <Card key={s.title} className="shadow-soft">
              <CardContent className="pt-6">
                <Badge variant="secondary" className="mb-3 text-[10px]">
                  {s.title}
                </Badge>
                <ul className="space-y-2">
                  {s.items.map((item, i) => (
                    <li key={i} className="flex gap-2 text-xs leading-5 text-muted-foreground">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary/60" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}
