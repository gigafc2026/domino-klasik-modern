import { v } from "convex/values";
import { internalMutation } from "./_generated/server";

function hoursFromNow(h: number) {
  return Date.now() + h * 60 * 60 * 1000;
}

/**
 * Seed data contoh (berita & turnamen) — dijalankan dari dashboard admin.
 * User & statistik tidak dihapus; hanya mengisi bila tabel kosong.
 */
export const seed = internalMutation({
  args: { confirm: v.boolean() },
  handler: async (ctx, { confirm }) => {
    if (!confirm) throw new Error("Konfirmasi diperlukan");

    const existingNews = await ctx.db.query("news").first();
    if (!existingNews) {
      const now = Date.now();
      await ctx.db.insert("news", {
        title: "Turnamen Domino Klasik Mingguan Dimulai",
        summary:
          "Daftar gratis dan buktikan strategimu di meja turnamen. Pemenang mendapat gelar juara dan piala.",
        content:
          "Turnamen mingguan Domino Klasik dibuka untuk semua pemain.\n\nPendaftaran sepenuhnya gratis. Setiap peserta bermain mengikuti aturan domino klasik: skor 101 memenangkan satu set, dan Apollo berlaku.\n\nPeringkat hanya dihitung untuk turnamen — pastikan kamu terdaftar sebelum batas waktu pendaftaran.",
        category: "Turnamen",
        author: "Redaksi Domino",
        imageEmoji: "🏆",
        published: true,
        publishedAt: now - 36 * 60 * 60 * 1000,
        createdAt: now - 36 * 60 * 60 * 1000,
        updatedAt: now - 36 * 60 * 60 * 1000,
      });
      await ctx.db.insert("news", {
        title: "Memahami Beradu: Kapan Batu Disebut Macet",
        summary:
          "Beradu terjadi saat tak ada lagi batu yang bisa dimainkan. Kenali cara penentuan pemenangnya.",
        content:
          "Beradu (batu macet) terjadi ketika tidak ada pemain yang memiliki batu sesuai untuk kedua ujung seri di meja.\n\nPada posisi ini, pemain penutup menang bila jumlah titik batunya lebih kecil dari titik batu setiap pemain lawan. Bila seri (draw), poin berpindah ke lawan — pelajari perhitungannya di halaman Aturan.",
        category: "Tips",
        author: "Redaksi Domino",
        imageEmoji: "🁫",
        published: true,
        publishedAt: now - 3 * 24 * 60 * 60 * 1000,
        createdAt: now - 3 * 24 * 60 * 60 * 1000,
        updatedAt: now - 3 * 24 * 60 * 60 * 1000,
      });
      await ctx.db.insert("news", {
        title: "Apollo: Kemenangan Ganda Tanpa Balas",
        summary:
          "Raih 101 poin saat lawan masih 0 dan kamu langsung memenangkan dua set sekaligus.",
        content:
          "Apollo adalah perhitungan kemenangan dua set sekaligus jika dalam satu set pertandingan lawan tidak memperoleh poin sama sekali.\n\nCatatan penting: Apollo tidak berlaku pada ronde pertama dan tidak berlaku untuk kemenangan tujuh balak atau tujuh batu seri sama.",
        category: "Pengumuman",
        author: "Redaksi Domino",
        imageEmoji: "✨",
        published: true,
        publishedAt: now - 6 * 24 * 60 * 60 * 1000,
        createdAt: now - 6 * 24 * 60 * 60 * 1000,
        updatedAt: now - 6 * 24 * 60 * 60 * 1000,
      });
    }

    const existingTournaments = await ctx.db.query("tournaments").first();
    if (!existingTournaments) {
      await ctx.db.insert("tournaments", {
        name: "Piala Balak Emas",
        description:
          "Turnamen pembuka musim: format single, maksimal tujuh ronde per pertandingan, aturan domino klasik penuh.",
        prizePool: "Rp 1.000.000",
        startsAt: hoursFromNow(72),
        maxPlayers: 64,
        status: "open",
        createdAt: Date.now(),
      });
      await ctx.db.insert("tournaments", {
        name: "Kualifikasi Apollo Cup",
        description:
          "Buktikan kamu bisa menutup set tanpa memberi lawan satu poin pun. Gratis ikut.",
        prizePool: "Rp 500.000",
        startsAt: hoursFromNow(168),
        maxPlayers: 32,
        status: "open",
        createdAt: Date.now(),
      });
      await ctx.db.insert("tournaments", {
        name: "Liga Malam Sabtu",
        description:
          "Pertandingan malam minggu dengan papan peringkat langsung setelah setiap babak.",
        prizePool: "Rp 250.000",
        startsAt: hoursFromNow(24),
        maxPlayers: 16,
        status: "open",
        createdAt: Date.now(),
      });
    }
  },
});
