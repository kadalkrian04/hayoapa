import { NextResponse, connection } from "next/server";
import bcrypt from "bcryptjs";
import { sql } from "@/lib/db";
import { getAdminSession } from "@/lib/admin-auth";

export async function GET() {
  await connection();
  const session = await getAdminSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Khusus Super Admin." }, { status: 403 });
  }

  const users = await sql`
    SELECT id, username, role, created_at
    FROM admin_users
    ORDER BY id DESC
  `;
  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Khusus Super Admin." }, { status: 403 });
  }

  try {
    const { username, password, role } = (await req.json()) as {
      username: string;
      password: string;
      role?: string;
    };

    if (!username?.trim() || !password || password.length < 6) {
      return NextResponse.json(
        { error: "Username wajib diisi dan password minimal 6 karakter." },
        { status: 400 }
      );
    }

    const cleanUser = username.trim().toLowerCase();
    const hash = await bcrypt.hash(password, 10);
    const assignedRole = role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN";

    await sql`
      INSERT INTO admin_users (username, password_hash, role)
      VALUES (${cleanUser}, ${hash}, ${assignedRole})
    `;

    return NextResponse.json({ ok: true, message: "Akun admin berhasil dibuat." }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error && err.message.includes("unique")
      ? "Username sudah digunakan."
      : "Gagal menambah admin.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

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

  await sql`DELETE FROM admin_users WHERE id = ${id}`;
  return NextResponse.json({ ok: true });
}