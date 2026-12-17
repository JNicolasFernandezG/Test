import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export interface LinkRecord {
  id: number;
  slug: string;
  recipient_name: string;
  recipient_email: string;
  campaign: string;
  created_at: string;
}

export interface LinkWithStats extends LinkRecord {
  click_count: number;
  last_clicked_at: string | null;
}

export interface ClickRecord {
  id: number;
  link_id: number;
  slug: string;
  recipient_name: string;
  recipient_email: string;
  campaign: string;
  clicked_at: string;
  ip_address: string;
  hostname: string;
  profile_id: string;
  user_agent: string;
  browser: string;
  device: string;
  device_summary: string;
  referer: string;
}

export interface DashboardStats {
  totalLinks: number;
  openedLinks: number;
  totalClicks: number;
  uniqueEmailsOpened: number;
}

declare global {
  var __trackerDb: DatabaseSync | undefined;
}

function initDatabase(): DatabaseSync {
  const dataDir = path.join(process.cwd(), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, "tracker.db");

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA cache_size = -4000;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      recipient_name TEXT NOT NULL DEFAULT '',
      recipient_email TEXT NOT NULL,
      campaign TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clicks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      link_id INTEGER NOT NULL,
      clicked_at TEXT NOT NULL,
      ip_address TEXT NOT NULL DEFAULT 'Desconocida',
      hostname TEXT NOT NULL DEFAULT '',
      profile_id TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      browser TEXT NOT NULL DEFAULT '',
      device TEXT NOT NULL DEFAULT '',
      device_summary TEXT NOT NULL DEFAULT '',
      referer TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (link_id) REFERENCES links(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_links_slug ON links(slug);
    CREATE INDEX IF NOT EXISTS idx_clicks_link_id ON clicks(link_id);
    CREATE INDEX IF NOT EXISTS idx_clicks_clicked_at ON clicks(clicked_at DESC);
  `);

  const existingCols = new Set(
    (
      db.prepare(`PRAGMA table_info(clicks)`).all() as Array<
        Record<string, unknown>
      >
    ).map((c) => String(c.name))
  );
  if (!existingCols.has("browser")) {
    db.exec(`ALTER TABLE clicks ADD COLUMN browser TEXT NOT NULL DEFAULT ''`);
  }
  if (!existingCols.has("device")) {
    db.exec(`ALTER TABLE clicks ADD COLUMN device TEXT NOT NULL DEFAULT ''`);
  }
  if (!existingCols.has("hostname")) {
    db.exec(`ALTER TABLE clicks ADD COLUMN hostname TEXT NOT NULL DEFAULT ''`);
  }
  if (!existingCols.has("profile_id")) {
    db.exec(`ALTER TABLE clicks ADD COLUMN profile_id TEXT NOT NULL DEFAULT ''`);
  }

  return db;
}

export function getDb(): DatabaseSync {
  if (!globalThis.__trackerDb) {
    globalThis.__trackerDb = initDatabase();
  }
  return globalThis.__trackerDb;
}

export function createLink(input: {
  slug: string;
  recipientName: string;
  recipientEmail: string;
  campaign: string;
}): LinkRecord {
  const db = getDb();
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO links (slug, recipient_name, recipient_email, campaign, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  const result = stmt.run(
    input.slug,
    input.recipientName.trim(),
    input.recipientEmail.trim().toLowerCase(),
    input.campaign.trim(),
    now
  );

  return {
    id: Number(result.lastInsertRowid),
    slug: input.slug,
    recipient_name: input.recipientName.trim(),
    recipient_email: input.recipientEmail.trim().toLowerCase(),
    campaign: input.campaign.trim(),
    created_at: now,
  };
}

export function getLinkBySlug(slug: string): LinkRecord | null {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT id, slug, recipient_name, recipient_email, campaign, created_at
    FROM links
    WHERE slug = ?
    LIMIT 1
  `);
  const row = stmt.get(slug) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    slug: String(row.slug),
    recipient_name: String(row.recipient_name ?? ""),
    recipient_email: String(row.recipient_email),
    campaign: String(row.campaign ?? ""),
    created_at: String(row.created_at),
  };
}

