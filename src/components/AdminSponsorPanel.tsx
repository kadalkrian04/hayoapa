"use client";

import { useEffect, useState } from "react";
import {
  Megaphone,
  Plus,
  Trash2,
  Power,
  Loader2,
  Image as ImageIcon,
  ExternalLink,
} from "lucide-react";

interface SponsorItem {
  id: number;
  name: string;
  image_url: string;
  target_url: string;
  placement: "BANNER" | "PARTNER";
  is_active: boolean;
}

// Kompres gambar otomatis di browser sebelum disimpan ke database
function compressImage(file: File, maxWidth = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new window.Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas tidak didukung"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function AdminSponsorPanel() {
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);
  const [name, setName] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [placement, setPlacement] = useState<"BANNER" | "PARTNER">("BANNER");
  const [imageUrl, setImageUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const loadSponsors = async () => {
    const res = await fetch("/api/sponsors?all=true", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setSponsors(data.sponsors || []);
    }
  };

  useEffect(() => {
    loadSponsors();
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, placement === "BANNER" ? 1000 : 400);
      setImageUrl(compressed);
    } catch {
      setMsg("Gagal memproses gambar.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !imageUrl.trim()) {
      setMsg("Nama sponsor dan gambar wajib diisi.");
      return;
    }

    setSaving(true);
    setMsg("");
    try {
      const res = await fetch("/api/sponsors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          image_url: imageUrl,
          target_url: targetUrl,
          placement,
        }),
      });
      if (res.ok) {
        setName("");
        setTargetUrl("");
        setImageUrl("");
        setMsg("Sponsor / iklan berhasil ditambahkan.");
        await loadSponsors();
      } else {
        const d = await res.json();
        setMsg(d.error || "Gagal menyimpan sponsor.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: SponsorItem) => {
    await fetch("/api/sponsors", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, is_active: !item.is_active }),
    });
    await loadSponsors();
  };

  const handleDelete = async (item: SponsorItem) => {
    if (!confirm(`Hapus sponsor "${item.name}"?`)) return;
    await fetch(`/api/sponsors?id=${item.id}`, { method: "DELETE" });
    await loadSponsors();
  };

  return (
    <div className="rounded-3xl border border-amber-300/70 bg-white p-6 shadow-xl">
      <div className="flex items-center gap-2">
        <Megaphone className="h-5 w-5 text-amber-600" />
        <h2 className="text-lg font-extrabold text-slate-900">
          4. Kelola Sponsor & Iklan (Khusus Super Admin)
        </h2>
      </div>
      <p className="text-xs text-slate-500">
        Pasang banner iklan di atas tabel atau logo partner resmi di bawah tabel. Gambar otomatis dikompres.
      </p>

      {msg && (
        <div className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
          {msg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 grid gap-3 md:grid-cols-12">
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nama Sponsor / Iklan"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none md:col-span-4"
        />
        <input
          type="url"
          value={targetUrl}
          onChange={(e) => setTargetUrl(e.target.value)}
          placeholder="Link Tujuan (https://wa.me/... atau IG)"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none md:col-span-4"
        />
        <select
          value={placement}
          onChange={(e) => setPlacement(e.target.value as "BANNER" | "PARTNER")}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none md:col-span-2"
        >
          <option value="BANNER">Banner Atas</option>
          <option value="PARTNER">Logo Bawah</option>
        </select>

        <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-emerald-400 bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 md:col-span-2">
          <ImageIcon className="h-4 w-4 shrink-0" />
          {imageUrl ? "Ganti Foto" : "Pilih Foto"}
          <input
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>

        {imageUrl && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5 md:col-span-12">
            <img
              src={imageUrl}
              alt="Preview"
              className="h-14 rounded-lg object-contain"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-yellow-400 px-5 py-2 text-xs font-extrabold text-emerald-950 hover:bg-yellow-300 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Simpan & Tayangkan
            </button>
          </div>
        )}
      </form>

      {/* Daftar Sponsor Terpasang */}
      {sponsors.length > 0 && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {sponsors.map((s) => (
            <div
              key={s.id}
              className={`flex items-center justify-between gap-3 rounded-2xl border p-3 ${
                s.is_active
                  ? "border-emerald-200 bg-emerald-50/30"
                  : "border-slate-200 bg-slate-50 opacity-60"
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <img
                  src={s.image_url}
                  alt={s.name}
                  className="h-12 w-16 shrink-0 rounded-lg border border-slate-200 bg-white object-cover"
                />
                <div className="min-w-0">
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    {s.placement}
                  </span>
                  <p className="mt-0.5 truncate text-sm font-bold text-slate-900">
                    {s.name}
                  </p>
                  {s.target_url && (
                    <a
                      href={s.target_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-emerald-700 hover:underline"
                    >
                      Cek Link <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleToggle(s)}
                  title={s.is_active ? "Nonaktifkan" : "Aktifkan"}
                  className={`rounded-lg p-2 text-xs font-bold ${
                    s.is_active
                      ? "bg-slate-200 text-slate-700 hover:bg-slate-300"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(s)}
                  title="Hapus"
                  className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}