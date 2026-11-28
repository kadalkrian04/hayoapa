import { NextResponse, connection } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";

export async function GET() {
  await connection();
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ user: session });
}