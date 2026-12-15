import { headers } from "next/headers";
import { FailedTestView } from "@/components/FailedTestView";
import { getLinkBySlug, recordClick } from "@/lib/db";
import {
  extractClientIp,
  normalizeSlug,
  parseUserAgentDetails,
} from "@/lib/utils";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function isPrefetchRequest(reqHeaders: Headers): boolean {
  const purpose = (reqHeaders.get("purpose") ?? "").toLowerCase();
  const secPurpose = (reqHeaders.get("sec-purpose") ?? "").toLowerCase();
  const nextPrefetch = reqHeaders.get("next-router-prefetch");
  return (
    purpose.includes("prefetch") ||
    secPurpose.includes("prefetch") ||
    nextPrefetch === "1"
  );
}

export default async function PersonalizedLinkPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const rawSlug = Array.isArray(slug) ? slug.join("/") : "";
  const normalized = normalizeSlug(rawSlug);

  if (normalized) {
    const reqHeaders = await headers();
    if (!isPrefetchRequest(reqHeaders)) {
      const link = getLinkBySlug(normalized);
      if (link) {
        const userAgent = reqHeaders.get("user-agent") ?? "";
        const referer = reqHeaders.get("referer") ?? "";
        const ipAddress = extractClientIp(reqHeaders);
        const { browser, device } = parseUserAgentDetails(userAgent);
        const deviceSummary = `${browser} · ${device}`;

        recordClick({
          linkId: link.id,
          ipAddress,
          userAgent,
          browser,
          device,
          deviceSummary,
          referer,
        });
      }
    }
  }

  return <FailedTestView />;
}
