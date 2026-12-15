import { NextRequest, NextResponse } from "next/server";
import {
  createLink,
  getDashboardStats,
  getLinkBySlug,
  listClicks,
  listLinksWithStats,
  type LinkRecord,
} from "@/lib/db";
import {
  generateRandomToken,
  isValidEmail,
  normalizeSlug,
  validateSlug,
} from "@/lib/utils";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function generateUniqueSlug(basePrefix?: string): string {
  const cleanPrefix = basePrefix ? normalizeSlug(basePrefix) : "";
  for (let attempt = 0; attempt < 10; attempt++) {
    const token = generateRandomToken(6);
    const candidate = cleanPrefix ? `${cleanPrefix}-${token}` : token;
    const validation = validateSlug(candidate);
    if (validation.valid && !getLinkBySlug(candidate)) {
      return candidate;
    }
  }
  return `link-${generateRandomToken(10)}`;
}

export async function GET() {
  try {
    const links = listLinksWithStats();
    const clicks = listClicks(500);
    const stats = getDashboardStats();
    return NextResponse.json({ links, clicks, stats });
  } catch (error) {
    console.error("Error fetching dashboard data:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los datos de seguimiento." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (body?.mode === "bulk") {
      const entries = Array.isArray(body.entries) ? body.entries : [];
      const prefix = typeof body.prefix === "string" ? body.prefix : "";
      const campaign = typeof body.campaign === "string" ? body.campaign : "";

      if (entries.length === 0) {
        return NextResponse.json(
          { error: "Ingresá al menos un correo para generar los links." },
          { status: 400 }
        );
      }

      if (prefix.trim()) {
        const normalizedPrefix = normalizeSlug(prefix);
        const check = validateSlug(normalizedPrefix);
        if (!check.valid) {
          return NextResponse.json(
            { error: check.reason ?? "Prefijo inválido." },
            { status: 400 }
          );
        }
      }

      const created: LinkRecord[] = [];
      const errors: string[] = [];

      for (const item of entries) {
        const email =
          typeof item?.recipientEmail === "string" ? item.recipientEmail.trim() : "";
        const name =
          typeof item?.recipientName === "string" ? item.recipientName.trim() : "";

        if (!isValidEmail(email)) {
          errors.push(`Correo inválido omitido: "${email || "(vacío)"}"`);
          continue;
        }

        const slug = generateUniqueSlug(prefix);
        const link = createLink({
          slug,
          recipientName: name,
          recipientEmail: email,
          campaign,
        });
        created.push(link);
      }

      if (created.length === 0) {
        return NextResponse.json(
          {
            error: "No se pudo crear ningún link. Revisá el formato de los correos.",
            details: errors,
          },
          { status: 400 }
        );
      }

      return NextResponse.json(
        { created, warnings: errors },
        { status: 201 }
      );
    }

    const recipientEmail =
      typeof body?.recipientEmail === "string" ? body.recipientEmail.trim() : "";
    const recipientName =
      typeof body?.recipientName === "string" ? body.recipientName.trim() : "";
    const campaign =
      typeof body?.campaign === "string" ? body.campaign.trim() : "";
    const rawSlug =
      typeof body?.customSlug === "string" ? body.customSlug.trim() : "";
    const appendRandomSuffix = Boolean(body?.appendRandomSuffix);

    if (!isValidEmail(recipientEmail)) {
      return NextResponse.json(
        { error: "Ingresá un correo electrónico válido." },
        { status: 400 }
      );
    }

    let slug: string;
    if (!rawSlug) {
      slug = generateUniqueSlug();
    } else if (appendRandomSuffix) {
      const base = normalizeSlug(rawSlug);
      const check = validateSlug(base);
      if (!check.valid) {
        return NextResponse.json(
          { error: check.reason ?? "Slug inválido." },
          { status: 400 }
        );
      }
      slug = generateUniqueSlug(base);
    } else {
      slug = normalizeSlug(rawSlug);
      const check = validateSlug(slug);
      if (!check.valid) {
        return NextResponse.json(
          { error: check.reason ?? "Slug inválido." },
          { status: 400 }
        );
      }
      if (getLinkBySlug(slug)) {
        return NextResponse.json(
          {
            error: `El link "/${slug}" ya existe. Elegí otro slug o activá el sufijo aleatorio.`,
          },
          { status: 409 }
        );
      }
    }

    const link = createLink({
      slug,
      recipientName,
      recipientEmail,
      campaign,
    });

    return NextResponse.json({ link }, { status: 201 });
  } catch (error) {
    console.error("Error creating link:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al crear el link personalizado." },
      { status: 500 }
    );
  }
}
