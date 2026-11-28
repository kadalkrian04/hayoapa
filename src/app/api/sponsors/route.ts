import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";
import { getAdminSession } from "@/lib/admin-auth";

// GET: Publik hanya dapat sponsor aktif, Super Admin (?all=true) dapat semua
export async function GET(req: Request) {
  await connection();
  try {
    const { searchParams } = new URL(req.url);
    const showAll = searchParams.get("all") === "true";

    if (showAll) {
      const session = await getAdminSession();
      if (!session || session.role !== "SUPER_ADMIN") {
        return NextResponse.json({ error: "Khusus Super Admin." }, { status: 403 });
      }
      const sponsors = await sql`
        SELECT * FROM sponsors
        ORDER BY is_active DESC, sort_order ASC, id DESC
      `;
      return NextResponse.json({ sponsors });
    }

    const sponsors = await sql`
      SELECT id, name, image_url, target_url, placement
      FROM sponsors
      WHERE is_active = TRUE
      ORDER BY sort_order ASC, id DESC
    `;
    return NextResponse.json({ sponsors });
  } catch (err) {
    console.error("Sponsors GET Error:", err);
    return NextResponse.json({ error: "Gagal memuat sponsor." }, { status: 500 });
  }
}

// POST: Tambah sponsor/iklan baru (Khusus SUPER_ADMIN)
export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Hanya Super Admin yang bisa mengatur iklan." }, { status: 403 });
  }

  try {
    const { name, image_url, target_url, placement } = (await req.json()) as {
      name: string;
      image_url: string;
      target_url?: string;
      placement?: "BANNER" | "PARTNER";
    };

    if (!name?.trim() || !image_url?.trim()) {
      return NextResponse.json(
        { error: "Nama sponsor dan gambar iklan wajib diisi." },
        { status: 400 }
      );
    }

    const cleanPlacement = placement === "PARTNER" ? "PARTNER" : "BANNER";

    const inserted = await sql`
      INSERT INTO sponsors (name, image_url, target_url, placement, is_active)
      VALUES (
        ${name.trim()},
        ${image_url.trim()},
        ${(target_url || "").trim()},
        ${cleanPlacement},
        TRUE
      )
      RETURNING *
    `;

    return NextResponse.json({ ok: true, sponsor: inserted[0] }, { status: 201 });
  } catch (err) {
    console.error("Sponsors POST Error:", err);
    return NextResponse.json({ error: "Gagal menyimpan sponsor." }, { status: 500 });
  }
}

// PATCH: Aktifkan / Nonaktifkan iklan (Khusus SUPER_ADMIN)
export async function PATCH(req: Request) {
  const session = await getAdminSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Khusus Super Admin." }, { status: 403 });
  }

  try {
    const { id, is_active } = (await req.json()) as {
      id: number;
      is_active: boolean;
    };

    if (!id) {
      return NextResponse.json({ error: "ID sponsor tidak valid." }, { status: 400 });
    }

    await sql`
      UPDATE sponsors
      SET is_active = ${Boolean(is_active)}
      WHERE id = ${id}
    `;

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Sponsors PATCH Error:", err);
    return NextResponse.json({ error: "Gagal mengubah status sponsor." }, { status: 500 });
  }
}

// DELETE: Hapus sponsor (Khusus SUPER_ADMIN)
export async function DELETE(req: Request) {
  const session = await getAdminSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Khusus Super Admin." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!id) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  await sql`DELETE FROM sponsors WHERE id = ${id}`;
  return NextResponse.json({ ok: true });
}