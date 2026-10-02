import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Check, Volume2 } from "lucide-react";
import {
  PASS_VOICES,
  getPassVoice,
  playPass,
  setPassVoice,
  type PassVoice,
} from "@/lib/domino/sounds";
import { cn } from "@/lib/utils";

/**
 * Pemilih suara manusia yang mengatakan "Lewat" — diputar saat pemain tidak
 * memiliki batu apa pun pada gilirannya. Memilih langsung mendengarkan
 * contohnya dan menyimpannya (localStorage).
 */
export function PassVoicePicker({ className }: { className?: string }) {
  const [voice, setVoice] = useState<PassVoice>(() => getPassVoice());
  const active = PASS_VOICES.find((v) => v.id === voice) ?? PASS_VOICES[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className={cn("gap-1.5", className)}>
          <Volume2 className="size-3.5" />
          <span className="max-w-28 truncate">Lewat: {active.label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Suara “Lewat” saat kehabisan batu
        </DropdownMenuLabel>
        {PASS_VOICES.map((v) => (
          <DropdownMenuItem
            key={v.id}
            className="gap-2"
            onClick={() => {
              setVoice(v.id);
              setPassVoice(v.id);
              playPass(v.id); // langsung dengarkan contohnya
            }}
          >
            <Volume2
              className={cn("size-3.5 shrink-0", voice === v.id ? "text-primary" : "opacity-50")}
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{v.label}</span>
              <span className="block truncate text-[11px] text-muted-foreground">{v.hint}</span>
            </span>
            {voice === v.id && <Check className="size-4 shrink-0 text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
