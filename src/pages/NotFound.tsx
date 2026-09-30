import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { Link } from "react-router";

export default function NotFound() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="flex min-h-screen flex-col items-center justify-center bg-background px-4"
    >
      <div className="text-center">
        <h1 className="text-6xl font-bold tracking-tight">404</h1>
        <p className="mt-3 text-lg font-medium">Halaman tidak ditemukan</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Meja yang Anda cari tidak ada atau sudah ditutup.
        </p>
        <Button className="mt-6" asChild>
          <Link to="/">Kembali ke beranda</Link>
        </Button>
      </div>
    </motion.div>
  );
}
