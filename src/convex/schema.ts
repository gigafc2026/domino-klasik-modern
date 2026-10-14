import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { Infer, v } from "convex/values";

// default user roles. can add / remove based on the project as needed
export const ROLES = {
  ADMIN: "admin",
  USER: "user",
  MEMBER: "member",
} as const;

export const roleValidator = v.union(
  v.literal(ROLES.ADMIN),
  v.literal(ROLES.USER),
  v.literal(ROLES.MEMBER),
);
export type Role = Infer<typeof roleValidator>;

const schema = defineSchema(
  {
    // default auth tables using convex auth.
    ...authTables, // do not remove or modify

    // the users table is the default users table that is brought in by the authTables
    users: defineTable({
      name: v.optional(v.string()), // name of the user. do not remove
      username: v.optional(v.string()), // username unik saat registrasi (disimpan lowercase)
      image: v.optional(v.string()), // image of the user. do not remove
      email: v.optional(v.string()), // email of the user. do not remove
      emailVerificationTime: v.optional(v.number()), // email verification time. do not remove
      isAnonymous: v.optional(v.boolean()), // is the user anonymous. do not remove

      role: v.optional(roleValidator), // role of the user. do not remove
      // Sanksi: kode room yang ditinggalkan pemain di tengah permainan.
      // Selama terisi, pemain hanya boleh kembali ke room tersebut.
      leftRoomCode: v.optional(v.string()),
    })
      .index("email", ["email"]) // index for the email. do not remove or modify
      .index("by_username", ["username"]), // lookup username saat registrasi

    // ── Berita ────────────────────────────────────────────────────────────
    news: defineTable({
      title: v.string(),
      summary: v.string(),
      content: v.string(),
      category: v.string(), // "Turnamen" | "Event" | "Pengumuman" | "Tips"
      author: v.string(),
      imageEmoji: v.optional(v.string()),
      published: v.boolean(),
      publishedAt: v.optional(v.number()),
      createdAt: v.number(),
      updatedAt: v.number(),
    }).index("by_published", ["published"]),

    // ── Turnamen (pendaftaran selalu gratis) ──────────────────────────────
    tournaments: defineTable({
      name: v.string(),
      description: v.string(),
      prizePool: v.string(), // teks bebas, mis. "Rp 500.000"
      startsAt: v.number(),
      maxPlayers: v.number(),
      // "cancelled" = otomatis dibatalkan saat tutup pendaftaran (T-5 menit)
      // karena kuota peserta (user + bot) tidak terpenuhi.
      status: v.union(
        v.literal("open"),
        v.literal("ongoing"),
        v.literal("completed"),
        v.literal("cancelled"),
      ),
      winnerId: v.optional(v.id("users")),
      // Bagan pertandingan — dibagi otomatis pada T-5 menit bila kuota penuh.
      // Tiap entri = satu meja (4 kursi): playerIds = alokasi peserta manusia
      // per kursi (null = bot/kosong), botSlots = kursi yang diisi bot.
      bracket: v.optional(
        v.array(
          v.object({
            no: v.number(),
            code: v.string(),
            playerIds: v.array(v.union(v.id("users"), v.null())),
            botSlots: v.array(v.number()),
          }),
        ),
      ),
      // Model pendaftaran: "single" = 1v3 daftar mandiri, "partner" = 2v2 lewat tim.
      type: v.optional(v.union(v.literal("single"), v.literal("partner"))),
      // Peserta bot buatan admin — untuk menguji alur turnamen tanpa pemain sungguhan.
      // single = jumlah bot pemain, partner = jumlah tim bot.
      bots: v.optional(v.number()),
      createdAt: v.number(),
    }).index("by_status", ["status"]),

    tournamentRegistrations: defineTable({
      tournamentId: v.id("tournaments"),
      userId: v.id("users"),
      // Diisi untuk turnamen partner (didafatarkan kapten untuk seluruh anggota tim).
      teamId: v.optional(v.id("teams")),
      createdAt: v.number(),
    })
      .index("by_tournament", ["tournamentId"])
      .index("by_user", ["userId"])
      .index("by_team", ["teamId"])
      .index("by_tournament_user", ["tournamentId", "userId"]),

    // ── Tim turnamen partner (2 pemain: kapten + 1 anggota) ──────────────
    teams: defineTable({
      name: v.string(),
      captainId: v.id("users"),
      memberIds: v.array(v.id("users")), // diawali kapten, maksimal 2 orang
      createdAt: v.number(),
    })
      .index("by_captain", ["captainId"])
      .index("by_name", ["name"]),

    // Undangan bergabung ke tim, dikirim berdasarkan username.
    teamInvites: defineTable({
      teamId: v.id("teams"),
      inviterId: v.id("users"),
      inviteeId: v.id("users"),
      status: v.union(
        v.literal("pending"),
        v.literal("accepted"),
        v.literal("declined"),
      ),
      createdAt: v.number(),
    })
      .index("by_team", ["teamId"])
      .index("by_invitee", ["inviteeId"])
      .index("by_team_invitee", ["teamId", "inviteeId"]),

    // ── Statistik domino per user (dasar peringkat turnamen) ──────────────
    userGameStats: defineTable({
      userId: v.id("users"),
      roundsWon: v.number(),
      roundsLost: v.number(),
      apolloCount: v.number(),
      setsWon: v.number(),
      setsLost: v.number(),
      tournamentsWon: v.number(),
      updatedAt: v.number(),
    })
      .index("by_user", ["userId"])
      .index("by_rounds_won", ["roundsWon"])
      .index("by_apollo", ["apolloCount"]),

    // ── Pengaturan aplikasi (mis. tampilan meja & batu domino pilihan admin) ─
    settings: defineTable({
      key: v.string(), // kunci pengaturan, mis. "appearance"
      theme: v.optional(v.string()), // id theme meja & batu domino
      landing: v.optional(v.string()), // id tema LANDING PAGE (key "site")
      tileStyle: v.optional(v.string()), // id tema BATU domino (menu "Tema Batu")
      tileSize: v.optional(v.string()), // id ukuran batu domino (menu "Tema Batu")
      // Nilai numerik pengaturan lain, mis. waktu berpikir bot (detik) pada key "botThinking".
      value: v.optional(v.number()),
      updatedAt: v.number(),
    }).index("by_key", ["key"]),

    // ── Ruang latihan online 2v2 (pemain lain, real-time via Convex) ──────
    // `state` = JSON GameState dari src/lib/domino/game.ts (satu sumber aturan).
    practiceRooms: defineTable({
      code: v.string(), // kode internal (untuk tautan ?kode=, tampilan opsional)
      title: v.optional(v.string()), // judul/nama ruang yang diberikan admin
      mode: v.optional(v.union(v.literal("ganda"), v.literal("single"))), // mode permainan (default ganda/2v2)
      status: v.union(v.literal("waiting"), v.literal("playing"), v.literal("finished")),
      playerIds: v.array(v.union(v.id("users"), v.null())), // len 4: 0 bawah, 1 kanan, 2 atas, 3 kiri
      botSlots: v.array(v.number()), // slot yang diisi bot (latihan campuran)
      absentSlots: v.optional(v.array(v.number())), // kursi pemain yang keluar di tengah permainan
      createdBy: v.optional(v.id("users")), // admin pembuat ruang (mode user vs user)
      // Diisi bila meja ini bagian dari turnamen — khusus peserta terdaftar.
      tournamentId: v.optional(v.id("tournaments")),
      state: v.optional(v.string()), // JSON GameState
      updatedAt: v.number(),
    })
      .index("by_code", ["code"])
      .index("by_status", ["status"]),
  },
  {
    schemaValidation: false,
  },
);

export default schema;
