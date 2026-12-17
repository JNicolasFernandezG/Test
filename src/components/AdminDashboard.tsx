"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Mail,
  MousePointerClick,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Users,
} from "lucide-react";
import type {
  ClickRecord,
  DashboardStats,
  LinkRecord,
  LinkWithStats,
} from "@/lib/db";

interface AdminDashboardProps {
  initialLinks: LinkWithStats[];
  initialClicks: ClickRecord[];
  initialStats: DashboardStats;
}

function previewNormalizeSlug(raw: string): string {
  return raw
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\\+/g, "/")
    .split("/")
    .map((segment) =>
      segment
        .trim()
        .replace(/[^a-z0-9._-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-+|-+$/g, "")
    )
    .filter(Boolean)
    .join("/");
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("es-AR", {
      dateStyle: "short",
      timeStyle: "medium",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatDateOnly(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatTimeOnly(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("es-AR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AdminDashboard({
  initialLinks,
  initialClicks,
  initialStats,
}: AdminDashboardProps) {
  const [links, setLinks] = useState<LinkWithStats[]>(initialLinks);
  const [clicks, setClicks] = useState<ClickRecord[]>(initialClicks);
  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [origin, setOrigin] = useState("http://localhost:3000");

  // UI state
  const [creatorMode, setCreatorMode] = useState<"single" | "bulk">("single");
  const [activeTab, setActiveTab] = useState<"clicks" | "links">("clicks");
  const [searchQuery, setSearchQuery] = useState("");
  const [sseStatus, setSseStatus] = useState<
    "connecting" | "connected" | "reconnecting"
  >("connecting");
  const [latestLiveClick, setLatestLiveClick] = useState<ClickRecord | null>(
    null
  );
  const [highlightedClickId, setHighlightedClickId] = useState<number | null>(
    null
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Single form state
  const [recipientEmail, setRecipientEmail] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [appendRandomSuffix, setAppendRandomSuffix] = useState(false);
  const [campaign, setCampaign] = useState("");

  // Bulk form state
  const [bulkPrefix, setBulkPrefix] = useState("");
  const [bulkCampaign, setBulkCampaign] = useState("");
  const [bulkText, setBulkText] = useState("");

  // Feedback state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastCreatedLinks, setLastCreatedLinks] = useState<LinkRecord[]>([]);
  const [bulkWarnings, setBulkWarnings] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const refreshData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/links", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setLinks(data.links ?? []);
      setClicks(data.clicks ?? []);
      setStats(
        data.stats ?? {
          totalLinks: 0,
          openedLinks: 0,
          totalClicks: 0,
          uniqueEmailsOpened: 0,
        }
      );
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let highlightTimeout: ReturnType<typeof setTimeout> | undefined;
    const eventSource = new EventSource("/api/events");

    eventSource.onopen = () => {
      setSseStatus("connected");
    };

    eventSource.onerror = () => {
      setSseStatus("reconnecting");
    };

    eventSource.addEventListener("click", (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          click: ClickRecord;
          stats: DashboardStats;
        };
        if (!payload?.click) return;

        setClicks((prev) => {
          if (prev.some((c) => c.id === payload.click.id)) return prev;
          return [payload.click, ...prev].slice(0, 500);
        });

        if (payload.stats) {
          setStats(payload.stats);
        }

        setLinks((prev) =>
          prev.map((link) =>
            link.id === payload.click.link_id
              ? {
                  ...link,
                  click_count: Number(link.click_count) + 1,
                  last_clicked_at: payload.click.clicked_at,
                }
              : link
          )
        );

        setLatestLiveClick(payload.click);
        setHighlightedClickId(payload.click.id);
        if (highlightTimeout) clearTimeout(highlightTimeout);
        highlightTimeout = setTimeout(() => {
          setHighlightedClickId(null);
        }, 6000);
      } catch {
        // Ignore malformed SSE message
      }
    });

    return () => {
      if (highlightTimeout) clearTimeout(highlightTimeout);
      eventSource.close();
    };
  }, []);

  const buildFullUrl = useCallback(
    (slug: string) => `${origin}/${slug}`,
    [origin]
  );

  const copyText = useCallback(async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => {
        setCopiedId((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      // Fallback ignored if clipboard is unavailable
    }
  }, []);

  const previewSlug = useMemo(() => {
    const normalized = previewNormalizeSlug(customSlug);
    if (!normalized) return "abc123";
    return appendRandomSuffix ? `${normalized}-x7k2p9` : normalized;
  }, [customSlug, appendRandomSuffix]);

  async function handleCreateSingle(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setBulkWarnings([]);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientEmail,
          recipientName,
          customSlug,
          appendRandomSuffix,
          campaign,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "No se pudo crear el link.");
        return;
      }

      if (data.link) {
        setLastCreatedLinks([data.link]);
      }
      setRecipientEmail("");
      setRecipientName("");
      setCustomSlug("");
      await refreshData();
    } catch {
      setFormError("Error de red al crear el link.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCreateBulk(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setBulkWarnings([]);
    setIsSubmitting(true);

    try {
      const lines = bulkText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      const entries = lines.map((line) => {
        if (line.includes(",")) {
          const [first, ...rest] = line.split(",");
          const second = rest.join(",").trim();
          if (first.includes("@") && !second.includes("@")) {
            return { recipientEmail: first.trim(), recipientName: second };
          }
          return { recipientName: first.trim(), recipientEmail: second };
        }
        return { recipientName: "", recipientEmail: line };
      });

      const res = await fetch("/api/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "bulk",
          prefix: bulkPrefix,
          campaign: bulkCampaign,
          entries,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "No se pudieron crear los links.");
        return;
      }

      setLastCreatedLinks(data.created ?? []);
      setBulkWarnings(data.warnings ?? []);
      setBulkText("");
      await refreshData();
    } catch {
      setFormError("Error de red al crear los links en lote.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteLink(id: number) {
    try {
      const res = await fetch(`/api/links/${id}`, { method: "DELETE" });
      if (res.ok) {
        setLastCreatedLinks((prev) => prev.filter((item) => item.id !== id));
        await refreshData();
      }
    } catch {
      // Ignore network errors
    }
  }

  function handleExportCsv() {
    const header = [
      "Fecha",
      "Hora",
      "Nombre",
      "Correo",
      "Link",
      "IP",
      "Equipo (Hostname)",
      "ID Perfil",
      "Navegador",
      "Dispositivo",
      "Campaña",
      "Referer",
    ];
    const rows = clicks.map((c) => [
      formatDateOnly(c.clicked_at),
      formatTimeOnly(c.clicked_at),
      c.recipient_name,
      c.recipient_email,
      buildFullUrl(c.slug),
      c.ip_address,
      c.hostname || "",
      c.profile_id || "",
      c.browser || "Desconocido",
      c.device || "Desconocido",
      c.campaign,
      c.referer,
    ]);

    const escapeCell = (val: string) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`;

    const csv = [header, ...rows]
      .map((row) => row.map(escapeCell).join(","))
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reporte-aperturas-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredClicks = useMemo(() => {
    if (!normalizedQuery) return clicks;
    return clicks.filter(
      (c) =>
        c.recipient_email.toLowerCase().includes(normalizedQuery) ||
        c.recipient_name.toLowerCase().includes(normalizedQuery) ||
        c.slug.toLowerCase().includes(normalizedQuery) ||
        c.campaign.toLowerCase().includes(normalizedQuery) ||
        c.ip_address.toLowerCase().includes(normalizedQuery) ||
        c.hostname.toLowerCase().includes(normalizedQuery) ||
        c.profile_id.toLowerCase().includes(normalizedQuery) ||
        c.browser.toLowerCase().includes(normalizedQuery) ||
        c.device.toLowerCase().includes(normalizedQuery)
    );
  }, [clicks, normalizedQuery]);

  const filteredLinks = useMemo(() => {
    if (!normalizedQuery) return links;
    return links.filter(
      (l) =>
        l.recipient_email.toLowerCase().includes(normalizedQuery) ||
        l.recipient_name.toLowerCase().includes(normalizedQuery) ||
        l.slug.toLowerCase().includes(normalizedQuery) ||
        l.campaign.toLowerCase().includes(normalizedQuery)
    );
  }, [links, normalizedQuery]);

  const openRate =
    stats.totalLinks > 0
      ? Math.round((stats.openedLinks / stats.totalLinks) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10 text-red-400">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                Panel de seguimiento · Test de Links
              </h1>
              <p className="text-xs text-zinc-400">
                Creá links personalizados por correo y monitoreá quién cayó en el
                test
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                sseStatus === "connected"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-300"
              }`}
              title="Conexión Server-Sent Events activa para recibir aperturas al instante"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  sseStatus === "connected"
                    ? "animate-pulse bg-emerald-400"
                    : "bg-amber-400"
                }`}
              />
              {sseStatus === "connected"
                ? "En vivo (SSE)"
                : sseStatus === "connecting"
                  ? "Conectando..."
                  : "Reconectando..."}
            </div>

            <button
              type="button"
              onClick={() => void refreshData()}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
              Actualizar
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={clicks.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        {latestLiveClick && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/40 bg-red-950/30 px-4 py-3 text-xs text-red-100">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 animate-ping rounded-full bg-red-400" />
              <span>
                <strong className="font-semibold text-white">
                  ¡Nueva apertura en vivo!
                </strong>{" "}
                {latestLiveClick.recipient_name
                  ? `${latestLiveClick.recipient_name} (${latestLiveClick.recipient_email})`
                  : latestLiveClick.recipient_email}{" "}
                abrió{" "}
                <code className="rounded bg-red-950/80 px-1.5 py-0.5 text-red-200">
                  /{latestLiveClick.slug}
                </code>{" "}
                desde {latestLiveClick.browser} · {latestLiveClick.device}
                {latestLiveClick.hostname
                  ? ` · ${latestLiveClick.hostname}`
                  : ""}
                {latestLiveClick.profile_id
                  ? ` (${latestLiveClick.profile_id})`
                  : ""}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLatestLiveClick(null)}
              className="text-red-300 hover:text-white"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* KPIs */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-5">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium uppercase tracking-wider">
                Links creados
              </span>
              <Link2 className="h-4 w-4 text-zinc-500" />
            </div>
            <p className="mt-3 text-3xl font-bold text-white">
              {stats.totalLinks}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Personalizados y activos
            </p>
          </div>

          <div className="rounded-2xl border border-red-500/20 bg-red-950/15 p-5">
            <div className="flex items-center justify-between text-red-300/80">
              <span className="text-xs font-medium uppercase tracking-wider">
                Correos que abrieron
              </span>
              <Mail className="h-4 w-4 text-red-400" />
            </div>
            <p className="mt-3 text-3xl font-bold text-red-300">
              {stats.uniqueEmailsOpened}
            </p>
            <p className="mt-1 text-xs text-red-300/60">
              Destinatarios únicos que perdieron
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-5">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium uppercase tracking-wider">
                Links abiertos
              </span>
              <Users className="h-4 w-4 text-zinc-500" />
            </div>
            <p className="mt-3 text-3xl font-bold text-white">
              {stats.openedLinks}
              <span className="ml-2 text-sm font-normal text-zinc-400">
                ({openRate}%)
              </span>
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              De {stats.totalLinks} links enviados
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-5">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium uppercase tracking-wider">
                Total de clics
              </span>
              <MousePointerClick className="h-4 w-4 text-zinc-500" />
            </div>
            <p className="mt-3 text-3xl font-bold text-white">
              {stats.totalClicks}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Incluye aperturas repetidas
            </p>
          </div>
        </section>

        {/* Link Customizer */}
        <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Personalizador de links
              </h2>
              <p className="text-xs text-zinc-400">
                Cada link queda vinculado a un correo y muestra un{" "}
                <span className="font-medium text-red-300">
                  mensaje aleatorio de concientización
                </span>
                .
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setCreatorMode("single");
                  setFormError(null);
                }}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  creatorMode === "single"
                    ? "bg-zinc-800 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Link individual
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatorMode("bulk");
                  setFormError(null);
                }}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  creatorMode === "bulk"
                    ? "bg-zinc-800 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Varios correos (lote)
              </button>
            </div>
          </div>

          {creatorMode === "single" ? (
            <form onSubmit={handleCreateSingle} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Correo del destinatario *
                  </label>
                  <input
                    type="email"
                    required
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="ej: juan.perez@empresa.com"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-500/60 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Nombre / Persona (opcional)
                  </label>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="ej: Juan Pérez"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-500/60 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Slug personalizado (opcional)
                  </label>
                  <input
                    type="text"
                    value={customSlug}
                    onChange={(e) => setCustomSlug(e.target.value)}
                    placeholder="ej: recibo-sueldo-juan o rrhh/bono-2026"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-500/60 focus:outline-none"
                  />
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-400">
                    <input
                      type="checkbox"
                      checked={appendRandomSuffix}
                      onChange={(e) => setAppendRandomSuffix(e.target.checked)}
                      className="accent-red-500"
                    />
                    Agregar sufijo aleatorio al final (evita colisiones)
                  </label>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Campaña / Etiqueta (opcional)
                  </label>
                  <input
                    type="text"
                    value={campaign}
                    onChange={(e) => setCampaign(e.target.value)}
                    placeholder="ej: Simulacro Phishing Diciembre"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-500/60 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-4 py-3">
                <div className="min-w-0">
                  <span className="block text-[11px] uppercase tracking-wider text-zinc-500">
                    Vista previa del link
                  </span>
                  <code className="block truncate text-xs text-emerald-400">
                    {origin}/{previewSlug}
                  </code>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-500 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {isSubmitting ? "Creando..." : "Crear link personalizado"}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleCreateBulk} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Prefijo del link (opcional)
                  </label>
                  <input
                    type="text"
                    value={bulkPrefix}
                    onChange={(e) => setBulkPrefix(e.target.value)}
                    placeholder="ej: actualizacion-clave"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-500/60 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Campaña / Etiqueta (opcional)
                  </label>
                  <input
                    type="text"
                    value={bulkCampaign}
                    onChange={(e) => setBulkCampaign(e.target.value)}
                    placeholder="ej: Simulacro Equipo Ventas"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-500/60 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Destinatarios (uno por línea:{" "}
                  <code className="text-zinc-400">correo@dominio.com</code> o{" "}
                  <code className="text-zinc-400">
                    Nombre, correo@dominio.com
                  </code>
                  )
                </label>
                <textarea
                  rows={4}
                  required
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={`Juan Pérez, juan@empresa.com\nMaría Gómez, maria@empresa.com\nadmin@empresa.com`}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-red-500/60 focus:outline-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-500 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {isSubmitting
                    ? "Generando..."
                    : "Generar links personalizados"}
                </button>
              </div>
            </form>
          )}

          {formError && (
            <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
              {formError}
            </div>
          )}

          {bulkWarnings.length > 0 && (
            <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              {bulkWarnings.map((w, idx) => (
                <p key={idx}>{w}</p>
              ))}
            </div>
          )}

          {lastCreatedLinks.length > 0 && (
            <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-emerald-300">
                  {lastCreatedLinks.length === 1
                    ? "Link creado y listo para compartir:"
                    : `${lastCreatedLinks.length} links generados:`}
                </p>

                {lastCreatedLinks.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        lastCreatedLinks
                          .map(
                            (l) =>
                              `${l.recipient_email} -> ${buildFullUrl(l.slug)}`
                          )
                          .join("\n"),
                        "copy-all-created"
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20"
                  >
                    {copiedId === "copy-all-created" ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedId === "copy-all-created"
                      ? "Copiados"
                      : "Copiar todos"}
                  </button>
                )}
              </div>

              <div className="mt-3 space-y-2">
                {lastCreatedLinks.map((item) => {
                  const fullUrl = buildFullUrl(item.slug);
                  const copyKey = `created-${item.id}`;
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/90 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-zinc-200">
                          {item.recipient_name
                            ? `${item.recipient_name} · `
                            : ""}
                          {item.recipient_email}
                        </span>
                        <code className="mt-0.5 block truncate text-emerald-400">
                          {fullUrl}
                        </code>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void copyText(fullUrl, copyKey)}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-zinc-200 hover:bg-zinc-800"
                        >
                          {copiedId === copyKey ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          {copiedId === copyKey ? "Copiado" : "Copiar"}
                        </button>
                        <a
                          href={`/${item.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-zinc-200 hover:bg-zinc-800"
                          title="Probar link en nueva pestaña"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Probar
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Tabs + Search + Tables */}
        <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
            <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab("clicks")}
                className={`rounded-lg px-3.5 py-2 font-medium transition ${
                  activeTab === "clicks"
                    ? "bg-red-600 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Quién abrió el link ({clicks.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("links")}
                className={`rounded-lg px-3.5 py-2 font-medium transition ${
                  activeTab === "links"
                    ? "bg-zinc-800 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Links creados ({links.length})
              </button>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por correo, nombre o link..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2 pl-9 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none"
              />
            </div>
          </div>

          {activeTab === "clicks" ? (
            <div className="mt-4 overflow-x-auto">
              {filteredClicks.length === 0 ? (
                <div className="py-12 text-center text-sm text-zinc-500">
                  {clicks.length === 0
                    ? "Todavía nadie abrió ninguno de tus links personalizados."
                    : "No hay aperturas que coincidan con tu búsqueda."}
                </div>
              ) : (
                <table className="w-full min-w-[920px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                      <th className="py-3 pr-4">Fecha</th>
                      <th className="py-3 pr-4">Hora</th>
                      <th className="py-3 pr-4">Nombre y correo</th>
                      <th className="py-3 pr-4">Link abierto</th>
                      <th className="py-3 pr-4">IP / Equipo</th>
                      <th className="py-3 pr-4">Perfil</th>
                      <th className="py-3 pr-4">Navegador</th>
                      <th className="py-3">Dispositivo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {filteredClicks.map((click) => (
                      <tr
                        key={click.id}
                        className={`transition-colors hover:bg-zinc-800/30 ${
                          highlightedClickId === click.id
                            ? "bg-red-500/15"
                            : ""
                        }`}
                      >
                        <td
                          suppressHydrationWarning
                          className="py-3.5 pr-4 whitespace-nowrap font-mono text-zinc-300"
                        >
                          {formatDateOnly(click.clicked_at)}
                        </td>
                        <td
                          suppressHydrationWarning
                          className="py-3.5 pr-4 whitespace-nowrap font-mono text-zinc-300"
                        >
                          {formatTimeOnly(click.clicked_at)}
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="font-medium text-white">
                            {click.recipient_name || "Sin nombre"}
                          </div>
                          <div className="text-red-300">
                            {click.recipient_email}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4">
                          <code className="rounded bg-zinc-950 px-2 py-1 text-zinc-300">
                            /{click.slug}
                          </code>
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="font-mono text-zinc-300">
                            {click.ip_address}
                          </div>
                          {click.hostname && (
                            <div className="text-[11px] text-emerald-400">
                              {click.hostname}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 pr-4">
                          {click.profile_id ? (
                            <code className="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-[11px] text-amber-300">
                              {click.profile_id}
                            </code>
                          ) : (
                            <span className="text-zinc-500">—</span>
                          )}
                        </td>
                        <td
                          className="py-3.5 pr-4 text-zinc-200"
                          title={click.user_agent}
                        >
                          {click.browser || "Desconocido"}
                        </td>
                        <td
                          className="py-3.5 text-zinc-300"
                          title={click.user_agent}
                        >
                          {click.device || "Desconocido"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              {filteredLinks.length === 0 ? (
                <div className="py-12 text-center text-sm text-zinc-500">
                  {links.length === 0
                    ? "Creá tu primer link personalizado arriba para comenzar."
                    : "No hay links que coincidan con tu búsqueda."}
                </div>
              ) : (
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                      <th className="py-3 pr-4">Destinatario / Correo</th>
                      <th className="py-3 pr-4">Link personalizado</th>
                      <th className="py-3 pr-4">Estado</th>
                      <th className="py-3 pr-4">Campaña</th>
                      <th className="py-3 pr-4">Última apertura</th>
                      <th className="py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {filteredLinks.map((link) => {
                      const fullUrl = buildFullUrl(link.slug);
                      const copyKey = `row-${link.id}`;
                      const opened = Number(link.click_count) > 0;
                      return (
                        <tr key={link.id} className="hover:bg-zinc-800/30">
                          <td className="py-3.5 pr-4">
                            <div className="font-medium text-white">
                              {link.recipient_name || "Sin nombre"}
                            </div>
                            <div className="text-zinc-400">
                              {link.recipient_email}
                            </div>
                          </td>
                          <td className="py-3.5 pr-4">
                            <code className="rounded bg-zinc-950 px-2 py-1 text-emerald-400">
                              /{link.slug}
                            </code>
                          </td>
                          <td className="py-3.5 pr-4">
                            {opened ? (
                              <span className="inline-flex items-center rounded-full border border-red-500/30 bg-red-500/15 px-2.5 py-0.5 text-[11px] font-medium text-red-300">
                                Abierto ({link.click_count})
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full border border-zinc-700 bg-zinc-800/70 px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
                                Sin abrir
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 pr-4 text-zinc-400">
                            {link.campaign || "—"}
                          </td>
                          <td
                            suppressHydrationWarning
                            className="py-3.5 pr-4 whitespace-nowrap text-zinc-400"
                          >
                            {formatDateTime(link.last_clicked_at)}
                          </td>
                          <td className="py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void copyText(fullUrl, copyKey)}
                                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-zinc-300 hover:border-zinc-700 hover:text-white"
                                title="Copiar link completo"
                              >
                                {copiedId === copyKey ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                {copiedId === copyKey ? "Copiado" : "Copiar"}
                              </button>
                              <a
                                href={`/${link.slug}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-300 hover:border-zinc-700 hover:text-white"
                                title="Abrir link en nueva pestaña"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                              <button
                                type="button"
                                onClick={() => void handleDeleteLink(link.id)}
                                className="inline-flex items-center rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-400 hover:border-red-500/40 hover:text-red-400"
                                title="Eliminar link y sus clics"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
