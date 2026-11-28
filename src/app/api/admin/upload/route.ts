import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

interface ParsedParticipant {
  unique_key: string;
  id_pbsi: string;
  nama_depan: string;
  nama_belakang?: string;
  tgl_lahir?: string;
  gender?: string;
  klub?: string;
  kota_kab?: string;
  propinsi?: string;
  tgl_daftar_kej?: string;
  yang_mendaftarkan?: string;
  partner_id_pbsi?: string | null;
  partner_nama_depan?: string | null;
  partner_nama_belakang?: string | null;
  partner_klub?: string | null;
}

export async function POST(req: Request) {
  try {
    const { admin_password, tournament_id, event_code, rows } = (await req.json()) as {
      admin_password: string;
      tournament_id: number;
      event_code: string;
      rows: ParsedParticipant[];
    };

    const expectedPass = process.env.ADMIN_PASSWORD || "adminpbsijatim2026";
    if (admin_password !== expectedPass) {
      return NextResponse.json({ error: "Password Admin salah." }, { status: 401 });
    }

    if (!tournament_id || !event_code || !Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json(
        { error: "Event tujuan, kode golongan, dan data peserta wajib ada." },
        { status: 400 }
      );
    }

    const codeClean = event_code.trim().toUpperCase();
    const events = await sql`
      SELECT id, price FROM events WHERE UPPER(code) = ${codeClean} LIMIT 1
    `;

    if (events.length === 0) {
      return NextResponse.json(
        { error: `Kode golongan "${codeClean}" tidak ditemukan di tabel events.` },
        { status: 404 }
      );
    }

    const eventId = events[0].id;
    const eventPrice = events[0].price;
    let savedCount = 0;

    for (const row of rows) {
      if (!row.id_pbsi || !row.nama_depan) continue;

      await sql`
        INSERT INTO participants (
          tournament_id, event_id, unique_key, id_pbsi, nama_depan, nama_belakang, tgl_lahir,
          gender, klub, kota_kab, propinsi, tgl_daftar_kej, yang_mendaftarkan,
          partner_id_pbsi, partner_nama_depan, partner_nama_belakang, partner_klub,
          amount
        ) VALUES (
          ${tournament_id},
          ${eventId},
          ${row.unique_key},
          ${row.id_pbsi},
          ${row.nama_depan},
          ${row.nama_belakang || ""},
          ${row.tgl_lahir || ""},
          ${row.gender || ""},
          ${row.klub || ""},
          ${row.kota_kab || ""},
          ${row.propinsi || ""},
          ${row.tgl_daftar_kej || ""},
          ${row.yang_mendaftarkan || ""},
          ${row.partner_id_pbsi || null},
          ${row.partner_nama_depan || null},
          ${row.partner_nama_belakang || null},
          ${row.partner_klub || null},
          ${eventPrice}
        )
        ON CONFLICT (tournament_id, event_id, unique_key) DO UPDATE SET
          nama_depan = EXCLUDED.nama_depan,
          nama_belakang = EXCLUDED.nama_belakang,
          klub = EXCLUDED.klub,
          kota_kab = EXCLUDED.kota_kab,
          propinsi = EXCLUDED.propinsi,
          partner_nama_depan = EXCLUDED.partner_nama_depan,
          partner_nama_belakang = EXCLUDED.partner_nama_belakang,
          partner_klub = EXCLUDED.partner_klub
      `;
      savedCount++;
    }

    return NextResponse.json({
      ok: true,
      event_code: codeClean,
      saved: savedCount,
    });
  } catch (err) {
    console.error("Admin Upload Error:", err);
    return NextResponse.json({ error: "Gagal menyimpan data sheet." }, { status: 500 });
  }
}