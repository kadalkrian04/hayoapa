"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  CheckCircle2,
  Clock,
  ShoppingCart,
  Loader2,
  RefreshCw,
  Users,
  X,
  CreditCard,
  Calendar,
  MapPin,
  Trophy,
} from "lucide-react";

interface Tournament {
  id: number;
  name: string;
  event_date: string;
  location: string;
  total_participants: number;
}

interface Participant {
  id: number;
  tournament_id: number;
  event_id: number;
  event_code: string;
  event_name: string;
  category_type: string;
  id_pbsi: string;
  nama_depan: string;
  nama_belakang: string;
  gender: string;
  klub: string;
  kota_kab: string;
  partner_id_pbsi: string | null;
  partner_nama_depan: string | null;
  partner_nama_belakang: string | null;
  partner_klub: string | null;
  amount: number;
  payment_status: "UNPAID" | "PAID";
  registration_number: string | null;
}

export default function CheckoutBoard() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [activeTournamentId, setActiveTournamentId] = useState<number | null>(null);

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [feePerPerson, setFeePerPerson] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filter & Search
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "UNPAID" | "PAID">("ALL");

  // Keranjang Checklist
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Modal Checkout
  const [showModal, setShowModal] = useState(false);
  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    fetch("/api/tournaments", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        const list: Tournament[] = data.tournaments || [];
        setTournaments(list);
        if (list.length > 0) {
          setActiveTournamentId(list[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, []);

  const fetchParticipants = async (tournamentId: number, isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch(`/api/participants?tournament_id=${tournamentId}`, {
        cache: "no-store",
      });
      const data = await res.json();
      setParticipants(data.participants || []);
      setFeePerPerson(Number(data.service_fee_per_person || 0));
    } catch {
      setErrorMsg("Gagal memuat data peserta.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (activeTournamentId !== null) {
      setSelectedIds([]);
      setEventFilter("ALL");
      setSearch("");
      fetchParticipants(activeTournamentId);
    }
  }, [activeTournamentId]);

  const eventOptions = useMemo(() => {
    const map = new Map<string, string>();
    participants.forEach((p) => map.set(p.event_code, p.event_name));
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [participants]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participants.filter((p) => {
      if (eventFilter !== "ALL" && p.event_code !== eventFilter) return false;
      if (statusFilter !== "ALL" && p.payment_status !== statusFilter) return false;
      if (!q) return true;

      const fullName = `${p.nama_depan} ${p.nama_belakang}`.toLowerCase();
      const partnerName = `${p.partner_nama_depan || ""} ${p.partner_nama_belakang || ""}`.toLowerCase();
      return (
        fullName.includes(q) ||
        partnerName.includes(q) ||
        p.id_pbsi.toLowerCase().includes(q) ||
        (p.partner_id_pbsi || "").toLowerCase().includes(q) ||
        (p.klub || "").toLowerCase().includes(q) ||
        p.event_code.toLowerCase().includes(q)
      );
    });
  }, [participants, search, eventFilter, statusFilter]);

  const unpaidInFiltered = useMemo(
    () => filtered.filter((p) => p.payment_status === "UNPAID"),
    [filtered]
  );

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allFilteredSelected =
    unpaidInFiltered.length > 0 &&
    unpaidInFiltered.every((p) => selectedIds.includes(p.id));

  const toggleSelectAllFiltered = () => {
    const ids = unpaidInFiltered.map((p) => p.id);
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const selectedItems = useMemo(
    () => participants.filter((p) => selectedIds.includes(p.id)),
    [participants, selectedIds]
  );

  const subtotalAmount = useMemo(
    () => selectedItems.reduce((sum, p) => sum + Number(p.amount), 0),
    [selectedItems]
  );

  const totalServiceFee = selectedIds.length * feePerPerson;
  const totalAmount = subtotalAmount + totalServiceFee;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participant_ids: selectedIds,
          buyer_name: buyerName,
          buyer_phone: buyerPhone,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal membuat transaksi pembayaran.");
        setSubmitting(false);
        return;
      }

      if (data.checkout_url) {
        window.location.href = data.checkout_url;
      } else {
        setErrorMsg("URL pembayaran tidak tersedia.");
        setSubmitting(false);
      }
    } catch {
      setErrorMsg("Terjadi gangguan koneksi ke server pembayaran.");
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Pemilih Multi-Event */}
      {tournaments.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Pilih Kejuaraan / Event Aktif
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {tournaments.map((t) => {
              const isSelected = t.id === activeTournamentId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTournamentId(t.id)}
                  className={`flex flex-col rounded-xl border p-3.5 text-left transition ${
                    isSelected
                      ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20"
                      : "border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="line-clamp-1 font-extrabold text-slate-900">
                      {t.name}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isSelected
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {t.total_participants} Peserta
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-slate-500">
                    {t.event_date && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-emerald-600" />
                        {t.event_date}
                      </span>
                    )}
                    {t.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-emerald-600" />
                        {t.location}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bar Pencarian & Filter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari Nama Atlet, ID PBSI, atau Klub..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="ALL">Semua Golongan ({participants.length})</option>
              {eventOptions.map(([code, name]) => (
                <option key={code} value={code}>
                  {code} - {name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "ALL" | "UNPAID" | "PAID")
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="ALL">Semua Status</option>
              <option value="UNPAID">Belum Bayar</option>
              <option value="PAID">Lunas</option>
            </select>

            <button
              type="button"
              onClick={() =>
                activeTournamentId && fetchParticipants(activeTournamentId, true)
              }
              disabled={refreshing}
              title="Refresh data"
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 px-3 text-slate-700 hover:bg-slate-100"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
          <p className="text-slate-600">
            Menampilkan <span className="font-bold text-slate-900">{filtered.length}</span> peserta. Centang peserta yang ingin dibayar.
            {feePerPerson > 0 && (
              <span className="ml-1 font-semibold text-emerald-700">
                (Fee registrasi: Rp {feePerPerson.toLocaleString("id-ID")}/peserta)
              </span>
            )}
          </p>
          {unpaidInFiltered.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAllFiltered}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3.5 py-1.5 font-bold text-emerald-800 transition hover:bg-emerald-200"
            >
              <Users className="h-3.5 w-3.5" />
              {allFilteredSelected
                ? `Batal Pilih (${unpaidInFiltered.length})`
                : `Pilih Semua Belum Bayar (${unpaidInFiltered.length})`}
            </button>
          )}
        </div>
      </div>

      {/* Daftar Peserta: Mobile Card (HP) & Desktop Table (PC) */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-slate-500">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
            <p className="text-sm font-medium">Memuat daftar peserta...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 text-center text-sm text-slate-500">
            Data peserta tidak ditemukan untuk event ini.
          </div>
        ) : (
          <>
            {/* TAMPILAN HP (Card List Scrollable) */}
            <div className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto md:hidden">
              {filtered.map((p) => {
                const isPaid = p.payment_status === "PAID";
                const isChecked = selectedIds.includes(p.id);

                return (
                  <div
                    key={p.id}
                    onClick={() => !isPaid && toggleSelect(p.id)}
                    className={`p-4 transition ${
                      isPaid
                        ? "bg-emerald-50/30"
                        : isChecked
                        ? "bg-yellow-50/80"
                        : "bg-white active:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        disabled={isPaid}
                        checked={isChecked}
                        onChange={() => toggleSelect(p.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-1 h-5 w-5 shrink-0 rounded border-slate-300 accent-emerald-600 disabled:opacity-40"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-block rounded-lg bg-emerald-100 px-2.5 py-0.5 font-mono text-xs font-extrabold text-emerald-800">
                            {p.event_code} • {p.category_type}
                          </span>
                          {isPaid ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" /> LUNAS
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                              <Clock className="h-3 w-3" /> BELUM BAYAR
                            </span>
                          )}
                        </div>

                        <div className="mt-2">
                          <p className="text-sm font-extrabold text-slate-900">
                            {p.nama_depan} {p.nama_belakang}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            ID PBSI: {p.id_pbsi}
                          </p>
                          {p.partner_nama_depan && (
                            <div className="mt-1 border-t border-dashed border-slate-200 pt-1">
                              <p className="text-sm font-bold text-slate-800">
                                & {p.partner_nama_depan} {p.partner_nama_belakang}
                              </p>
                              <p className="font-mono text-[11px] text-slate-500">
                                ID PBSI: {p.partner_id_pbsi}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-end justify-between gap-2 border-t border-slate-100 pt-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-700">
                              {p.klub || "-"}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {p.kota_kab || "-"}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-sm font-black text-emerald-700">
                              Rp {Number(p.amount).toLocaleString("id-ID")}
                            </p>
                            {isPaid && p.registration_number && (
                              <p className="font-mono text-[10px] font-bold text-emerald-800">
                                {p.registration_number}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* TAMPILAN LAPTOP / PC (Table Scrollable) */}
            <div className="hidden max-h-[520px] overflow-y-auto overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 z-10 border-b border-emerald-100 bg-emerald-50 text-xs font-bold uppercase tracking-wider text-emerald-900">
                  <tr>
                    <th className="w-12 px-4 py-3.5 text-center">Pilih</th>
                    <th className="px-4 py-3.5">Golongan</th>
                    <th className="px-4 py-3.5">Nama Atlet / Pasangan</th>
                    <th className="px-4 py-3.5">Klub & Kota</th>
                    <th className="px-4 py-3.5">Biaya</th>
                    <th className="px-4 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filtered.map((p) => {
                    const isPaid = p.payment_status === "PAID";
                    const isChecked = selectedIds.includes(p.id);

                    return (
                      <tr
                        key={p.id}
                        onClick={() => !isPaid && toggleSelect(p.id)}
                        className={`transition ${
                          isPaid
                            ? "bg-emerald-50/25"
                            : isChecked
                            ? "cursor-pointer bg-yellow-50/70"
                            : "cursor-pointer hover:bg-slate-50"
                        }`}
                      >
                        <td className="px-4 py-3.5 text-center">
                          <input
                            type="checkbox"
                            disabled={isPaid}
                            checked={isChecked}
                            onChange={() => toggleSelect(p.id)}
                            onClick={(e) => e.stopPropagation()}
                            className="h-4 w-4 rounded border-slate-300 accent-emerald-600 disabled:opacity-40"
                          />
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-block rounded-lg bg-emerald-100 px-2.5 py-0.5 font-mono text-xs font-extrabold text-emerald-800">
                            {p.event_code}
                          </span>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {p.category_type}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-slate-900">
                            {p.nama_depan} {p.nama_belakang}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            ID PBSI: {p.id_pbsi}
                          </div>
                          {p.partner_nama_depan && (
                            <div className="mt-1 border-t border-dashed border-slate-200 pt-1">
                              <div className="font-bold text-slate-800">
                                & {p.partner_nama_depan} {p.partner_nama_belakang}
                              </div>
                              <div className="font-mono text-[11px] text-slate-500">
                                ID PBSI: {p.partner_id_pbsi}
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-800">{p.klub || "-"}</div>
                          <div className="text-xs text-slate-500">{p.kota_kab || "-"}</div>
                        </td>
                        <td className="px-4 py-3.5 font-extrabold text-slate-900">
                          Rp {Number(p.amount).toLocaleString("id-ID")}
                        </td>
                        <td className="px-4 py-3.5">
                          {isPaid ? (
                            <div>
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" /> LUNAS
                              </span>
                              {p.registration_number && (
                                <div className="mt-1 font-mono text-[11px] font-bold text-emerald-800">
                                  {p.registration_number}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                              <Clock className="h-3.5 w-3.5" /> BELUM BAYAR
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Floating Checkout Bar ala Shopee */}
      {selectedIds.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-emerald-200 bg-white/95 px-4 py-3.5 shadow-2xl backdrop-blur-md">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Terpilih{" "}
                <span className="font-extrabold text-emerald-700">
                  {selectedIds.length}
                </span>{" "}
                peserta
                {totalServiceFee > 0 && (
                  <span className="ml-1 text-[11px] text-slate-400">
                    (+ fee Rp {totalServiceFee.toLocaleString("id-ID")})
                  </span>
                )}
              </p>
              <p className="text-lg font-black text-slate-900 md:text-xl">
                Rp {totalAmount.toLocaleString("id-ID")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="rounded-full border border-slate-300 px-3.5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg("");
                  setShowModal(true);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-yellow-400 px-5 py-2.5 text-sm font-extrabold text-emerald-950 shadow-md transition hover:bg-yellow-300"
              >
                <ShoppingCart className="h-4 w-4" />
                Checkout ({selectedIds.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Pembayar */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Konfirmasi Checkout
                </h3>
                <p className="text-xs text-slate-500">
                  Pembayaran via Solosmartpay (QRIS / VA / E-Wallet)
                </p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-1.5 rounded-2xl bg-emerald-50 p-4 text-xs">
              <div className="flex items-center justify-between font-semibold text-emerald-900">
                <span>Subtotal ({selectedIds.length} peserta)</span>
                <span>Rp {subtotalAmount.toLocaleString("id-ID")}</span>
              </div>
              {totalServiceFee > 0 && (
                <div className="flex items-center justify-between font-semibold text-emerald-800">
                  <span>
                    Fee Registrasi (Rp {feePerPerson.toLocaleString("id-ID")} × {selectedIds.length})
                  </span>
                  <span>Rp {totalServiceFee.toLocaleString("id-ID")}</span>
                </div>
              )}
              <div className="mt-2 flex items-center justify-between border-t border-emerald-200/80 pt-2">
                <span className="font-bold text-emerald-950">Total Tagihan</span>
                <span className="text-xl font-black text-emerald-700">
                  Rp {totalAmount.toLocaleString("id-ID")}
                </span>
              </div>
            </div>

            {errorMsg && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCheckoutSubmit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-emerald-950">
                  Nama Pembayar / Perwakilan Klub *
                </label>
                <input
                  type="text"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Contoh: Budi (Pelatih PB Satria)"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-emerald-950">
                  No. WhatsApp Aktif *
                </label>
                <input
                  type="tel"
                  required
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-yellow-400 py-3 text-sm font-extrabold text-emerald-950 shadow-sm transition hover:bg-yellow-300 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CreditCard className="h-4 w-4" />
                )}
                {submitting ? "Menghubungkan Solosmartpay..." : "Bayar Sekarang"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}