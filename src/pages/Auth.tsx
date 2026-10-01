import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import logo from "@/assets/logo.svg";
import {
  ArrowRight,
  AtSign,
  Loader2,
  Lock,
  Mail,
  User,
  UserX,
} from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

interface AuthProps {
  redirectAfterAuth?: string;
}

function resolveRedirectAfterAuth(returnTo: string | null, fallback = "/lobby") {
  if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) {
    return returnTo;
  }
  return fallback;
}

/** Pesan error ramah pengguna dari error signIn Convex Auth. */
function authErrorMessage(error: unknown, fallback: string): string {
  const msg = error instanceof Error ? error.message : "";
  if (msg.includes("Username sudah")) {
    return "Username sudah dipakai. Pilih username lain.";
  }
  if (msg.includes("Username harus")) {
    return "Username harus 3-20 karakter (huruf kecil, angka, atau _).";
  }
  if (msg.includes("Nama lengkap")) return "Nama lengkap wajib diisi.";
  if (msg.includes("Email wajib")) return "Email wajib diisi.";
  if (msg.includes("Email sudah terdaftar")) {
    return "Email sudah terdaftar. Gunakan tab Masuk.";
  }
  if (msg.includes("Password minimal")) return "Password minimal 8 karakter.";
  if (msg.toLowerCase().includes("invalid credentials")) {
    return "Email atau password salah.";
  }
  return fallback;
}

const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;

