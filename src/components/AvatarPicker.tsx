import { useMutation } from "convex/react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AVATAR_OPTIONS, type Gender } from "@/lib/avatars";
import { cn } from "@/lib/utils";

const GROUPS: { label: string; gender: Gender }[] = [
  { label: "Lelaki", gender: "male" },
  { label: "Perempuan", gender: "female" },
];

/** Dialog pilihan foto wajah profil (lelaki / perempuan). */
export function AvatarPicker({
  open,
  onOpenChange,
  current,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  current?: string | null;
}) {
  const setAvatar = useMutation(api.users.setAvatar);

  const pick = async (src: string) => {
    if (src === current) {
      onOpenChange(false);
      return;
    }
    try {
      await setAvatar({ image: src });
      toast.success("Foto profil Anda diperbarui");
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan foto profil");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Ganti foto profil</DialogTitle>
          <DialogDescription>
            Pilih wajah yang mewakili Anda di meja — tersedia foto lelaki dan perempuan.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60dvh] space-y-5 overflow-y-auto pr-1">
          {GROUPS.map((g) => (
            <section key={g.gender}>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {g.label}
              </h4>
              <div className="grid grid-cols-4 gap-3 sm:grid-cols-8 sm:gap-2.5">
                {AVATAR_OPTIONS.filter((a) => a.gender === g.gender).map((a) => {
                  const selected = current === a.src;
                  return (
                    <button
                      key={a.src}
                      type="button"
                      onClick={() => void pick(a.src)}
                      title={selected ? "Foto aktif" : "Pilih foto ini"}
                      className={cn(
                        "group relative size-12 rounded-full outline-none transition focus-visible:ring-2 focus-visible:ring-gold",
                        selected ? "ring-2 ring-gold" : "ring-1 ring-white/15 hover:ring-gold/70",
                      )}
                    >
                      <Avatar className="size-12 rounded-full">
                        <AvatarImage src={a.src} alt="Foto profil" className="object-cover" />
                        <AvatarFallback className="bg-muted text-xs text-muted-foreground">
                          ?
                        </AvatarFallback>
                      </Avatar>
                      {selected && (
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/45">
                          <Check className="size-5 text-gold" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
