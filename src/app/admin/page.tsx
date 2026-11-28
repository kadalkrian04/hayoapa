"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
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
} from "lucide-react";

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

export default function AdminMultiEventPage() {
  const [password, setPassword] = useState("");
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");

  // Form Buat Event Baru
  const [newName, setNewName] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [creatingEvent, setCreatingEvent] = useState(false);

  // State Upload Excel
  const [fileName, setFileName] = useState("");
  const [batches, setBatches] = useState<SheetBatch[]>([]);
  const [uploading, setUploading] = useState(false);
  const [globalError, setGlobalError] = useState("");
  const [globalSuccess, setGlobalSuccess] = useState("");

  const loadTournaments = async () => {
    try {
      const res = await fetch("/api/tournaments?all=true", { cache: "no-store" });
      const data = await res.json();
      const list: Tournament[] = data.tournaments || [];
      setTournaments(list);
      if (list.length > 0 && !selectedTournamentId) {
        const firstActive = list.find((t) => t.is_active) || list[0];
        setSelectedTournamentId(String(firstActive.id));
      }
    } catch {
      setGlobalError("Gagal memuat daftar event.");
    }
  };

  useEffect(() => {
    loadTournaments();
  }, []);

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError("");
    setGlobalSuccess("");

    if (!password.trim()) {
      setGlobalError("Masukkan Password Admin terlebih dahulu.");
      return;
    }

    setCreatingEvent(true);
    try {
      const res = await fetch("/api/tournaments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admin_password: password,
          name: newName,
          event_date: newDate,
          location: newLocation,
        }),
      });
      const data = await res.json();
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
    if (!password.trim()) {
      setGlobalError("Masukkan Password Admin terlebih dahulu untuk mengubah status event.");
      return;
    }

    try {
      const res = await fetch("/api/tournaments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admin_password: password,
          id: t.id,
          is_active: !t.is_active,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGlobalError(data.error || "Gagal mengubah status.");
      } else {
        await loadTournaments();
      }
    } catch {
      setGlobalError("Gangguan jaringan.");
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
    if (!password.trim()) {
      setGlobalError("Masukkan Password Admin terlebih dahulu.");
      return;
    }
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
            admin_password: password,
            tournament_id: Number(selectedTournamentId),
            event_code: batch.eventCode,
            rows: batch.rows,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          errorSheets++;
          setBatches((prev) =>
            prev.map((b, i) =>
              i === idx ? { ...b, status: "error", message: data.error || "Gagal" } : b
            )
          );
          if (res.status === 401) {
            setGlobalError("Password Admin salah. Upload dihentikan.");
            setUploading(false);
            return;
          }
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

  const totalPreviewRows = batches.reduce((acc, b) => acc + b.rows.length, 0);

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-700 via-emerald-600 to-lime-500 px-4 pb-16 pt-6">
      {/* Floating Pill Navbar */}
      <header className="mx-auto max-w-5xl">
        <nav className="flex items-center justify-between rounded-full border border-white/15 bg-emerald-950/85 px-3 py-2 shadow-xl backdrop-blur-md">
          <Link href="/" className="flex items-center gap-2.5 pl-2">
            <img
              src="/logo-pbsi.png"
              alt="Logo PBSI"
              className="h-8 w-8 rounded-full bg-white p-0.5 object-contain"
            />
            <span className="text-sm font-bold text-white">Admin Multi-Event PBSI</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-yellow-400 px-4 py-1.5 text-xs font-bold text-emerald-950 hover:bg-yellow-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Web
          </Link>
        </nav>
      </header>

      <main className="mx-auto mt-8 max-w-5xl space-y-6">
        {/* Password Admin Global */}
        <div className="rounded-3xl border border-white/30 bg-white p-5 shadow-xl">
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-900">
            <Lock className="h-3.5 w-3.5" /> Password Admin (Wajib diisi untuk kelola event &amp; upload)
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan ADMIN_PASSWORD dari Vercel"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />

          {globalError && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {globalError}
            </div>
          )}

          {globalSuccess && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {globalSuccess}
            </div>
          )}
        </div>

        {/* Bagian 1: Kelola Event / Kejuaraan */}
        <div className="rounded-3xl border border-white/30 bg-white p-6 shadow-xl">
          <h2 className="text-lg font-extrabold text-slate-900">
            1. Kelola Event / Kejuaraan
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

          {/* Daftar Event */}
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
                        t.is_active
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-400 text-white"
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
                  title={t.is_active ? "Arsipkan Event" : "Aktifkan Event"}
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

        {/* Bagian 2: Upload Excel Peserta ke Event Terpilih */}
        <div className="rounded-3xl border border-white/30 bg-white p-6 shadow-xl">
          <h2 className="text-lg font-extrabold text-slate-900">
            2. Upload Excel Peserta (SI PBSI)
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
      </main>
    </div>
  );
}