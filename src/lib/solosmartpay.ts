import { sql } from "@/lib/db";

interface CheckoutParams {
  reference: string;
  amount: number;
  redirectUrl: string;
}

export async function getSolosmartpayConfig() {
  const rows = await sql`
    SELECT base_url, merchant_code, api_key, webhook_secret, is_sandbox
    FROM payment_settings
    WHERE id = 1
    LIMIT 1
  `;

  const row = rows[0];
  return {
    baseUrl: (row?.base_url || process.env.SOLOSMARTPAY_BASE_URL || "https://api.solosmartpay.com").replace(/\/$/, ""),
    merchantCode: row?.merchant_code || process.env.SOLOSMARTPAY_MERCHANT_CODE || "",
    apiKey: row?.api_key || process.env.SOLOSMARTPAY_API_KEY || "",
    webhookSecret: row?.webhook_secret || process.env.SOLOSMARTPAY_WEBHOOK_SECRET || "",
    isSandbox: row ? Boolean(row.is_sandbox) : true,
  };
}

export async function createSolosmartpayCheckout({
  reference,
  amount,
  redirectUrl,
}: CheckoutParams) {
  const config = await getSolosmartpayConfig();

  if (!config.apiKey) {
    throw new Error("API Key Solosmartpay belum diatur oleh Super Admin.");
  }

  const endpoint = `${config.baseUrl}/v1/checkout`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
      ...(config.merchantCode ? { "X-Merchant-Code": config.merchantCode } : {}),
    },
    body: JSON.stringify({
      reference,
      amount: Math.round(amount),
      redirect_url: redirectUrl,
      sandbox: config.isSandbox,
    }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(
      data?.message || data?.error || `Solosmartpay error (${res.status})`
    );
  }

  const checkoutUrl =
    data?.checkout_url ||
    data?.data?.checkout_url ||
    data?.pay_url ||
    data?.data?.pay_url ||
    data?.url;

  if (!checkoutUrl) {
    throw new Error("URL pembayaran tidak dikembalikan oleh Solosmartpay.");
  }

  return {
    checkoutUrl: String(checkoutUrl),
    raw: data,
  };
}