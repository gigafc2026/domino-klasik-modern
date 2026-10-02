// Pilihan logo Orado Metro — pengunjung memilih dulu sebelum dipasang
// ke tampilan web (header, halaman masuk, favicon).
import logoJalur from "@/assets/logo-options/jalur.svg";
import logoMonogram from "@/assets/logo-options/monogram.svg";
import logoPeron from "@/assets/logo-options/peron.svg";
import logoStasiun from "@/assets/logo-options/stasiun.svg";

export type LogoOption = { id: string; label: string; hint: string; src: string };

export const LOGO_OPTIONS: LogoOption[] = [
  { id: "stasiun", label: "Stasiun", hint: "Lingkaran ala papan stasiun", src: logoStasiun },
  { id: "monogram", label: "Monogram", hint: "Inisial OM bertitik domino", src: logoMonogram },
  { id: "peron", label: "Peron", hint: "Ubin domino di jalur emas", src: logoPeron },
  { id: "jalur", label: "Jalur", hint: "Rute metro berstasiun domino", src: logoJalur },
];

const KEY = "orao.logoId";

/** Logo bawaan situs — berlaku untuk semua pengunjung tanpa perlu memilih. */
export const DEFAULT_LOGO_ID = "monogram";

/** ID logo yang sedang dipilih pengunjung (null = belum memilih / logo bawaan). */
export function getSelectedLogoId(): string | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return LOGO_OPTIONS.some((o) => o.id === raw) ? raw : null;
  } catch {
    return null;
  }
}

/** Simpan pilihan logo (null = kembali ke logo bawaan). */
export function setSelectedLogoId(id: string | null) {
  try {
    if (id) window.localStorage.setItem(KEY, id);
    else window.localStorage.removeItem(KEY);
  } catch {
    /* abaikan */
  }
}

/** URL aset logo aktif: pilihan pengunjung bila ada, jika tidak logo default. */
export function getSelectedLogoSrc(): string | null {
  const id = getSelectedLogoId() ?? DEFAULT_LOGO_ID;
  return LOGO_OPTIONS.find((o) => o.id === id)?.src ?? null;
}

/** Ganti favicon sesuai pilihan (null = favicon bawaan /logo.svg). */
export function applyFavicon(src: string | null) {
  try {
    const link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    if (link) link.href = src ?? "/logo.svg";
  } catch {
    /* abaikan */
  }
}
