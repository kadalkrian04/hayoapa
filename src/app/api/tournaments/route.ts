import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";
import { getAdminSession } from "@/lib/admin-auth";

// GET: Ambil daftar event (publik: hanya yang aktif, admin: ?all=true)
export async function GET(req: Request) {
  await connection();
  try {
    const { searchParams } = new URL(req.url);
    const showAll = searchParams.get("all") === "true";

    if (showAll) {
      const session = await getAdminSession();
      if (!session) {
        return NextResponse.json({ error: "Sesi habis, silakan login ulang." }, { status: 401 });
      }
    }

    const tournaments = showAll
      ? await sql`
          SELECT t.*,
            (SELECT COUNT(*)::int FROM participants p WHERE p.tournament_id = t.id) AS total_participants,
            (SELECT COUNT(*)::int FROM participants p WHERE p.tournament_id = t.id AND p.payment_status = 'PAID') AS paid_participants
          FROM tournaments t
          ORDER BY t.is_active DESC, t.id DESC
        `
      : await sql`
          SELECT t.*,
            (SELECT COUNT(*)::int FROM participants p WHERE p.tournament_id = t.id) AS total_participants
          FROM tournaments t
          WHERE t.is_active = TRUE
          ORDER BY t.id DESC
        `;

    return NextResponse.json({ tournaments });
  } catch (err) {
    console.error("Tournaments GET Error:", err);
    return NextResponse.json({ error: "Gagal memuat daftar event." }, { status: 500 });
  }
}

// POST: Buat event baru (khusus Admin/Super Admin yang sudah login)
export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi login habis. Silakan login ulang." }, { status: 401 });
  }

  try {
    const { name, event_date, location } = (await req.json()) as {
      name: string;
      event_date?: string;
      location?: string;
    };

    if (!name?.trim()) {
      return NextResponse.json({ error: "Nama event wajib diisi." }, { status: 400 });
    }

    const inserted = await sql`
      INSERT INTO tournaments (name, event_date, location, is_active)
      VALUES (${name.trim()}, ${event_date?.trim() || ""}, ${location?.trim() || ""}, TRUE)
      RETURNING *
    `;

    return NextResponse.json({ ok: true, tournament: inserted[0] }, { status: 201 });
  } catch (err) {
    console.error("Tournaments POST Error:", err);
    return NextResponse.json({ error: "Gagal membuat event baru." }, { status: 500 });
  }
}

// PATCH: Ubah status Aktif / Arsip event
export async function PATCH(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi login habis. Silakan login ulang." }, { status: 401 });
  }

  try {
    const { id, is_active } = (await req.json()) as {
      id: number;
      is_active: boolean;
    };

    if (!id) {
      return NextResponse.json({ error: "ID event tidak valid." }, { status: 400 });
    }

    await sql`
      UPDATE tournaments
      SET is_active = ${Boolean(is_active)}
      WHERE id = ${id}
    `;

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Tournaments PATCH Error:", err);
    return NextResponse.json({ error: "Gagal mengubah status event." }, { status: 500 });
  }
}