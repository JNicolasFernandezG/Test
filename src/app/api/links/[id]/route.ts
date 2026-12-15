import { NextRequest, NextResponse } from "next/server";
import { deleteLink } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return NextResponse.json({ error: "ID de link inválido." }, { status: 400 });
    }

    const deleted = deleteLink(numericId);
    if (!deleted) {
      return NextResponse.json({ error: "Link no encontrado." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error deleting link:", error);
    return NextResponse.json(
      { error: "No se pudo eliminar el link." },
      { status: 500 }
    );
  }
}
