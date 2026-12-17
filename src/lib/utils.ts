import crypto from "node:crypto";
import dns from "node:dns/promises";
import net from "node:net";

const RESERVED_SEGMENTS = new Set([
  "admin",
  "api",
  "_next",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
]);

const TOKEN_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function generateRandomToken(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += TOKEN_ALPHABET[bytes[i] % TOKEN_ALPHABET.length];
  }
  return out;
}

export function normalizeSlug(raw: string): string {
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

export function validateSlug(slug: string): { valid: boolean; reason?: string } {
  if (!slug) {
    return { valid: false, reason: "El slug no puede estar vacío." };
  }
  if (slug.length > 120) {
    return { valid: false, reason: "El slug no puede superar los 120 caracteres." };
  }
  if (slug.includes("..")) {
    return { valid: false, reason: "El slug no puede contener '..'." };
  }
  const firstSegment = slug.split("/")[0];
  if (RESERVED_SEGMENTS.has(firstSegment)) {
    return {
      valid: false,
      reason: `La ruta "${firstSegment}" está reservada por el sistema.`,
    };
  }
  return { valid: true };
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function parseUserAgentDetails(ua: string): {
  browser: string;
  device: string;
} {
  if (!ua) {
    return { browser: "Desconocido", device: "Desconocido" };
  }

  let browser = "Otro navegador";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";
  else if (/curl\//i.test(ua)) browser = "cURL";
  else if (/PowerShell/i.test(ua)) browser = "PowerShell";

  let device = "Desconocido";
  if (/iPad/i.test(ua)) device = "Tablet (iPadOS)";
  else if (/iPhone|iPod/i.test(ua)) device = "Móvil (iOS)";
  else if (/Android/i.test(ua)) {
    device = /Mobile/i.test(ua) ? "Móvil (Android)" : "Tablet (Android)";
  } else if (/Windows NT/i.test(ua)) device = "Escritorio (Windows)";
  else if (/Mac OS X/i.test(ua)) device = "Escritorio (macOS)";
  else if (/Linux/i.test(ua)) device = "Escritorio (Linux)";

  return { browser, device };
}

export function parseUserAgent(ua: string): string {
  const { browser, device } = parseUserAgentDetails(ua);
  return `${browser} · ${device}`;
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1 (local)";
}

export async function resolveHostname(
  rawIp: string,
  timeoutMs = 400
): Promise<string> {
  const ip = rawIp.replace(/^::ffff:/i, "").trim();
  if (!ip || !net.isIP(ip) || ip === "127.0.0.1" || ip === "::1") {
    return "";
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const hostnames = await Promise.race<string[]>([
      dns.reverse(ip),
      new Promise<string[]>((resolve) => {
        timer = setTimeout(() => resolve([]), timeoutMs);
      }),
    ]);
    return hostnames[0] ?? "";
  } catch {
    return "";
  } finally {
    if (timer) clearTimeout(timer);
  }
}
