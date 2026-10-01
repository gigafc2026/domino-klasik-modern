import { ConvexCredentials } from "@convex-dev/auth/providers/ConvexCredentials";
import { createAccount, retrieveAccount } from "@convex-dev/auth/server";
import { Scrypt } from "lucia";
import { api } from "../_generated/api";

/**
 * Provider "password" untuk registrasi & login:
 *   Registrasi : Username + Nama Lengkap + Email + Password
 *   Login      : Email + Password
 *
 * Mirip dengan provider `Password` bawaan Convex Auth, tetapi `authorize`
 * berjalan async sehingga username unik bisa divalidasi ke database
 * (provider `Password` bawaan hanya memanggil `profile` secara sinkron).
 * Password di-hash dengan Scrypt (lucia) — sama dengan provider bawaan.
 */
/**
 * `retrieveAccount` melempar Error("InvalidAccountId") bila akun belum ada
 * (bukan mengembalikan null), jadi harus ditangkap di sini.
 */
async function findAccount(ctx: any, email: string) {
  try {
    return await retrieveAccount(ctx, {
      provider: "password",
      account: { id: email },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("InvalidAccountId")) return null;
    throw err;
  }
}

export const password = ConvexCredentials({
  id: "password",
  authorize: async (credentials, ctx) => {
    const flow = credentials.flow;
    const email = String(credentials.email ?? "").trim().toLowerCase();
    const secret = credentials.password;

    if (!email) throw new Error("Email wajib diisi.");
    if (typeof secret !== "string" || secret.length < 8) {
      throw new Error("Password minimal 8 karakter.");
    }

    if (flow === "signUp") {
      const username = String(credentials.username ?? "")
        .trim()
        .toLowerCase();
      const name = String(credentials.name ?? "").trim();

      if (!/^[a-z0-9_]{3,20}$/.test(username)) {
        throw new Error(
          "Username harus 3-20 karakter (huruf kecil, angka, atau _).",
        );
      }
      if (!name) throw new Error("Nama lengkap wajib diisi.");

      const [taken, existing] = await Promise.all([
        ctx.runQuery(api.users.usernameExists, { username }),
        findAccount(ctx, email),
      ]);
      if (taken) {
        throw new Error("Username sudah dipakai. Pilih username lain.");
      }
      if (existing !== null) {
        throw new Error("Email sudah terdaftar. Gunakan tab Masuk.");
      }

      const { user } = await createAccount(ctx, {
        provider: "password",
        account: { id: email, secret },
        profile: { email, username, name },
        shouldLinkViaEmail: false,
        shouldLinkViaPhone: false,
      });
      return { userId: user._id };
    }

    if (flow === "signIn") {
      try {
        const retrieved = await retrieveAccount(ctx, {
          provider: "password",
          account: { id: email, secret },
        });
        if (retrieved === null) throw new Error("Invalid credentials");
        return { userId: retrieved.user._id };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        // Email tidak terdaftar / password salah / rate limit → pesan seragam.
        if (
          message.includes("InvalidAccountId") ||
          message.includes("InvalidSecret") ||
          message.includes("TooManyFailedAttempts")
        ) {
          if (message.includes("TooManyFailedAttempts")) {
            throw new Error("Terlalu banyak percobaan. Coba lagi nanti.");
          }
          throw new Error("Invalid credentials");
        }
        throw err;
      }
    }

    throw new Error("Alur tidak didukung.");
  },
  crypto: {
    async hashSecret(password) {
      return await new Scrypt().hash(password);
    },
    async verifySecret(password, hash) {
      return await new Scrypt().verify(hash, password);
    },
  },
});
