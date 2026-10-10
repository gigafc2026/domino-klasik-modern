import { cn } from "@/lib/utils";

/**
 * Hitung mundur yang DITAMPILKAN di dialog hasil skor: ronde berikutnya dimulai
 * setelah hitung mundur habis (bila belum ada yang mencapai skor 101).
 */
export function RoundCountdown({ seconds, className }: { seconds: number; className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center justify-center gap-2 rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-xs font-semibold text-gold",
        className,
      )}
    >
      <span>Ronde berikutnya dalam</span>
      <span className="inline-flex min-w-8 items-center justify-center rounded-md bg-gold px-2 py-0.5 text-sm font-black tabular-nums text-black">
        {seconds}
      </span>
      <span>detik</span>
    </div>
  );
}