function Auth({ redirectAfterAuth }: AuthProps = {}) {
  const { isLoading: authLoading, isAuthenticated, signIn } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = resolveRedirectAfterAuth(
    searchParams.get("returnTo"),
    redirectAfterAuth,
  );
  const [mode, setMode] = useState<"masuk" | "daftar">("masuk");
  // Saat terisi, tab Masuk menampilkan langkah OTP (kirim kode ke email ini).
  const [otpEmail, setOtpEmail] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      navigate(redirect);
    }
  }, [authLoading, isAuthenticated, navigate, redirect]);

  const switchMode = (value: string) => {
    setMode(value as "masuk" | "daftar");
    setOtpEmail(null);
    setOtp("");
    setError(null);
  };

  // ── Masuk dengan email + password ────────────────────────────────────────
  const handlePasswordSignIn = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      await signIn("password", {
        flow: "signIn",
        email: String(formData.get("email") ?? ""),
        password: String(formData.get("password") ?? ""),
      });
      navigate(redirect);
    } catch (error) {
      console.error("Password sign-in error:", error);
      setError(authErrorMessage(error, "Email atau password salah."));
      setIsLoading(false);
    }
  };

  // ── Registrasi: Username + Nama Lengkap + Email + Password ──────────────
  const handleRegister = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      const username = String(formData.get("username") ?? "").trim();
      const name = String(formData.get("name") ?? "").trim();
      const email = String(formData.get("email") ?? "").trim();
      const password = String(formData.get("password") ?? "");

      if (!USERNAME_RE.test(username)) {
        throw new Error(
          "Username harus 3-20 karakter dan hanya boleh huruf, angka, atau _.",
        );
      }
      if (!name) throw new Error("Nama lengkap wajib diisi.");
      if (password.length < 8) {
        throw new Error("Password minimal 8 karakter.");
      }

      await signIn("password", {
        flow: "signUp",
        username,
        name,
        email,
        password,
      });
      navigate(redirect);
    } catch (error) {
      console.error("Registration error:", error);
      setError(
        authErrorMessage(error, "Gagal mendaftar. Periksa data Anda."),
      );
      setIsLoading(false);
    }
  };

  // ── OTP via email (alur lama, tetap tersedia) ────────────────────────────
  const otpEmailInputRef = useRef<HTMLInputElement>(null);

  const sendOtpEmail = async () => {
    const email = otpEmailInputRef.current?.value.trim();
    if (!email) return;
    setIsLoading(true);
    setError(null);
    try {
      await signIn("email-otp", { email });
      setOtpEmail(email);
      setIsLoading(false);
    } catch (error) {
      console.error("Email sign-in error:", error);
      setError(
        authErrorMessage(error, "Gagal mengirim kode verifikasi. Coba lagi."),
      );
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      await signIn("email-otp", formData);
      navigate(redirect);
    } catch (error) {
      console.error("OTP verification error:", error);
      setError("Kode verifikasi yang Anda masukkan salah.");
      setIsLoading(false);
      setOtp("");
    }
  };

  const handleGuestLogin = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signIn("anonymous");
      navigate(redirect);
    } catch (error) {
      console.error("Guest login error:", error);
      setError("Gagal masuk sebagai tamu. Coba lagi.");
      setIsLoading(false);
    }
  };

  const showOtpStep = mode === "masuk" && otpEmail !== null;

  return (
    <div className="flex min-h-screen flex-col">
      {/* Auth Content */}
      <div className="flex flex-1 items-center justify-center">
        <div className="flex h-full flex-col items-center justify-center">
          <Card className="w-full min-w-[350px] max-w-[400px] border pb-0 shadow-soft">
            <CardHeader className="text-center">
              <div className="flex justify-center">
                <img
                  src={logo}
                  alt="Logo Domino Klasik"
                  width={64}
                  height={64}
                  className="mb-4 mt-4 cursor-pointer rounded-lg"
                  onClick={() => navigate("/")}
                />
              </div>
              <CardTitle className="text-xl">
                {mode === "daftar"
                  ? "Buat Akun Domino Klasik"
                  : "Masuk ke Meja Domino"}
              </CardTitle>
              <CardDescription>
                {mode === "daftar"
                  ? "Daftar gratis untuk bermain vs bot atau pemain lain"
                  : "Login diperlukan untuk bermain dan mengikuti turnamen"}
              </CardDescription>
              {!showOtpStep && (
                <Tabs value={mode} onValueChange={switchMode} className="mt-2">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger
                      value="masuk"
                      className="data-[state=active]:bg-gold data-[state=active]:text-emerald-950"
                    >
                      Masuk
                    </TabsTrigger>
                    <TabsTrigger
                      value="daftar"
                      className="data-[state=active]:bg-gold data-[state=active]:text-emerald-950"
                    >
                      Daftar
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              )}
            </CardHeader>

            {mode === "daftar" ? (
              /* ── Form Registrasi ───────────────────────────────────────── */
              <form onSubmit={handleRegister}>
                <CardContent className="space-y-3">
                  <div className="relative">
                    <AtSign className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      name="username"
                      placeholder="Username"
                      autoComplete="username"
                      className="pl-9"
                      disabled={isLoading}
                      required
                    />
                  </div>
                  <div className="relative">
                    <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      name="name"
                      placeholder="Nama Lengkap"
                      autoComplete="name"
                      className="pl-9"
                      disabled={isLoading}
                      required
                    />
                  </div>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      name="email"
                      placeholder="nama@contoh.com"
                      type="email"
                      autoComplete="email"
                      className="pl-9"
                      disabled={isLoading}
                      required
                    />
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      name="password"
                      placeholder="Password (min. 8 karakter)"
                      type="password"
                      autoComplete="new-password"
                      className="pl-9"
                      disabled={isLoading}
                      required
                    />
                  </div>
                  {error && <p className="text-sm text-destructive">{error}</p>}
                  <p className="text-xs text-muted-foreground">
                    Username bersifat unik. Nama lengkap tampil di meja
                    permainan.
                  </p>
                </CardContent>
                <CardFooter className="flex-col gap-2">
                  <Button
                    type="submit"
                    className="w-full bg-gold text-emerald-950 hover:bg-gold/90"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Mendaftar…
                      </>
                    ) : (
                      <>
                        Daftar &amp; Main
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </>
                    )}
                  </Button>
                </CardFooter>
              </form>
            ) : showOtpStep ? (
              /* ── Langkah OTP ───────────────────────────────────────────── */
              <>
                <CardHeader className="mt-4 pt-0 text-center">
                  <CardTitle>Cek email Anda</CardTitle>
                  <CardDescription>
                    Kami mengirim kode ke {otpEmail}
                  </CardDescription>
                </CardHeader>
                <form onSubmit={handleOtpSubmit}>
                  <CardContent className="pb-4">
                    <input type="hidden" name="email" value={otpEmail ?? ""} />
                    <input type="hidden" name="code" value={otp} />

                    <div className="flex justify-center">
                      <InputOTP
                        value={otp}
                        onChange={setOtp}
                        maxLength={6}
                        disabled={isLoading}
                        onKeyDown={(e) => {
                          if (
                            e.key === "Enter" &&
                            otp.length === 6 &&
                            !isLoading
                          ) {
                            const form = (e.target as HTMLElement).closest(
                              "form",
                            );
                            if (form) {
                              form.requestSubmit();
                            }
                          }
                        }}
                      >
                        <InputOTPGroup>
                          {Array.from({ length: 6 }).map((_, index) => (
                            <InputOTPSlot key={index} index={index} />
                          ))}
                        </InputOTPGroup>
                      </InputOTP>
                    </div>
                    {error && (
                      <p className="mt-2 text-center text-sm text-destructive">
                        {error}
                      </p>
                    )}
                    <p className="mt-4 text-center text-sm text-muted-foreground">
                      Tidak menerima kode?{" "}
                      <Button
                        variant="link"
                        className="h-auto p-0"
                        onClick={() => {
                          setOtpEmail(null);
                          setOtp("");
                          setError(null);
                        }}
                      >
                        Coba lagi
                      </Button>
                    </p>
                  </CardContent>
                  <CardFooter className="flex-col gap-2">
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={isLoading || otp.length !== 6}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Memverifikasi…
                        </>
                      ) : (
                        <>
                          Verifikasi kode
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setOtpEmail(null);
                        setOtp("");
                        setError(null);
                      }}
                      disabled={isLoading}
                      className="w-full"
                    >
                      Gunakan email lain
                    </Button>
                  </CardFooter>
                </form>
              </>
            ) : (
              /* ── Masuk dengan password ─────────────────────────────────── */
              <form onSubmit={handlePasswordSignIn}>
                <CardContent className="space-y-3">
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      name="email"
                      placeholder="nama@contoh.com"
                      type="email"
                      autoComplete="email"
                      className="pl-9"
                      disabled={isLoading}
                      required
                    />
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      name="password"
                      placeholder="Password"
                      type="password"
                      autoComplete="current-password"
                      className="pl-9"
                      disabled={isLoading}
                      required
                    />
                  </div>
                  {error && <p className="text-sm text-destructive">{error}</p>}

                  <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Masuk…
                      </>
                    ) : (
                      <>
                        Masuk
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </>
                    )}
                  </Button>

                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-card px-2 text-muted-foreground">
                        atau
                      </span>
                    </div>
                  </div>

                  <div className="relative flex items-center gap-2">
                    <div className="relative flex-1">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        ref={otpEmailInputRef}
                        placeholder="Atau masuk dengan kode OTP ke email"
                        type="email"
                        autoComplete="email"
                        className="pl-9"
                        disabled={isLoading}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            void sendOtpEmail();
                          }
                        }}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={isLoading}
                      title="Kirim kode OTP"
                      onClick={() => void sendOtpEmail()}
                    >
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="h-4 w-4" />
                      )}
                    </Button>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={handleGuestLogin}
                    disabled={isLoading}
                  >
                    <UserX className="mr-2 h-4 w-4" />
                    Masuk sebagai Tamu
                  </Button>

                  <p className="text-center text-sm text-muted-foreground">
                    Belum punya akun?{" "}
                    <Button
                      type="button"
                      variant="link"
                      className="h-auto p-0"
                      onClick={() => switchMode("daftar")}
                    >
                      Daftar sekarang
                    </Button>
                  </p>
                </CardContent>
              </form>
            )}

            <div className="rounded-b-lg border-t bg-muted px-6 py-4 text-center text-xs text-muted-foreground">
              Dilindungi oleh{" "}
              <a
                href="https://freebuff.com"
                target="_blank"
                rel="noopener noreferrer"
                className="underline transition-colors hover:text-primary"
              >
                freebuff.com
              </a>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function AuthPage(props: AuthProps) {
  return (
    <Suspense>
      <Auth {...props} />
    </Suspense>
  );
}
