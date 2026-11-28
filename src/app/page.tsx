import Link from "next/link";
import CheckoutBoard from "@/components/CheckoutBoard";
import SponsorSection from "@/components/SponsorSection";
import { Mail, MessageCircle, ShieldCheck, ArrowDown } from "lucide-react";

export default function HomePage() {
  // Ganti nomor WhatsApp Admin di bawah ini (format 628xxx)
  const waAdminNumber = "6281234567890";
  const waMessage = encodeURIComponent(
    "Halo Admin PBSI Jatim, saya ingin bertanya terkait pembayaran pendaftaran event badminton."
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Hero Section Gradien Hijau-Kuning PBSI */}
      <div className="relative overflow-hidden bg-gradient-to-b from-emerald-700 via-emerald-600 to-lime-500 pb-16 pt-6 text-white">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-yellow-300/25 blur-3xl" />

        {/* Floating Pill Navbar */}
        <header className="relative z-20 mx-auto max-w-5xl px-4">
          <nav className="flex items-center justify-between rounded-full border border-white/15 bg-emerald-950/85 px-3 py-2 shadow-xl backdrop-blur-md">
            <Link href="/" className="flex items-center gap-2.5 pl-2">
              <img
                src="/logo-pbsi.png"
                alt="Logo PBSI"
                className="h-8 w-8 rounded-full bg-white p-0.5 object-contain"
              />
              <span className="text-sm font-bold tracking-tight text-white">
                PBSI Jatim Event
              </span>
            </Link>

            <div className="flex items-center gap-2">
              <a
                href="#checkout"
                className="hidden rounded-full px-3.5 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-white/10 hover:text-white sm:inline-block"
              >
                Daftar Peserta
              </a>
              <a
                href="#kontak"
                className="hidden rounded-full px-3.5 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-white/10 hover:text-white sm:inline-block"
              >
                Kontak
              </a>
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-full bg-yellow-400 px-4 py-1.5 text-xs font-bold text-emerald-950 shadow-sm transition hover:bg-yellow-300"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin
              </Link>
            </div>
          </nav>
        </header>

        {/* Konten Tengah Hero */}
        <section className="relative z-10 mx-auto mt-10 max-w-4xl px-4 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-yellow-300/40 bg-white/95 p-2 shadow-lg">
            <img
              src="/logo-pbsi.png"
              alt="PBSI"
              className="h-full w-full object-contain"
            />
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white md:text-5xl">
            Pembayaran Kejuaraan PBSI,{" "}
            <span className="border-b-2 border-dotted border-yellow-300 text-yellow-300">
              cepat
            </span>
            <br />
            mandiri atau per klub.
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-emerald-50 md:text-base">
            Pilih event kejuaraan, cari nama atlet atau klub Anda, centang satu
            atau banyak peserta sekaligus, lalu bayar otomatis via Solosmartpay.
          </p>

          <div className="mt-6">
            <a
              href="#checkout"
              className="inline-flex items-center gap-2 rounded-full bg-yellow-400 px-6 py-3 text-sm font-extrabold text-emerald-950 shadow-lg transition hover:bg-yellow-300"
            >
              Cari & Bayar Peserta <ArrowDown className="h-4 w-4" />
            </a>
          </div>
        </section>
      </div>

      {/* Konten Utama */}
      <div className="flex-1">
        {/* Slot Banner Iklan Sponsor (Tampil jika Super Admin menambahkan banner) */}
        <SponsorSection mode="BANNER" />

        {/* Section Daftar Peserta & Checkout ala Shopee */}
        <main id="checkout" className="relative z-10 mx-auto max-w-5xl px-4 py-8">
          <CheckoutBoard />
        </main>

        {/* Slot Logo Partner Resmi */}
        <SponsorSection mode="PARTNER" />
      </div>

      {/* Footer Kontak Resmi PBSI Jatim */}
      <footer
        id="kontak"
        className="border-t border-emerald-800 bg-emerald-950 text-emerald-100"
      >
        <div className="mx-auto max-w-5xl px-4 py-12">
          <div className="grid gap-8 md:grid-cols-2 md:items-center">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <img
                  src="/logo-pbsi.png"
                  alt="Logo PBSI"
                  className="h-11 w-11 rounded-full bg-white p-1 object-contain"
                />
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    PBSI Jawa Timur
                  </h3>
                  <p className="text-xs text-emerald-300">
                    Portal Resmi Pembayaran Event Badminton
                  </p>
                </div>
              </div>
              <p className="max-w-md text-xs leading-relaxed text-emerald-200/80">
                Ada kendala data atlet belum muncul, status pembayaran belum
                berubah, atau berminat pasang iklan/sponsor? Hubungi panitia
                resmi kami.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row md:justify-end">
              <a
                href={`https://wa.me/${waAdminNumber}?text=${waMessage}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-yellow-400 px-5 py-2.5 text-xs font-extrabold text-emerald-950 shadow-sm transition hover:bg-yellow-300"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Admin
              </a>
              <a
                href="mailto:sekum@pbsijatim.com"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-emerald-700 bg-emerald-900/70 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-800"
              >
                <Mail className="h-4 w-4 text-yellow-300" />
                sekum@pbsijatim.com
              </a>
            </div>
          </div>

          <div className="mt-8 border-t border-emerald-900 pt-6 text-center text-xs text-emerald-400/80">
            © 2026 PBSI Jawa Timur. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}