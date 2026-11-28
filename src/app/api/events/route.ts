import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";
import { getAdminSession } from "@/lib/admin-auth";

export async function GET() {
  await connection();
  try {
    const events = await sql`
      SELECT id, code, name, category_type, price
      FROM events
      ORDER BY id ASC
    `;
    return NextResponse.json({ events });
  } catch (err) {
    console.error("Events GET Error:", err);
    return NextResponse.json(
      { error: "Gagal memuat daftar golongan." },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi login habis. Silakan login ulang." },
      { status: 401 }
    );
  }

  try {
    const { id, price, sync_unpaid } = (await req.json()) as {
      id: number;
      price: number;
      sync_unpaid?: boolean;
    };

    const cleanPrice = Math.max(0, Math.round(Number(price)));
    if (!id || Number.isNaN(cleanPrice)) {
      return NextResponse.json(
        { error: "ID golongan dan nominal harga wajib valid." },
        { status: 400 }
      );
    }

    await sql`
      UPDATE events
      SET price = ${cleanPrice}
      WHERE id = ${id}
    `;

    // Jika dicentang, peserta yang BELUM BAYAR pada golongan ini otomatis ikut harga baru
    if (sync_unpaid) {
      await sql`
        UPDATE participants
        SET amount = ${cleanPrice}
        WHERE event_id = ${id} AND payment_status = 'UNPAID'
      `;
    }

    return NextResponse.json({
      ok: true,
      message: "Harga pendaftaran berhasil diperbarui.",
    });
  } catch (err) {
    console.error("Events PUT Error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui harga." },
      { status: 500 }
    );
  }
}