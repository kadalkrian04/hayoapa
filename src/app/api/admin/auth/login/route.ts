import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { sql } from "@/lib/db";
import { createAdminSession } from "@/lib/admin-auth";

export async function POST(req: Request) {
  try {
    const { username, password } = (await req.json()) as {
      username: string;
      password: string;
    };

    if (!username?.trim() || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const cleanUser = username.trim().toLowerCase();

    // 1. Cek Super Admin dari Vercel Environment Variables
    const superUser = (process.env.SUPER_ADMIN_USERNAME || "superadmin").toLowerCase();
    const superPass = process.env.SUPER_ADMIN_PASSWORD || "superadmin2026";

    if (cleanUser === superUser && password === superPass) {
      await createAdminSession({
        id: 0,
        username: superUser,
        role: "SUPER_ADMIN",
      });
      return NextResponse.json({
        ok: true,
        user: { username: superUser, role: "SUPER_ADMIN" },
      });
    }

    // 2. Cek Admin biasa dari tabel admin_users di NeonDB
    const admins = await sql`
      SELECT id, username, password_hash, role
      FROM admin_users
      WHERE LOWER(username) = ${cleanUser}
      LIMIT 1
    `;

    if (admins.length === 0) {
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    const admin = admins[0];
    const isValid = await bcrypt.compare(password, admin.password_hash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    const role = admin.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN";
    await createAdminSession({
      id: admin.id,
      username: admin.username,
      role,
    });

    return NextResponse.json({
      ok: true,
      user: { username: admin.username, role },
    });
  } catch (err) {
    console.error("Admin Login Error:", err);
    return NextResponse.json({ error: "Terjadi kesalahan server." }, { status: 500 });
  }
}