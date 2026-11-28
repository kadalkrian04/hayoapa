"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import AdminFinancePanel from "@/components/AdminFinancePanel";
import AdminPricingPanel from "@/components/AdminPricingPanel";
import AdminSponsorPanel from "@/components/AdminSponsorPanel";
import AdminPaymentSettingsPanel from "@/components/AdminPaymentSettingsPanel";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Lock,
  Plus,
  Calendar,
  MapPin,
  Power,
  LogOut,
  ShieldCheck,
  UserPlus,
  Trash2,
  Wallet,
  Trophy,
  Tag,
  Megaphone,
  CreditCard,
} from "lucide-react";

type AdminTab =
  | "FINANCE"
  | "EVENTS"
  | "PRICING"
  | "UPLOAD"
  | "USERS"
  | "SPONSORS"
  | "PAYMENT";

interface AdminUser {
  id: number;
  username: string;
  role: "SUPER_ADMIN" | "ADMIN";
  created_at?: string;
}

interface Tournament {
  id: number;
  name: string;
  event_date: string;
  location: string;
  is_active: boolean;
  total_participants: number;
  paid_participants: number;
}

interface ParsedParticipant {
  unique_key: string;
  id_pbsi: string;
  nama_depan: string;
  nama_belakang: string;
  tgl_lahir: string;
  gender: string;
  klub: string;
  kota_kab: string;
  propinsi: string;
  tgl_daftar_kej: string;
  yang_mendaftarkan: string;
  partner_id_pbsi: string | null;
  partner_nama_depan: string | null;
  partner_nama_belakang: string | null;
  partner_klub: string | null;
}

interface SheetBatch {
  sheetName: string;
  eventCode: string;
  isGanda: boolean;
  rows: ParsedParticipant[];
  status: "pending" | "uploading" | "done" | "error";
  message?: string;
}

