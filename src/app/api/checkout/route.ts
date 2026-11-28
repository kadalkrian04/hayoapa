import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { createSolosmartpayCheckout } from "@/lib/solosmartpay";

export async function POST(req: Request) {
  try {
    const { participant_ids, buyer_name, buyer_phone } = (await req.json()) as {
      participant_ids: number[];
      buyer_name: string;
      buyer_phone: string;
    };

    if (!Array.isArray(participant_ids) || participant_ids.length === 0) {
      return NextResponse.json(
        { error: "Pilih minimal 1 peserta untuk dibayar." },
        { status: 400 }
      );
    }

    if (!buyer_name?.trim() || !buyer_phone?.trim()) {
      return NextResponse.json(
        { error: "Nama pembayar dan No. WhatsApp wajib diisi." },
        { status: 400 }
      );
    }

    const selected = await sql`
      SELECT id, tournament_id, amount, payment_status, nama_depan
      FROM participants
      WHERE id = ANY(${participant_ids}::int[])
    `;

    if (selected.length === 0) {
      return NextResponse.json(
        { error: "Data peserta tidak ditemukan." },
        { status: 404 }
      );
    }

    const alreadyPaid = selected.find((p) => p.payment_status === "PAID");
    if (alreadyPaid) {
      return NextResponse.json(
        { error: `Peserta ${alreadyPaid.nama_depan} sudah berstatus LUNAS.` },
        { status: 409 }
      );
    }

    // Ambil fee registrasi per orang dari pengaturan Super Admin
    const feeRows = await sql`
      SELECT service_fee_per_person FROM payment_settings WHERE id = 1 LIMIT 1
    `;
    const feePerPerson = Number(feeRows[0]?.service_fee_per_person || 0);

    const tournamentId = selected[0].tournament_id || null;
    const subtotalAmount = selected.reduce((sum, p) => sum + Number(p.amount), 0);
    const totalFee = selected.length * feePerPerson;
    const totalAmount = subtotalAmount + totalFee;

    const refId = `PBSI-${Date.now()}-${selected.length}P`.slice(0, 50);
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");

    const checkout = await createSolosmartpayCheckout({
      reference: refId,
      amount: totalAmount,
      redirectUrl: `${appUrl}/?payment=success&ref=${refId}`,
    });

    const insertedOrder = await sql`
      INSERT INTO checkout_orders (
        tournament_id, ref_id, buyer_name, buyer_phone, total_amount, service_fee, item_count, payment_status, pay_url
      ) VALUES (
        ${tournamentId}, ${refId}, ${buyer_name.trim()}, ${buyer_phone.trim()}, ${totalAmount}, ${totalFee}, ${selected.length}, 'PENDING', ${checkout.checkoutUrl}
      )
      RETURNING id
    `;

    const orderId = insertedOrder[0].id;

    for (const p of selected) {
      await sql`
        INSERT INTO checkout_order_items (order_id, participant_id)
        VALUES (${orderId}, ${p.id})
      `;
    }

    return NextResponse.json({
      message: "Checkout berhasil dibuat.",
      ref_id: refId,
      subtotal_amount: subtotalAmount,
      service_fee: totalFee,
      total_amount: totalAmount,
      checkout_url: checkout.checkoutUrl,
    });
  } catch (err: unknown) {
    console.error("Checkout Error:", err);
    const message =
      err instanceof Error ? err.message : "Gagal memproses checkout.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}