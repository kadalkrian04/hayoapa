"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Tag,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Search,
  RefreshCw,
} from "lucide-react";

interface EventItem {
  id: number;
  code: string;
  name: string;
  category_type: string;
  price: number;
}

export default function AdminPricingPanel() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [prices, setPrices] = useState<Record<number, string>>({});
  const [syncUnpaid, setSyncUnpaid] = useState(true);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const loadEvents = async (isManual = false) => {
    if (isManual) setLoading(true);
    try {
      const res = await fetch("/api/events", { cache: "no-store" });
      const data = await res.json();
      const list: EventItem[] = data.events || [];
      setEvents(list);
      const mapPrice: Record<number, string> = {};
      for (const ev of list) {
        mapPrice[ev.id] = String(ev.price ?? 0);
      }
      setPrices(mapPrice);
    } catch {
      setErr("Gagal memuat daftar golongan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (ev) =>
        ev.code.toLowerCase().includes(q) ||
        ev.name.toLowerCase().includes(q) ||
        ev.category_type.toLowerCase().includes(q)
    );
  }, [events, search]);

  const handleSavePrice = async (ev: EventItem) => {
    setErr("");
    setMsg("");
    const rawVal = prices[ev.id] ?? String(ev.price);
    const numPrice = Number(rawVal);

    if (Number.isNaN(numPrice) || numPrice < 0) {
      setErr(`Nominal harga untuk ${ev.code} tidak valid.`);
      return;
    }

    setSavingId(ev.id);
    try {
      const res = await fetch("/api/events", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: ev.id,
          price: Math.round(numPrice),
          sync_unpaid: syncUnpaid,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Gagal menyimpan harga.");
      } else {
        setMsg(
          `Harga golongan ${ev.code} (${ev.name}) diubah menjadi Rp ${Math.round(
            numPrice
          ).toLocaleString("id-ID")}${
            syncUnpaid ? " & peserta belum bayar ikut disesuaikan." : "."
          }`
        );
        await loadEvents();
      }
    } catch {
      setErr("Gangguan koneksi.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="rounded-3xl border border-white/30 bg-white p-6 shadow-xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Tag className="h-5 w-5 text-emerald-700" />
            <h2 className="text-lg font-extrabold text-slate-900">
              Atur Harga Pendaftaran per Golongan
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Ubah tarif pendaftaran tiap golongan bila ada penyesuaian atau kenaikan harga.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadEvents(true)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {msg && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {msg}
        </div>
      )}

      {err && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {err}
        </div>
      )}

      {/* Search + Opsi Sinkronisasi Peserta Belum Bayar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode atau nama golongan..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-base text-slate-900 focus:border-emerald-600 focus:outline-none sm:text-xs"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
          <input
            type="checkbox"
            checked={syncUnpaid}
            onChange={(e) => setSyncUnpaid(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-emerald-600"
          />
          Terapkan juga ke peserta yang masih BELUM BAYAR
        </label>
      </div>

      {loading && events.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Memuat daftar golongan...
        </div>
      ) : (
        <div className="mt-4 max-h-[460px] overflow-y-auto overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 bg-emerald-50 font-bold uppercase text-emerald-900">
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Golongan</th>
                <th className="px-4 py-3">Harga Baru (Rp)</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredEvents.map((ev) => {
                const currentVal = prices[ev.id] ?? String(ev.price);
                const isChanged = Number(currentVal) !== Number(ev.price);

                return (
                  <tr
                    key={ev.id}
                    className={isChanged ? "bg-yellow-50/60" : "hover:bg-slate-50"}
                  >
                    <td className="px-4 py-3 font-mono font-extrabold text-emerald-700">
                      {ev.code}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{ev.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {ev.category_type} • Saat ini: Rp{" "}
                        {Number(ev.price).toLocaleString("id-ID")}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        value={currentVal}
                        onChange={(e) =>
                          setPrices((prev) => ({
                            ...prev,
                            [ev.id]: e.target.value,
                          }))
                        }
                        className="w-36 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-bold text-slate-900 focus:border-emerald-600 focus:outline-none sm:text-xs"
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={savingId === ev.id}
                        onClick={() => handleSavePrice(ev)}
                        className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                          isChanged
                            ? "bg-yellow-400 text-emerald-950 hover:bg-yellow-300"
                            : "bg-emerald-600 text-white hover:bg-emerald-700"
                        } disabled:opacity-50`}
                      >
                        {savingId === ev.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        Simpan
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}