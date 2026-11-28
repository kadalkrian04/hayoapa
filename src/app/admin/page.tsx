"use client";

import { useState } from "react";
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
} from "lucide-react";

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

// Helper membaca nilai kolom Excel meski ada spasi berlebih di header (misal "KLUB ")
function getCol(row: Record<string, unknown>, targetKey: string): string {
  const foundKey = Object.keys(row).find(
    (k) => k.trim().toUpperCase() === targetKey.toUpperCase()
  );
  if (!foundKey) return "";
  const val = row[foundKey];
  return val !== undefined && val !== null ? String(val).trim() : "";
}

export default function AdminUploadPage() {
  const [password, setPassword] = useState("");
  const [fileName, setFileName] = useState("");
  const [batches, setBatches] = useState<SheetBatch[]>([]);
  const [uploading, setUploading] = useState(false);
  const [globalError, setGlobalError] = useState("");
  const [globalSuccess, setGlobalSuccess] = useState("");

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
        // Ambil kode golongan di depan tanda "-" (contoh: "UDPI - UTAMA" -> "UDPI")
        const eventCode = sheetName.split("-")[0].trim().toUpperCase();
        if (!eventCode) continue;

        const sheet = workbook.Sheets[sheetName];
        const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
          defval: "",
        });

        const isGanda = eventCode.startsWith("G");
        const participants: ParsedParticipant[] = [];

        if (!isGanda) {
          // Kategori Tunggal: 1 baris = 1 peserta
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
          // Kategori Ganda: Baris dengan kolom NO terisi = Pemain 1, baris berikutnya (NO kosong) = Pasangan
          for (let i = 0; i < rawRows.length; i++) {
            const r = rawRows[i];
            const noCol = getCol(r, "NO");
            const idPbsi = getCol(r, "ID PBSI");
            const namaDepan = getCol(r, "NAMA DEPAN");

            if (!idPbsi || !namaDepan) continue;

            if (noCol !== "") {
              // Cek baris berikutnya apakah pasangan (NO kosong)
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
                i++; // Lewati baris pasangan karena sudah digabung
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
    } catch (err) {
      console.error(err);
      setGlobalError("Gagal membaca file Excel. Pastikan format .xls atau .xlsx valid.");
    }
  };

  const handleUploadAll = async () => {
    if (!password.trim()) {
      setGlobalError("Masukkan Password Admin terlebih dahulu.");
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
    if (errorSheets === 0) {
      setGlobalSuccess(`Selesai! Total ${totalSaved} peserta/pasangan berhasil masuk ke database.`);
    } else {
      setGlobalError(`Selesai dengan ${errorSheets} sheet gagal. Cek status di tabel bawah.`);
    }
  };

  const totalPreviewRows = batches.reduce((acc, b) => acc + b.rows.length, 0);

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-emerald-700 via-emerald-600 to-lime-500 px-4 pb-16 pt-6">
      {/* Floating Pill Navbar */}
      <header className="mx-auto max-w-4xl">
        <nav className="flex items-center justify-between rounded-full border border-white/15 bg-emerald-950/85 px-3 py-2 shadow-xl backdrop-blur-md">
          <Link href="/" className="flex items-center gap-2.5 pl-2">
            <img
              src="/logo-pbsi.png"
              alt="Logo PBSI"
              className="h-8 w-8 rounded-full bg-white p-0.5 object-contain"
            />
            <span className="text-sm font-bold text-white">Admin PBSI</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-yellow-400 px-4 py-1.5 text-xs font-bold text-emerald-950 hover:bg-yellow-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Web
          </Link>
        </nav>
      </header>

      {/* Main Card */}
      <main className="mx-auto mt-8 max-w-4xl">
        <div className="rounded-3xl border border-white/30 bg-white p-6 shadow-2xl md:p-8">
          <div className="border-b border-slate-100 pb-5">
            <h1 className="text-xl font-extrabold text-slate-900 md:text-2xl">
              Upload Data Excel Peserta (SI PBSI)
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Upload 1 file Excel (.xls / .xlsx) — sistem otomatis membaca semua sheet golongan dan menggabungkan pasangan Ganda.
            </p>
          </div>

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

          {/* Input Password Admin */}
          <div className="mt-5">
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-900">
              <Lock className="h-3.5 w-3.5" /> Password Admin
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan ADMIN_PASSWORD dari Vercel"
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          {/* Dropzone Excel */}
          <div className="mt-5">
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

          {/* Preview Sheet & Tombol Upload */}
          {batches.length > 0 && (
            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4 border border-slate-200">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Terdeteksi {batches.length} Sheet Golongan
                  </p>
                  <p className="text-xs text-slate-500">
                    Total {totalPreviewRows} peserta / pasangan siap disimpan ke NeonDB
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
                  {uploading ? "Sedang Mengupload..." : "Upload Semua ke Database"}
                </button>
              </div>

              {/* Tabel Status per Sheet (Scrollable) */}
              <div className="max-h-[360px] overflow-y-auto rounded-2xl border border-slate-200">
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