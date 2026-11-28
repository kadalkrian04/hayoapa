import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "default-secret-change-in-vercel"
);

const COOKIE_NAME = "pbsi_admin_session";
const TWO_HOURS_SEC = 60 * 60 * 2; // 2 jam (7200 detik)

export interface AdminSession {
  id: number;
  username: string;
  role: "SUPER_ADMIN" | "ADMIN";
}

export async function createAdminSession(payload: AdminSession) {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(SECRET);

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: TWO_HOURS_SEC,
    path: "/",
  });
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, SECRET);
    return {
      id: Number(payload.id),
      username: String(payload.username),
      role: payload.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN",
    };
  } catch {
    return null;
  }
}

export async function destroyAdminSession() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}