export function listLinksWithStats(): LinkWithStats[] {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT
      l.id,
      l.slug,
      l.recipient_name,
      l.recipient_email,
      l.campaign,
      l.created_at,
      COUNT(c.id) AS click_count,
      MAX(c.clicked_at) AS last_clicked_at
    FROM links l
    LEFT JOIN clicks c ON c.link_id = l.id
    GROUP BY l.id
    ORDER BY l.id DESC
  `);
  const rows = stmt.all() as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: Number(row.id),
    slug: String(row.slug),
    recipient_name: String(row.recipient_name ?? ""),
    recipient_email: String(row.recipient_email),
    campaign: String(row.campaign ?? ""),
    created_at: String(row.created_at),
    click_count: Number(row.click_count ?? 0),
    last_clicked_at:
      row.last_clicked_at != null ? String(row.last_clicked_at) : null,
  }));
}

export function deleteLink(id: number): boolean {
  const db = getDb();
  const stmt = db.prepare(`DELETE FROM links WHERE id = ?`);
  const result = stmt.run(id);
  return Number(result.changes) > 0;
}

export function recordClickOnce(input: {
  linkId: number;
  ipAddress: string;
  hostname: string;
  profileId: string;
  userAgent: string;
  browser: string;
  device: string;
  deviceSummary: string;
  referer: string;
}): { inserted: boolean; id: number; clicked_at: string } {
  const db = getDb();
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO clicks (link_id, clicked_at, ip_address, hostname, profile_id, user_agent, browser, device, device_summary, referer)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM clicks WHERE link_id = ?)
  `);
  const result = stmt.run(
    input.linkId,
    now,
    input.ipAddress,
    input.hostname,
    input.profileId,
    input.userAgent,
    input.browser,
    input.device,
    input.deviceSummary,
    input.referer,
    input.linkId
  );
  return {
    inserted: Number(result.changes) > 0,
    id: Number(result.lastInsertRowid),
    clicked_at: now,
  };
}

export function listClicks(limit = 500): ClickRecord[] {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT
      c.id,
      c.link_id,
      l.slug,
      l.recipient_name,
      l.recipient_email,
      l.campaign,
      c.clicked_at,
      c.ip_address,
      c.hostname,
      c.profile_id,
      c.user_agent,
      c.browser,
      c.device,
      c.device_summary,
      c.referer
    FROM clicks c
    INNER JOIN links l ON l.id = c.link_id
    ORDER BY c.id DESC
    LIMIT ?
  `);
  const rows = stmt.all(limit) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: Number(row.id),
    link_id: Number(row.link_id),
    slug: String(row.slug),
    recipient_name: String(row.recipient_name ?? ""),
    recipient_email: String(row.recipient_email),
    campaign: String(row.campaign ?? ""),
    clicked_at: String(row.clicked_at),
    ip_address: String(row.ip_address ?? ""),
    hostname: String(row.hostname ?? ""),
    profile_id: String(row.profile_id ?? ""),
    user_agent: String(row.user_agent ?? ""),
    browser: String(row.browser ?? ""),
    device: String(row.device ?? ""),
    device_summary: String(row.device_summary ?? ""),
    referer: String(row.referer ?? ""),
  }));
}

export function getDashboardStats(): DashboardStats {
  const db = getDb();
  const row = db
    .prepare(
      `
      SELECT
        (SELECT COUNT(*) FROM links) AS totalLinks,
        (SELECT COUNT(DISTINCT link_id) FROM clicks) AS openedLinks,
        (SELECT COUNT(*) FROM clicks) AS totalClicks,
        (
          SELECT COUNT(DISTINCT l.recipient_email)
          FROM clicks c
          INNER JOIN links l ON l.id = c.link_id
        ) AS uniqueEmailsOpened
    `
    )
    .get() as unknown as DashboardStats;

  return {
    totalLinks: Number(row?.totalLinks ?? 0),
    openedLinks: Number(row?.openedLinks ?? 0),
    totalClicks: Number(row?.totalClicks ?? 0),
    uniqueEmailsOpened: Number(row?.uniqueEmailsOpened ?? 0),
  };
}
