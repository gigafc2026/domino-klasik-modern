/**
 * Jingle pembuka halaman landing — diputar SATU KALI saat pengunjung membuka
 * tampilan awal web (sekali per sesi tab).
 *
 * Sumber audio: /jingle-orado.mp3 (atau .wav) di folder `public`.
 * Bila file yang dipasang berdurasi penuh (≥ 60 detik), hanya bagian
 * detik 0:37 sampai menit 1 detik 10 (1:10) yang diputar; bila file sudah
 * berupa potongan pendek, diputar apa adanya.
 *
 * Catatan: browser memblokir autoplay tanpa gestur pengunjung — bila diblokir,
 * jingle menunggu gestur pertama (klik/tekan tombol) lalu berbunyi sekali.
 */

const SOURCES = ["/jingle-orado.mp3", "/jingle-orado.wav"];
const SESSION_KEY = "orao.jinglePlayed";
const FROM_SEC = 37; // detik 37
const TO_SEC = 70; // menit 1 detik 10

let started = false;

function markPlayed() {
  try {
    window.sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    /* abaikan */
  }
}

export function playLandingJingleOnce() {
  if (started) return;
  try {
    if (window.sessionStorage.getItem(SESSION_KEY)) return;
  } catch {
    /* sessionStorage bisa diblokir — tetap lanjut */
  }
  started = true;

  const audio = new Audio();
  audio.preload = "auto";

  // Hentikan di menit 1 detik 10 (berlaku untuk file durasi penuh).
  const onTime = () => {
    if (audio.currentTime >= TO_SEC) {
      audio.pause();
      audio.removeEventListener("timeupdate", onTime);
    }
  };
  audio.addEventListener("timeupdate", onTime);

  const begin = () => {
    // File utuh (≥60 dtk) → mulai dari detik 37; file potongan → dari awal.
    if (Number.isFinite(audio.duration) && audio.duration >= 60 && audio.currentTime < FROM_SEC) {
      try {
        audio.currentTime = FROM_SEC;
      } catch {
        /* abaikan */
      }
    }
    audio
      .play()
      .then(markPlayed)
      .catch(() => {
        // Autoplay diblokir → tunggu gestur pertama pengunjung, lalu putar.
        const onGesture = () => {
          audio.play().then(markPlayed).catch(() => undefined);
        };
        window.addEventListener("pointerdown", onGesture, { once: true, capture: true });
        window.addEventListener("keydown", onGesture, { once: true, capture: true });
      });
  };

  const load = (i: number) => {
    if (i >= SOURCES.length) return; // file belum tersedia → diam (tanpa error)
    audio.onerror = () => {
      audio.removeAttribute("src");
      load(i + 1);
    };
    audio.onloadedmetadata = () => {
      begin();
    };
    audio.src = SOURCES[i];
    audio.load();
  };
  load(0);
}
