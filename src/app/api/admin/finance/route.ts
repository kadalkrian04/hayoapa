import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";
import { getAdminSession } from "@/lib/admin-auth";

export async function GET(req: Request) {
  await connection();
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi login habis. Silakan login ulang." },
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const tournamentId = Number(searchParams.get("tournament_id"));

    if (!tournamentId) {
      return NextResponse.json(
        { error: "Parameter tournament_id wajib diisi." },
        { status: 400 }
      );
    }

    // 1. Detail Peserta + Info Pembayar (jika sudah checkout)
    const participants = await sql`
      SELECT
        p.id,
        p.id_pbsi,
        p.nama_depan,
        p.nama_belakang,
        p.klub,
        p.kota_kab,
        p.partner_id_pbsi,
        p.partner_nama_depan,
        p.partner_nama_belakang,
        p.amount,
        p.payment_status,
        p.registration_number,
        e.code AS event_code,
        e.name AS event_name,
        e.category_type,
        ord.ref_id,
        ord.buyer_name,
        ord.buyer_phone,
        ord.paid_at
      FROM participants p
      JOIN events e ON p.event_id = e.id
      LEFT JOIN LATERAL (
        SELECT o.ref_id, o.buyer_name, o.buyer_phone, o.paid_at
        FROM checkout_order_items coi
        JOIN checkout_orders o ON o.id = coi.order_id
        WHERE coi.participant_id = p.id
        ORDER BY (o.payment_status = 'PAID') DESC, o.id DESC
        LIMIT 1
      ) ord ON TRUE
      WHERE p.tournament_id = ${tournamentId}
      ORDER BY p.payment_status DESC, e.code ASC, p.klub ASC, p.nama_depan ASC
    `;

    // 2. Riwayat Transaksi Checkout per Event
    const orders = await sql`
      SELECT
        id,
        ref_id,
        buyer_name,
        buyer_phone,
        total_amount,
        item_count,
        payment_status,
        created_at,
        paid_at
      FROM checkout_orders
      WHERE tournament_id = ${tournamentId}
      ORDER BY id DESC
    `;

    // 3. Hitung Ringkasan & Rekap per Golongan
    let totalPaidRevenue = 0;
    let totalUnpaidRevenue = 0;
    let paidCount = 0;
    let unpaidCount = 0;

    const eventMap = new Map<
      string,
      {
        event_code: string;
        event_name: string;
        total_peserta: number;
        lunas: number;
        belum_bayar: number;
        uang_masuk: number;
        belum_masuk: number;
      }
    >();

    for (const p of participants) {
      const amt = Number(p.amount) || 0;
      const isPaid = p.payment_status === "PAID";

      if (isPaid) {
        totalPaidRevenue += amt;
        paidCount++;
      } else {
        totalUnpaidRevenue += amt;
        unpaidCount++;
      }

      const existing = eventMap.get(p.event_code) || {
        event_code: p.event_code,
        event_name: p.event_name,
        total_peserta: 0,
        lunas: 0,
        belum_bayar: 0,
        uang_masuk: 0,
        belum_masuk: 0,
      };

      existing.total_peserta += 1;
      if (isPaid) {
        existing.lunas += 1;
        existing.uang_masuk += amt;
      } else {
        existing.belum_bayar += 1;
        existing.belum_masuk += amt;
      }

      eventMap.set(p.event_code, existing);
    }

    const byEvent = Array.from(eventMap.values()).sort((a, b) =>
      a.event_code.localeCompare(b.event_code)
    );

    const paidOrdersCount = orders.filter((o) => o.payment_status === "PAID").length;

    return NextResponse.json({
      summary: {
        total_participants: participants.length,
        paid_participants: paidCount,
        unpaid_participants: unpaidCount,
        total_paid_revenue: totalPaidRevenue,
        total_unpaid_revenue: totalUnpaidRevenue,
        total_potential_revenue: totalPaidRevenue + totalUnpaidRevenue,
        total_orders: orders.length,
        paid_orders: paidOrdersCount,
      },
      by_event: byEvent,
      orders,
      participants,
    });
  } catch (err) {
    console.error("Finance GET Error:", err);
    return NextResponse.json(
      { error: "Gagal memuat laporan keuangan." },
      { status: 500 }
    );
  }
}