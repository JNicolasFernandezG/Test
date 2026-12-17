import { headers } from "next/headers";
import { FailedTestView } from "@/components/FailedTestView";
import { getDashboardStats, getLinkBySlug, recordClick } from "@/lib/db";
import { emitClickEvent } from "@/lib/events";
import {
  extractClientIp,
  normalizeSlug,
  parseUserAgentDetails,
  resolveHostname,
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
        const profileId = reqHeaders.get("x-profile-id") ?? "";
        const hostname = await resolveHostname(ipAddress);
        const { browser, device } = parseUserAgentDetails(userAgent);
        const deviceSummary = `${browser} · ${device}`;

        const inserted = recordClick({
          linkId: link.id,
          ipAddress,
          hostname,
          profileId,
          userAgent,
          browser,
          device,
          deviceSummary,
          referer,
        });

        emitClickEvent({
          click: {
            id: inserted.id,
            link_id: link.id,
            slug: link.slug,
            recipient_name: link.recipient_name,
            recipient_email: link.recipient_email,
            campaign: link.campaign,
            clicked_at: inserted.clicked_at,
            ip_address: ipAddress,
            hostname,
            profile_id: profileId,
            user_agent: userAgent,
            browser,
            device,
            device_summary: deviceSummary,
            referer,
          },
          stats: getDashboardStats(),
        });
      }
    }
  }

  return <FailedTestView />;
}
