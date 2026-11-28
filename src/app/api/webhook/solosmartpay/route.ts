import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getSolosmartpayConfig } from "@/lib/solosmartpay";

export async function POST(req: Request) {
  try {
    const config = await getSolosmartpayConfig();
    const rawBody = await req.json();

    // Opsional: cek header secret/token jika dikonfigurasi di Super Admin
    if (config.webhookSecret) {
      const incomingToken =
        req.headers.get("x-callback-token") ||
        req.headers.get("x-webhook-secret") ||
        req.headers.get("authorization")?.replace("Bearer ", "") ||
        rawBody?.webhook_secret ||
        "";

      if (incomingToken && incomingToken !== config.webhookSecret) {
        return NextResponse.json({ error: "Invalid webhook secret" }, { status: 401 });
      }
    }

    const refId = String(
      rawBody?.reference ||
        rawBody?.ref_id ||
        rawBody?.merchant_ref ||
        rawBody?.data?.reference ||
        ""
    ).trim();

    const statusRaw = String(
      rawBody?.status || rawBody?.payment_status || rawBody?.data?.status || ""
    ).toUpperCase();

    if (!refId) {
      return NextResponse.json({ error: "Reference tidak ditemukan" }, { status: 400 });
    }

    const isPaid = ["PAID", "SUCCESS", "SETTLED", "COMPLETED"].includes(statusRaw);

    if (!isPaid) {
      return NextResponse.json({ ok: true, ignored: true, status: statusRaw });
    }

    // 1. Cari order berdasarkan ref_id
    const orders = await sql`
      SELECT id, payment_status FROM checkout_orders WHERE ref_id = ${refId} LIMIT 1
    `;

    if (orders.length === 0) {
      return NextResponse.json({ error: "Order tidak ditemukan" }, { status: 404 });
    }

    const order = orders[0];
    if (order.payment_status === "PAID") {
      return NextResponse.json({ ok: true, message: "Sudah lunas sebelumnya" });
    }

    // 2. Tandai order sebagai PAID
    await sql`
      UPDATE checkout_orders
      SET payment_status = 'PAID', paid_at = CURRENT_TIMESTAMP
      WHERE id = ${order.id}
    `;

    // 3. Ambil semua peserta di dalam order ini lalu ubah ke PAID + beri nomor registrasi
    const items = await sql`
      SELECT participant_id FROM checkout_order_items WHERE order_id = ${order.id}
    `;

    for (const item of items) {
      const regNum = `REG-${order.id}-${item.participant_id}`;
      await sql`
        UPDATE participants
        SET payment_status = 'PAID',
            registration_number = COALESCE(registration_number, ${regNum})
        WHERE id = ${item.participant_id}
      `;
    }

    return NextResponse.json({
      ok: true,
      ref_id: refId,
      updated_participants: items.length,
    });
  } catch (err) {
    console.error("Solosmartpay Webhook Error:", err);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}