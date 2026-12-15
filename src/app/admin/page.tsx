import type { Metadata } from "next";
import { AdminDashboard } from "@/components/AdminDashboard";
import { getDashboardStats, listClicks, listLinksWithStats } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "Panel de Seguimiento · Personalizador de Links",
};

export default function AdminPage() {
  const initialLinks = listLinksWithStats();
  const initialClicks = listClicks(500);
  const initialStats = getDashboardStats();

  return (
    <AdminDashboard
      initialLinks={initialLinks}
      initialClicks={initialClicks}
      initialStats={initialStats}
    />
  );
}