function getCol(row: Record<string, unknown>, targetKey: string): string {
  const foundKey = Object.keys(row).find(
    (k) => k.trim().toUpperCase() === targetKey.toUpperCase()
  );
  if (!foundKey) return "";
  const val = row[foundKey];
  return val !== undefined && val !== null ? String(val).trim() : "";
}

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>("FINANCE");

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");
  const [newName, setNewName] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [creatingEvent, setCreatingEvent] = useState(false);

  const [fileName, setFileName] = useState("");
  const [batches, setBatches] = useState<SheetBatch[]>([]);
  const [uploading, setUploading] = useState(false);
  const [globalError, setGlobalError] = useState("");
  const [globalSuccess, setGlobalSuccess] = useState("");

  const [adminList, setAdminList] = useState<AdminUser[]>([]);
  const [newAdminUser, setNewAdminUser] = useState("");
  const [newAdminPass, setNewAdminPass] = useState("");
  const [newAdminRole, setNewAdminRole] = useState<"ADMIN" | "SUPER_ADMIN">("ADMIN");
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const loadTournaments = async () => {
    const res = await fetch("/api/tournaments?all=true", { cache: "no-store" });
    if (res.status === 401) {
      setCurrentUser(null);
      return;
    }
    const data = await res.json();
    const list: Tournament[] = data.tournaments || [];
    setTournaments(list);
    if (list.length > 0 && !selectedTournamentId) {
      const firstActive = list.find((t) => t.is_active) || list[0];
      setSelectedTournamentId(String(firstActive.id));
    }
  };

  const loadAdminUsers = async () => {
    const res = await fetch("/api/admin/users", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setAdminList(data.users || []);
    }
  };

  const checkSession = async () => {
    setCheckingAuth(true);
    try {
      const res = await fetch("/api/admin/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);
        await loadTournaments();
        if (data.user?.role === "SUPER_ADMIN") {
          await loadAdminUsers();
        }
      } else {
        setCurrentUser(null);
      }
    } catch {
      setCurrentUser(null);
    } finally {
      setCheckingAuth(false);
    }
  };

  useEffect(() => {
    checkSession();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: loginUsername, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Login gagal.");
      } else {
        setLoginUsername("");
        setLoginPassword("");
        setActiveTab("FINANCE");
        await checkSession();
      }
    } catch {
      setLoginError("Gagal terhubung ke server.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    setCurrentUser(null);
    setBatches([]);
    setFileName("");
    setActiveTab("FINANCE");
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError("");
    setGlobalSuccess("");
    setCreatingEvent(true);
    try {
      const res = await fetch("/api/tournaments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          event_date: newDate,
          location: newLocation,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setCurrentUser(null);
        return;
      }
      if (!res.ok) {
        setGlobalError(data.error || "Gagal membuat event.");
      } else {
        setNewName("");
        setNewDate("");
        setNewLocation("");
        setGlobalSuccess(`Event "${data.tournament.name}" berhasil dibuat.`);
        setSelectedTournamentId(String(data.tournament.id));
        await loadTournaments();
      }
    } catch {
      setGlobalError("Gangguan koneksi saat membuat event.");
    } finally {
      setCreatingEvent(false);
    }
  };

  const handleToggleActive = async (t: Tournament) => {
    setGlobalError("");
    setGlobalSuccess("");
    try {
      const res = await fetch("/api/tournaments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: t.id, is_active: !t.is_active }),
      });
      if (res.status === 401) {
        setCurrentUser(null);
        return;
      }
      if (!res.ok) {
        const data = await res.json();
        setGlobalError(data.error || "Gagal mengubah status.");
      } else {
        await loadTournaments();
      }
    } catch {
      setGlobalError("Gangguan jaringan.");
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError("");
    setGlobalSuccess("");
    setCreatingAdmin(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newAdminUser,
          password: newAdminPass,
          role: newAdminRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGlobalError(data.error || "Gagal menambah admin.");
      } else {
        setNewAdminUser("");
        setNewAdminPass("");
        setGlobalSuccess("Akun admin baru berhasil ditambahkan.");
        await loadAdminUsers();
      }
    } catch {
      setGlobalError("Gangguan koneksi.");
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleDeleteAdmin = async (id: number, username: string) => {
    if (!confirm(`Hapus akun admin "${username}"?`)) return;
    const res = await fetch(`/api/admin/users?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setGlobalSuccess(`Akun "${username}" dihapus.`);
      await loadAdminUsers();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setGlobalError("");
    setGlobalSuccess("");
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const parsedBatches: SheetBatch[] = [];

      for (const sheetName of workbook.SheetNames) {
        const eventCode = sheetName.split("-")[0].trim().toUpperCase();
        if (!eventCode) continue;

        const sheet = workbook.Sheets[sheetName];
        const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
          defval: "",
        });

        const isGanda = eventCode.startsWith("G");
        const participants: ParsedParticipant[] = [];

        if (!isGanda) {
          for (const r of rawRows) {
            const idPbsi = getCol(r, "ID PBSI");
            const namaDepan = getCol(r, "NAMA DEPAN");
            if (!idPbsi || !namaDepan) continue;

            participants.push({
              unique_key: idPbsi,
              id_pbsi: idPbsi,
              nama_depan: namaDepan,
              nama_belakang: getCol(r, "NAMA BELAKANG"),
              tgl_lahir: getCol(r, "TGL LAHIR"),
              gender: getCol(r, "GENDER"),
              klub: getCol(r, "KLUB"),
              kota_kab: getCol(r, "KOTA/KAB"),
              propinsi: getCol(r, "PROPINSI"),
              tgl_daftar_kej: getCol(r, "TGL DAFTAR KEJ."),
              yang_mendaftarkan: getCol(r, "YANG MENDAFTARKAN"),
              partner_id_pbsi: null,
              partner_nama_depan: null,
              partner_nama_belakang: null,
              partner_klub: null,
            });
          }
        } else {
          for (let i = 0; i < rawRows.length; i++) {
            const r = rawRows[i];
            const noCol = getCol(r, "NO");
            const idPbsi = getCol(r, "ID PBSI");
            const namaDepan = getCol(r, "NAMA DEPAN");
            if (!idPbsi || !namaDepan) continue;

            if (noCol !== "") {
              const nextRow = rawRows[i + 1];
              let partnerId: string | null = null;
              let partnerDepan: string | null = null;
              let partnerBelakang: string | null = null;
              let partnerKlub: string | null = null;

              if (nextRow && getCol(nextRow, "NO") === "" && getCol(nextRow, "ID PBSI") !== "") {
                partnerId = getCol(nextRow, "ID PBSI");
                partnerDepan = getCol(nextRow, "NAMA DEPAN");
                partnerBelakang = getCol(nextRow, "NAMA BELAKANG");
                partnerKlub = getCol(nextRow, "KLUB");
                i++;
              }

              const uniqueKey = partnerId ? `${idPbsi}_${partnerId}` : idPbsi;

              participants.push({
                unique_key: uniqueKey,
                id_pbsi: idPbsi,
                nama_depan: namaDepan,
                nama_belakang: getCol(r, "NAMA BELAKANG"),
                tgl_lahir: getCol(r, "TGL LAHIR"),
                gender: getCol(r, "GENDER"),
                klub: getCol(r, "KLUB"),
                kota_kab: getCol(r, "KOTA/KAB"),
                propinsi: getCol(r, "PROPINSI"),
                tgl_daftar_kej: getCol(r, "TGL DAFTAR KEJ."),
                yang_mendaftarkan: getCol(r, "YANG MENDAFTARKAN"),
                partner_id_pbsi: partnerId,
                partner_nama_depan: partnerDepan,
                partner_nama_belakang: partnerBelakang,
                partner_klub: partnerKlub,
              });
            }
          }
        }

        if (participants.length > 0) {
          parsedBatches.push({
            sheetName,
            eventCode,
            isGanda,
            rows: participants,
            status: "pending",
          });
        }
      }

      if (parsedBatches.length === 0) {
        setGlobalError("Tidak ada data peserta yang terbaca dari file Excel ini.");
      }
      setBatches(parsedBatches);
    } catch {
      setGlobalError("Gagal membaca file Excel. Pastikan format .xls atau .xlsx valid.");
    }
  };

  const handleUploadAll = async () => {
    if (!selectedTournamentId) {
      setGlobalError("Pilih Event / Kejuaraan tujuan terlebih dahulu.");
      return;
    }
    if (batches.length === 0) return;

    setUploading(true);
    setGlobalError("");
    setGlobalSuccess("");

    let totalSaved = 0;
    let errorSheets = 0;

    for (let idx = 0; idx < batches.length; idx++) {
      const batch = batches[idx];
      setBatches((prev) =>
        prev.map((b, i) => (i === idx ? { ...b, status: "uploading", message: "Mengupload..." } : b))
      );

      try {
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tournament_id: Number(selectedTournamentId),
            event_code: batch.eventCode,
            rows: batch.rows,
          }),
        });

        const data = await res.json();
        if (res.status === 401) {
          setUploading(false);
          setCurrentUser(null);
          return;
        }
        if (!res.ok) {
          errorSheets++;
          setBatches((prev) =>
            prev.map((b, i) =>
              i === idx ? { ...b, status: "error", message: data.error || "Gagal" } : b
            )
          );
        } else {
          totalSaved += data.saved || 0;
          setBatches((prev) =>
            prev.map((b, i) =>
              i === idx ? { ...b, status: "done", message: `${data.saved} tersimpan` } : b
            )
          );
        }
      } catch {
        errorSheets++;
        setBatches((prev) =>
          prev.map((b, i) =>
            i === idx ? { ...b, status: "error", message: "Gangguan jaringan" } : b
          )
        );
      }
    }

    setUploading(false);
    await loadTournaments();

    if (errorSheets === 0) {
      setGlobalSuccess(`Selesai! Total ${totalSaved} peserta/pasangan berhasil masuk ke event terpilih.`);
    } else {
      setGlobalError(`Selesai dengan ${errorSheets} sheet gagal. Cek status di tabel bawah.`);
    }
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-emerald-700 via-emerald-600 to-lime-500">
        <Loader2 className="h-8 w-8 animate-spin text-white" />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-emerald-700 via-emerald-600 to-lime-500 px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-white/30 bg-white p-7 shadow-2xl">
          <div className="flex flex-col items-center text-center">
            <img
              src="/logo-pbsi.png"
              alt="Logo PBSI"
              className="h-14 w-14 rounded-2xl border border-emerald-100 bg-emerald-50 p-1.5 object-contain"
            />
            <h1 className="mt-4 text-xl font-extrabold text-slate-900">
              Login Panel Admin PBSI
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Sesi login otomatis aktif selama 2 jam.
            </p>
          </div>

          {loginError && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-emerald-900">
                Username
              </label>
              <input
                type="text"
                required
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="superadmin"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-emerald-900">
                Password
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-yellow-400 py-3 text-sm font-extrabold text-emerald-950 shadow-sm transition hover:bg-yellow-300 disabled:opacity-60"
            >
              {loggingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              {loggingIn ? "Memverifikasi..." : "Masuk ke Dashboard"}
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Halaman Utama
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const totalPreviewRows = batches.reduce((acc, b) => acc + b.rows.length, 0);
  const isSuperAdmin = currentUser.role === "SUPER_ADMIN";

  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.ReactNode;
    superOnly?: boolean;
  }[] = [
    { id: "FINANCE", label: "Laporan Keuangan", icon: <Wallet className="h-4 w-4" /> },
    { id: "EVENTS", label: "Kelola Event", icon: <Trophy className="h-4 w-4" /> },
    { id: "PRICING", label: "Harga Golongan", icon: <Tag className="h-4 w-4" /> },
    { id: "UPLOAD", label: "Upload Excel", icon: <FileSpreadsheet className="h-4 w-4" /> },
    {
      id: "USERS",
      label: "Admin Panitia",
      icon: <ShieldCheck className="h-4 w-4" />,
      superOnly: true,
    },
    {
      id: "SPONSORS",
      label: "Sponsor & Iklan",
      icon: <Megaphone className="h-4 w-4" />,
      superOnly: true,
    },
    {
      id: "PAYMENT",
      label: "Solosmartpay",
      icon: <CreditCard className="h-4 w-4" />,
      superOnly: true,
    },
  ];

  const visibleNavItems = navItems.filter((item) => !item.superOnly || isSuperAdmin);

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-700 via-emerald-600 to-lime-500 px-4 pb-16 pt-5">
      <header className="sticky top-3 z-30 mx-auto max-w-5xl space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-full border border-white/15 bg-emerald-950/90 px-3 py-2 shadow-xl backdrop-blur-md">
          <Link href="/" className="flex items-center gap-2.5 pl-2">
            <img
              src="/logo-pbsi.png"
              alt="Logo PBSI"
              className="h-8 w-8 rounded-full bg-white p-0.5 object-contain"
            />
            <div className="leading-tight">
              <span className="block text-sm font-bold text-white">Admin PBSI</span>
              <span className="text-[10px] font-semibold text-yellow-300">
                {currentUser.username} ({isSuperAdmin ? "Super Admin" : "Admin"})
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Web Utama
            </Link>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-full bg-yellow-400 px-3.5 py-1.5 text-xs font-extrabold text-emerald-950 hover:bg-yellow-300"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>

        <nav className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/25 bg-white/95 p-1.5 shadow-lg backdrop-blur-md">
          {visibleNavItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setGlobalError("");
                  setGlobalSuccess("");
                }}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                  isActive
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto mt-6 max-w-5xl space-y-5">
        {globalError && (
          <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 shadow-sm">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {globalError}
          </div>
        )}

        {globalSuccess && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 shadow-sm">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {globalSuccess}
          </div>
        )}

        {activeTab === "FINANCE" && <AdminFinancePanel tournaments={tournaments} />}

        {activeTab === "EVENTS" && (
          <div className="rounded-3xl border border-white/30 bg-white p-6 shadow-xl">
            <h2 className="text-lg font-extrabold text-slate-900">
              Kelola Event / Kejuaraan
            </h2>
            <p className="text-xs text-slate-500">
              Buat beberapa event sekaligus bila jadwal berdekatan. Event berstatus Aktif akan tampil di halaman utama.
            </p>

            <form onSubmit={handleCreateTournament} className="mt-4 grid gap-3 md:grid-cols-12">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nama Kejuaraan (cth: Surabaya Open 2026)"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none md:col-span-5"
              />
              <input
                type="text"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                placeholder="Tanggal (cth: 12-16 Des 2026)"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none md:col-span-3"
              />
              <input
                type="text"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                placeholder="Lokasi (cth: GOR Sudirman)"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none md:col-span-2"
              />
              <button
                type="submit"
                disabled={creatingEvent}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60 md:col-span-2"
              >
                {creatingEvent ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Tambah
              </button>
            </form>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {tournaments.map((t) => (
                <div
                  key={t.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-4 ${
                    t.is_active
                      ? "border-emerald-200 bg-emerald-50/40"
                      : "border-slate-200 bg-slate-50 opacity-70"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          t.is_active ? "bg-emerald-600 text-white" : "bg-slate-400 text-white"
                        }`}
                      >
                        {t.is_active ? "Aktif" : "Arsip"}
                      </span>
                      <span className="text-xs font-bold text-emerald-800">
                        {t.paid_participants}/{t.total_participants} Lunas
                      </span>
                    </div>
                    <h3 className="mt-1 truncate font-bold text-slate-900">{t.name}</h3>
                    <div className="mt-0.5 flex flex-wrap gap-3 text-[11px] text-slate-500">
                      {t.event_date && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" /> {t.event_date}
                        </span>
                      )}
                      {t.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" /> {t.location}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleActive(t)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                      t.is_active
                        ? "bg-slate-200 text-slate-700 hover:bg-slate-300"
                        : "bg-emerald-600 text-white hover:bg-emerald-700"
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {t.is_active ? "Arsipkan" : "Aktifkan"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "PRICING" && <AdminPricingPanel />}

        {activeTab === "UPLOAD" && (
          <div className="rounded-3xl border border-white/30 bg-white p-6 shadow-xl">
            <h2 className="text-lg font-extrabold text-slate-900">
              Upload Excel Peserta (SI PBSI)
            </h2>
            <p className="text-xs text-slate-500">
              Pilih event tujuan, lalu upload 1 file Excel (.xls / .xlsx). Semua sheet golongan otomatis diproses.
            </p>

            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-emerald-900">
                Pilih Event Tujuan *
              </label>
              <select
                value={selectedTournamentId}
                onChange={(e) => setSelectedTournamentId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
              >
                {tournaments.length === 0 && <option value="">Belum ada event</option>}
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} {t.is_active ? "(Aktif)" : "(Arsip)"}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 px-4 py-8 text-center transition hover:bg-emerald-50">
                <FileSpreadsheet className="h-10 w-10 text-emerald-600" />
                <span className="mt-3 text-sm font-bold text-emerald-950">
                  {fileName ? `File terpilih: ${fileName}` : "Klik untuk pilih file Excel (.xls / .xlsx)"}
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  Contoh: pendaftaran_pemain_kejuaraan.xls
                </span>
                <input
                  type="file"
                  accept=".xls,.xlsx,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {batches.length > 0 && (
              <div className="mt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Terdeteksi {batches.length} Sheet Golongan
                    </p>
                    <p className="text-xs text-slate-500">
                      Total {totalPreviewRows} peserta / pasangan siap disimpan
                    </p>
                  </div>
                  <button
                    onClick={handleUploadAll}
                    disabled={uploading}
                    className="inline-flex items-center gap-2 rounded-full bg-yellow-400 px-6 py-2.5 text-sm font-extrabold text-emerald-950 shadow-sm transition hover:bg-yellow-300 disabled:opacity-60"
                  >
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {uploading ? "Sedang Mengupload..." : "Upload Semua ke Event Ini"}
                  </button>
                </div>

                <div className="max-h-[340px] overflow-y-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead className="sticky top-0 bg-emerald-50 text-xs font-bold uppercase text-emerald-900">
                      <tr>
                        <th className="px-4 py-3">Nama Sheet</th>
                        <th className="px-4 py-3">Kode</th>
                        <th className="px-4 py-3">Tipe</th>
                        <th className="px-4 py-3">Jumlah</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {batches.map((b) => (
                        <tr key={b.sheetName}>
                          <td className="px-4 py-2.5 font-medium text-slate-800">{b.sheetName}</td>
                          <td className="px-4 py-2.5 font-mono text-xs font-bold text-emerald-700">
                            {b.eventCode}
                          </td>
                          <td className="px-4 py-2.5 text-xs">
                            {b.isGanda ? "Ganda (Pasangan)" : "Tunggal"}
                          </td>
                          <td className="px-4 py-2.5 font-bold text-slate-900">{b.rows.length}</td>
                          <td className="px-4 py-2.5 text-xs font-semibold">
                            {b.status === "pending" && <span className="text-slate-400">Siap upload</span>}
                            {b.status === "uploading" && (
                              <span className="inline-flex items-center gap-1 text-blue-600">
                                <Loader2 className="h-3.5 w-3.5 animate-spin" /> {b.message}
                              </span>
                            )}
                            {b.status === "done" && (
                              <span className="inline-flex items-center gap-1 text-emerald-600">
                                <CheckCircle2 className="h-3.5 w-3.5" /> {b.message}
                              </span>
                            )}
                            {b.status === "error" && (
                              <span className="inline-flex items-center gap-1 text-red-600">
                                <AlertCircle className="h-3.5 w-3.5" /> {b.message}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "USERS" && isSuperAdmin && (
          <div className="rounded-3xl border border-yellow-300/60 bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-700" />
              <h2 className="text-lg font-extrabold text-slate-900">
                Kelola Akun Admin Panitia (Khusus Super Admin)
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Tambahkan akun panitia untuk membantu kelola event, harga, upload Excel, & laporan keuangan.
            </p>

            <form onSubmit={handleCreateAdmin} className="mt-4 grid gap-3 md:grid-cols-12">
              <input
                type="text"
                required
                value={newAdminUser}
                onChange={(e) => setNewAdminUser(e.target.value)}
                placeholder="Username baru"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none md:col-span-4"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newAdminPass}
                onChange={(e) => setNewAdminPass(e.target.value)}
                placeholder="Password (min. 6 karakter)"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none md:col-span-4"
              />
              <select
                value={newAdminRole}
                onChange={(e) => setNewAdminRole(e.target.value as "ADMIN" | "SUPER_ADMIN")}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none md:col-span-2"
              >
                <option value="ADMIN">Admin</option>
                <option value="SUPER_ADMIN">Super Admin</option>
              </select>
              <button
                type="submit"
                disabled={creatingAdmin}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60 md:col-span-2"
              >
                {creatingAdmin ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                Tambah
              </button>
            </form>

            <div className="mt-4 max-h-[260px] overflow-y-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-emerald-50 text-xs font-bold uppercase text-emerald-900">
                  <tr>
                    <th className="px-4 py-2.5">Username</th>
                    <th className="px-4 py-2.5">Role</th>
                    <th className="px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {adminList.map((adm) => (
                    <tr key={adm.id}>
                      <td className="px-4 py-2.5 font-bold text-slate-900">{adm.username}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            adm.role === "SUPER_ADMIN"
                              ? "bg-yellow-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {adm.role}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {adm.username !== currentUser.username && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAdmin(adm.id, adm.username)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "SPONSORS" && isSuperAdmin && <AdminSponsorPanel />}

        {activeTab === "PAYMENT" && isSuperAdmin && <AdminPaymentSettingsPanel />}
      </main>
    </div>
  );
}