import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET(req: Request) {
  await connection();
  try {
    const { searchParams } = new URL(req.url);
    const tournamentIdParam = searchParams.get("tournament_id");
    const tournamentId = tournamentIdParam ? Number(tournamentIdParam) : null;

    const feeRows = await sql`
      SELECT service_fee_per_person FROM payment_settings WHERE id = 1 LIMIT 1
    `;
    const serviceFeePerPerson = Number(feeRows[0]?.service_fee_per_person || 0);

    const participants = tournamentId
      ? await sql`
          SELECT
            p.id,
            p.tournament_id,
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
          WHERE p.tournament_id = ${tournamentId}
          ORDER BY p.payment_status ASC, p.klub ASC, p.nama_depan ASC
        `
      : await sql`
          SELECT
            p.id,
            p.tournament_id,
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
          JOIN tournaments t ON p.tournament_id = t.id
          WHERE t.is_active = TRUE
          ORDER BY p.payment_status ASC, p.klub ASC, p.nama_depan ASC
        `;

    return NextResponse.json({
      participants,
      service_fee_per_person: serviceFeePerPerson,
    });
  } catch (err) {
    console.error("Participants GET Error:", err);
    return NextResponse.json(
      { error: "Gagal memuat daftar peserta." },
      { status: 500 }
    );
  }
}