"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  FileSpreadsheet,
  Wallet,
  Clock,
  CheckCircle2,
  Receipt,
  Search,
  RefreshCw,
  Loader2,
} from "lucide-react";

interface TournamentOption {
  id: number;
  name: string;
  is_active: boolean;
}

interface FinanceSummary {
  total_participants: number;
  paid_participants: number;
  unpaid_participants: number;
  total_paid_revenue: number;
  total_unpaid_revenue: number;
  total_potential_revenue: number;
  total_orders: number;
  paid_orders: number;
}

interface EventBreakdown {
  event_code: string;
  event_name: string;
  total_peserta: number;
  lunas: number;
  belum_bayar: number;
  uang_masuk: number;
  belum_masuk: number;
}

interface OrderRow {
  id: number;
  ref_id: string;
  buyer_name: string;
  buyer_phone: string;
  total_amount: number;
  item_count: number;
  payment_status: string;
  created_at: string;
  paid_at: string | null;
}

interface ParticipantRow {
  id: number;
  event_code: string;
  event_name: string;
  category_type: string;
  id_pbsi: string;
  nama_depan: string;
  nama_belakang: string;
  partner_id_pbsi: string | null;
  partner_nama_depan: string | null;
  partner_nama_belakang: string | null;
  klub: string;
  kota_kab: string;
  amount: number;
  payment_status: "PAID" | "UNPAID";
  registration_number: string | null;
  ref_id: string | null;
  buyer_name: string | null;
  buyer_phone: string | null;
  paid_at: string | null;
}

function formatDateTime(val: string | null) {
  if (!val) return "-";
  try {
    return new Date(val).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return val;
  }
}

