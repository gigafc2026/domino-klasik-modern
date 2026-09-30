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
      image: v.optional(v.string()), // image of the user. do not remove
      email: v.optional(v.string()), // email of the user. do not remove
      emailVerificationTime: v.optional(v.number()), // email verification time. do not remove
      isAnonymous: v.optional(v.boolean()), // is the user anonymous. do not remove

      role: v.optional(roleValidator), // role of the user. do not remove
    }).index("email", ["email"]), // index for the email. do not remove or modify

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
      status: v.union(
        v.literal("open"),
        v.literal("ongoing"),
        v.literal("completed"),
      ),
      winnerId: v.optional(v.id("users")),
      createdAt: v.number(),
    }).index("by_status", ["status"]),

    tournamentRegistrations: defineTable({
      tournamentId: v.id("tournaments"),
      userId: v.id("users"),
      createdAt: v.number(),
    })
      .index("by_tournament", ["tournamentId"])
      .index("by_user", ["userId"])
      .index("by_tournament_user", ["tournamentId", "userId"]),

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
  },
  {
    schemaValidation: false,
  },
);

export default schema;
