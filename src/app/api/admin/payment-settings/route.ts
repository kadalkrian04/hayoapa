import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";
import { getAdminSession } from "@/lib/admin-auth";

export async function GET() {
  await connection();
  const session = await getAdminSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Khusus Super Admin." }, { status: 403 });
  }

  try {
    const rows = await sql`
      SELECT id, provider, base_url, merchant_code, api_key, webhook_secret, is_sandbox, updated_at
      FROM payment_settings
      WHERE id = 1
      LIMIT 1
    `;

    return NextResponse.json({
      settings: rows[0] || {
        base_url: "https://api.solosmartpay.com",
        merchant_code: "",
        api_key: "",
        webhook_secret: "",
        is_sandbox: true,
      },
    });
  } catch (err) {
    console.error("Payment Settings GET Error:", err);
    return NextResponse.json({ error: "Gagal memuat pengaturan." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const session = await getAdminSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Khusus Super Admin." }, { status: 403 });
  }

  try {
    const { base_url, merchant_code, api_key, webhook_secret, is_sandbox } =
      (await req.json()) as {
        base_url: string;
        merchant_code?: string;
        api_key: string;
        webhook_secret?: string;
        is_sandbox?: boolean;
      };

    if (!base_url?.trim() || !api_key?.trim()) {
      return NextResponse.json(
        { error: "Base URL dan API Key Solosmartpay wajib diisi." },
        { status: 400 }
      );
    }

    await sql`
      INSERT INTO payment_settings (id, provider, base_url, merchant_code, api_key, webhook_secret, is_sandbox, updated_at)
      VALUES (
        1,
        'SOLOSMARTPAY',
        ${base_url.trim().replace(/\/$/, "")},
        ${(merchant_code || "").trim()},
        ${api_key.trim()},
        ${(webhook_secret || "").trim()},
        ${Boolean(is_sandbox)},
        CURRENT_TIMESTAMP
      )
      ON CONFLICT (id) DO UPDATE SET
        base_url = EXCLUDED.base_url,
        merchant_code = EXCLUDED.merchant_code,
        api_key = EXCLUDED.api_key,
        webhook_secret = EXCLUDED.webhook_secret,
        is_sandbox = EXCLUDED.is_sandbox,
        updated_at = CURRENT_TIMESTAMP
    `;

    return NextResponse.json({ ok: true, message: "Pengaturan Solosmartpay berhasil disimpan." });
  } catch (err) {
    console.error("Payment Settings PUT Error:", err);
    return NextResponse.json({ error: "Gagal menyimpan pengaturan." }, { status: 500 });
  }
}