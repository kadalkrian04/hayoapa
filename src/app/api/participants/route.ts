import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET() {
  await connection();
  try {
    const participants = await sql`
      SELECT
        p.id,
        p.event_id,
        p.id_pbsi,
        p.nama_depan,
        p.nama_belakang,
        p.gender,
        p.klub,
        p.kota_kab,
        p.partner_id_pbsi,
        p.partner_nama_depan,
        p.partner_nama_belakang,
        p.partner_klub,
        p.amount,
        p.payment_status,
        p.registration_number,
        e.code AS event_code,
        e.name AS event_name,
        e.category_type
      FROM participants p
      JOIN events e ON p.event_id = e.id
      ORDER BY p.payment_status ASC, p.klub ASC, p.nama_depan ASC
    `;
    return NextResponse.json({ participants });
  } catch (err) {
    console.error("Participants GET Error:", err);
    return NextResponse.json(
      { error: "Gagal memuat daftar peserta." },
      { status: 500 }
    );
  }
}