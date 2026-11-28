"use client";

import { useEffect, useState } from "react";
import { CreditCard, Save, Loader2, CheckCircle2, Copy, Check } from "lucide-react";

export default function AdminPaymentSettingsPanel() {
  const [baseUrl, setBaseUrl] = useState("https://api.solosmartpay.com");
  const [merchantCode, setMerchantCode] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [serviceFeePerPerson, setServiceFeePerPerson] = useState("0");
  const [isSandbox, setIsSandbox] = useState(true);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhook/solosmartpay`
      : "/api/webhook/solosmartpay";

  useEffect(() => {
    fetch("/api/admin/payment-settings", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.settings) {
          setBaseUrl(data.settings.base_url || "https://api.solosmartpay.com");
          setMerchantCode(data.settings.merchant_code || "");
          setApiKey(data.settings.api_key || "");
          setWebhookSecret(data.settings.webhook_secret || "");
          setServiceFeePerPerson(String(data.settings.service_fee_per_person ?? 0));
          setIsSandbox(Boolean(data.settings.is_sandbox));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/admin/payment-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base_url: baseUrl,
          merchant_code: merchantCode,
          api_key: apiKey,
          webhook_secret: webhookSecret,
          service_fee_per_person: Math.max(0, Math.round(Number(serviceFeePerPerson || 0))),
          is_sandbox: isSandbox,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Gagal menyimpan pengaturan.");
      } else {
        setMsg("Pengaturan Solosmartpay & Fee Registrasi berhasil disimpan.");
      }
    } catch {
      setErr("Gangguan koneksi.");
    } finally {
      setSaving(false);
    }
  };

  const copyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-3xl border border-emerald-300/70 bg-white p-6 shadow-xl">
      <div className="flex items-center gap-2">
        <CreditCard className="h-5 w-5 text-emerald-700" />
        <h2 className="text-lg font-extrabold text-slate-900">
          Pengaturan API Solosmartpay & Fee per Orang (Khusus Super Admin)
        </h2>
      </div>
      <p className="text-xs text-slate-500">
        Atur kredensial Solosmartpay dan biaya fee registrasi per peserta/pasangan yang di-checkout.
      </p>

      {/* Info URL Webhook */}
      <div className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
          URL Webhook / Callback (Tempel di Dashboard Solosmartpay)
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <code className="flex-1 truncate rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800">
            {webhookUrl}
          </code>
          <button
            type="button"
            onClick={copyWebhook}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Tersalin" : "Salin"}
          </button>
        </div>
      </div>

      {msg && (
        <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {msg}
        </div>
      )}
      {err && (
        <div className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {err}
        </div>
      )}

      {loading ? (
        <div className="py-8 text-center text-xs text-slate-500">Memuat pengaturan...</div>
      ) : (
        <form onSubmit={handleSave} className="mt-4 grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Base URL API *
            </label>
            <input
              type="url"
              required
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.solosmartpay.com"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Merchant Code / ID (Opsional)
            </label>
            <input
              type="text"
              value={merchantCode}
              onChange={(e) => setMerchantCode(e.target.value)}
              placeholder="Masukkan Merchant Code"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              API Key / Bearer Token *
            </label>
            <input
              type="password"
              required
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="••••••••••••••••"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Biaya Fee Registrasi per Orang (Rp)
            </label>
            <input
              type="number"
              min={0}
              step={500}
              value={serviceFeePerPerson}
              onChange={(e) => setServiceFeePerPerson(e.target.value)}
              placeholder="Contoh: 2500 (0 jika gratis)"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Webhook Secret / Callback Token
            </label>
            <input
              type="password"
              value={webhookSecret}
              onChange={(e) => setWebhookSecret(e.target.value)}
              placeholder="Opsional, untuk verifikasi webhook"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 md:col-span-2">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-bold text-slate-800">
              <input
                type="checkbox"
                checked={isSandbox}
                onChange={(e) => setIsSandbox(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              Mode Sandbox (Testing)
            </label>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-yellow-400 px-5 py-2 text-xs font-extrabold text-emerald-950 shadow-sm hover:bg-yellow-300 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Simpan Pengaturan
            </button>
          </div>
        </form>
      )}
    </div>
  );
}