export default function AdminFinancePanel({
  tournaments,
}: {
  tournaments: TournamentOption[];
}) {
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [byEvent, setByEvent] = useState<EventBreakdown[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [participants, setParticipants] = useState<ParticipantRow[]>([]);

  const [activeTab, setActiveTab] = useState<"ORDERS" | "PARTICIPANTS" | "GOLONGAN">("ORDERS");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PAID" | "UNPAID">("ALL");

  useEffect(() => {
    if (tournaments.length > 0 && !selectedId) {
      const firstActive = tournaments.find((t) => t.is_active) || tournaments[0];
      setSelectedId(String(firstActive.id));
    }
  }, [tournaments, selectedId]);

  const loadFinance = async (tournamentId: string) => {
    if (!tournamentId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/finance?tournament_id=${tournamentId}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setSummary(data.summary || null);
        setByEvent(data.by_event || []);
        setOrders(data.orders || []);
        setParticipants(data.participants || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedId) {
      loadFinance(selectedId);
    }
  }, [selectedId]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter === "PAID" && o.payment_status !== "PAID") return false;
      if (statusFilter === "UNPAID" && o.payment_status === "PAID") return false;
      if (!q) return true;
      return (
        o.ref_id.toLowerCase().includes(q) ||
        (o.buyer_name || "").toLowerCase().includes(q) ||
        (o.buyer_phone || "").toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const filteredParticipants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participants.filter((p) => {
      if (statusFilter !== "ALL" && p.payment_status !== statusFilter) return false;
      if (!q) return true;
      const fullName = `${p.nama_depan} ${p.nama_belakang}`.toLowerCase();
      const partnerName = `${p.partner_nama_depan || ""} ${p.partner_nama_belakang || ""}`.toLowerCase();
      return (
        fullName.includes(q) ||
        partnerName.includes(q) ||
        p.id_pbsi.toLowerCase().includes(q) ||
        (p.klub || "").toLowerCase().includes(q) ||
        (p.registration_number || "").toLowerCase().includes(q) ||
        (p.buyer_name || "").toLowerCase().includes(q) ||
        p.event_code.toLowerCase().includes(q)
      );
    });
  }, [participants, search, statusFilter]);

  const handleExportExcel = () => {
    if (!summary) return;
    const tournamentName =
      tournaments.find((t) => String(t.id) === selectedId)?.name || "Event_PBSI";

    const wb = XLSX.utils.book_new();

    // Sheet 1: Ringkasan & Per Golongan
    const summaryRows = [
      { Keterangan: "Nama Kejuaraan / Event", Nilai: tournamentName },
      { Keterangan: "Total Peserta / Pasangan", Nilai: summary.total_participants },
      { Keterangan: "Peserta Lunas", Nilai: summary.paid_participants },
      { Keterangan: "Peserta Belum Bayar", Nilai: summary.unpaid_participants },
      { Keterangan: "Total Uang Masuk (Lunas)", Nilai: summary.total_paid_revenue },
      { Keterangan: "Total Belum Terbayar", Nilai: summary.total_unpaid_revenue },
      { Keterangan: "Potensi Total Pendapatan", Nilai: summary.total_potential_revenue },
      { Keterangan: "Total Transaksi Lunas", Nilai: summary.paid_orders },
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.sheet_add_json(
      wsSummary,
      byEvent.map((e) => ({
        "Kode Golongan": e.event_code,
        "Nama Golongan": e.event_name,
        "Total Peserta": e.total_peserta,
        Lunas: e.lunas,
        "Belum Bayar": e.belum_bayar,
        "Uang Masuk (Rp)": e.uang_masuk,
        "Belum Masuk (Rp)": e.belum_masuk,
      })),
      { origin: "A11" }
    );
    XLSX.utils.book_append_sheet(wb, wsSummary, "Ringkasan & Golongan");

    // Sheet 2: Riwayat Transaksi
    const orderExport = orders.map((o, idx) => ({
      No: idx + 1,
      "Ref ID": o.ref_id,
      "Nama Pembayar": o.buyer_name,
      "No WhatsApp": o.buyer_phone,
      "Jumlah Peserta": o.item_count,
      "Total Nominal (Rp)": Number(o.total_amount),
      Status: o.payment_status,
      "Waktu Buat": formatDateTime(o.created_at),
      "Waktu Lunas": formatDateTime(o.paid_at),
    }));
    const wsOrders = XLSX.utils.json_to_sheet(
      orderExport.length > 0 ? orderExport : [{ Info: "Belum ada transaksi" }]
    );
    XLSX.utils.book_append_sheet(wb, wsOrders, "Riwayat Transaksi");

    // Sheet 3: Detail Pembayaran Peserta
    const participantExport = participants.map((p, idx) => ({
      No: idx + 1,
      Golongan: p.event_code,
      "Nama Golongan": p.event_name,
      "No Registrasi": p.registration_number || "-",
      "ID PBSI": p.id_pbsi,
      "Nama Atlet": `${p.nama_depan} ${p.nama_belakang}`.trim(),
      "ID PBSI Pasangan": p.partner_id_pbsi || "-",
      "Nama Pasangan": p.partner_nama_depan
        ? `${p.partner_nama_depan} ${p.partner_nama_belakang || ""}`.trim()
        : "-",
      Klub: p.klub || "-",
      "Kota/Kab": p.kota_kab || "-",
      "Biaya (Rp)": Number(p.amount),
      Status: p.payment_status === "PAID" ? "LUNAS" : "BELUM BAYAR",
      "Ref Transaksi": p.ref_id || "-",
      "Dibayar Oleh": p.buyer_name || "-",
      "WA Pembayar": p.buyer_phone || "-",
      "Waktu Lunas": formatDateTime(p.paid_at),
    }));
    const wsParticipants = XLSX.utils.json_to_sheet(
      participantExport.length > 0 ? participantExport : [{ Info: "Belum ada peserta" }]
    );
    XLSX.utils.book_append_sheet(wb, wsParticipants, "Detail Peserta");

    const safeName = tournamentName.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "");
    XLSX.writeFile(wb, `Laporan_Keuangan_${safeName}.xlsx`);
  };

  return (
    <div className="rounded-3xl border border-white/30 bg-white p-6 shadow-xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            3. Laporan Keuangan Detail & Export Excel
          </h2>
          <p className="text-xs text-slate-500">
            Pantau pemasukan, piutang belum bayar, dan download laporan Excel (.xlsx) per event.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportExcel}
          disabled={loading || !summary}
          className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Export Excel (.xlsx)
        </button>
      </div>

      {/* Pilih Event + Refresh */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
        >
          {tournaments.length === 0 && <option value="">Belum ada event</option>}
          {tournaments.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} {t.is_active ? "(Aktif)" : "(Arsip)"}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => loadFinance(selectedId)}
          disabled={loading || !selectedId}
          title="Refresh Laporan"
          className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-slate-700 hover:bg-slate-100"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {loading && !summary ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Memuat laporan keuangan...
        </div>
      ) : summary ? (
        <>
          {/* 4 Kartu Ringkasan Keuangan */}
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <Wallet className="h-4 w-4" /> Uang Masuk (Lunas)
              </div>
              <p className="mt-1.5 text-xl font-black text-emerald-900">
                Rp {summary.total_paid_revenue.toLocaleString("id-ID")}
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-700">
                {summary.paid_participants} peserta lunas
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                <Clock className="h-4 w-4" /> Belum Terbayar
              </div>
              <p className="mt-1.5 text-xl font-black text-amber-900">
                Rp {summary.total_unpaid_revenue.toLocaleString("id-ID")}
              </p>
              <p className="mt-0.5 text-[11px] text-amber-700">
                {summary.unpaid_participants} peserta belum bayar
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Potensi Total
              </div>
              <p className="mt-1.5 text-xl font-black text-slate-900">
                Rp {summary.total_potential_revenue.toLocaleString("id-ID")}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Dari {summary.total_participants} total peserta
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Receipt className="h-4 w-4 text-emerald-600" /> Transaksi Lunas
              </div>
              <p className="mt-1.5 text-xl font-black text-slate-900">
                {summary.paid_orders} / {summary.total_orders}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Order checkout masuk
              </p>
            </div>
          </div>

          {/* Tab Navigasi + Filter */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["ORDERS", `Transaksi (${orders.length})`],
                  ["PARTICIPANTS", `Detail Peserta (${participants.length})`],
                  ["GOLONGAN", `Per Golongan (${byEvent.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    activeTab === key
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab !== "GOLONGAN" && (
              <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                <div className="relative flex-1 sm:w-56">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama, klub, ref..."
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-base text-slate-900 focus:border-emerald-600 focus:outline-none sm:text-xs"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as "ALL" | "PAID" | "UNPAID")
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-emerald-600 focus:outline-none sm:text-xs"
                >
                  <option value="ALL">Semua Status</option>
                  <option value="PAID">Lunas</option>
                  <option value="UNPAID">Belum Bayar / Pending</option>
                </select>
              </div>
            )}
          </div>

          {/* TAB 1: RIWAYAT TRANSAKSI */}
          {activeTab === "ORDERS" && (
            <div className="mt-3 max-h-[360px] overflow-y-auto overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-emerald-50 font-bold uppercase text-emerald-900">
                  <tr>
                    <th className="px-4 py-3">Ref ID</th>
                    <th className="px-4 py-3">Pembayar & WA</th>
                    <th className="px-4 py-3">Peserta</th>
                    <th className="px-4 py-3">Nominal</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Waktu Lunas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        Belum ada transaksi checkout pada event ini.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-bold text-slate-800">
                          {o.ref_id}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-bold text-slate-900">{o.buyer_name}</div>
                          <div className="text-[11px] text-slate-500">{o.buyer_phone}</div>
                        </td>
                        <td className="px-4 py-2.5 font-bold text-slate-700">
                          {o.item_count} org
                        </td>
                        <td className="px-4 py-2.5 font-extrabold text-slate-900">
                          Rp {Number(o.total_amount).toLocaleString("id-ID")}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              o.payment_status === "PAID"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {o.payment_status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-500">
                          {formatDateTime(o.paid_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 2: DETAIL PESERTA */}
          {activeTab === "PARTICIPANTS" && (
            <div className="mt-3 max-h-[360px] overflow-y-auto overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-emerald-50 font-bold uppercase text-emerald-900">
                  <tr>
                    <th className="px-4 py-3">Golongan</th>
                    <th className="px-4 py-3">Atlet / Pasangan</th>
                    <th className="px-4 py-3">Klub</th>
                    <th className="px-4 py-3">Biaya</th>
                    <th className="px-4 py-3">Status & Pembayar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredParticipants.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-400">
                        Tidak ada data peserta yang cocok.
                      </td>
                    </tr>
                  ) : (
                    filteredParticipants.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-bold text-emerald-700">
                          {p.event_code}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-bold text-slate-900">
                            {p.nama_depan} {p.nama_belakang}
                          </div>
                          {p.partner_nama_depan && (
                            <div className="text-[11px] font-semibold text-slate-600">
                              & {p.partner_nama_depan} {p.partner_nama_belakang}
                            </div>
                          )}
                          {p.registration_number && (
                            <div className="font-mono text-[10px] text-emerald-700">
                              {p.registration_number}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">{p.klub || "-"}</td>
                        <td className="px-4 py-2.5 font-extrabold text-slate-900">
                          Rp {Number(p.amount).toLocaleString("id-ID")}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              p.payment_status === "PAID"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {p.payment_status === "PAID" ? "LUNAS" : "BELUM BAYAR"}
                          </span>
                          {p.buyer_name && (
                            <div className="mt-0.5 text-[10px] text-slate-500">
                              Oleh: {p.buyer_name} ({p.buyer_phone})
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 3: REKAP PER GOLONGAN */}
          {activeTab === "GOLONGAN" && (
            <div className="mt-3 max-h-[360px] overflow-y-auto overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-emerald-50 font-bold uppercase text-emerald-900">
                  <tr>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Nama Golongan</th>
                    <th className="px-4 py-3">Lunas / Total</th>
                    <th className="px-4 py-3">Uang Masuk</th>
                    <th className="px-4 py-3">Belum Masuk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {byEvent.map((ev) => (
                    <tr key={ev.event_code} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono font-bold text-emerald-700">
                        {ev.event_code}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-800">
                        {ev.event_name}
                      </td>
                      <td className="px-4 py-2.5 font-bold text-slate-900">
                        {ev.lunas} / {ev.total_peserta}
                      </td>
                      <td className="px-4 py-2.5 font-extrabold text-emerald-700">
                        Rp {ev.uang_masuk.toLocaleString("id-ID")}
                      </td>
                      <td className="px-4 py-2.5 font-bold text-amber-700">
                        Rp {ev.belum_masuk.toLocaleString("id-ID")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}