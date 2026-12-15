import { NextResponse } from "next/server";
import { getDashboardStats, listClicks } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const clicks = listClicks(500);
    const stats = getDashboardStats();
    return NextResponse.json({ clicks, stats });
  } catch (error) {
    console.error("Error listing clicks:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los registros de apertura." },
      { status: 500 }
    );
  }
}
