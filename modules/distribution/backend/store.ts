import { newShortId } from "@aihot/backend/lib/ids";
import { sql as defaultSql, type Db } from "@aihot/backend/db";
import type {
  DistributionCardSpec,
  DistributionDraftView,
  DistributionFormat,
  DistributionKind,
  DistributionListResponse,
  DistributionPlatform,
  DistributionStatus,
} from "../contracts.ts";
import { renderBodyHtmlFromText } from "./templates.ts";

interface DraftRow {
  id: string;
  platform: DistributionPlatform;
  format: DistributionFormat;
  kind: DistributionKind;
  source_key: string;
  date_bj: string;
  status: DistributionStatus;
  title_candidates: string[];
  selected_title: string;
  body_text: string;
  hook: string | null;
  closing_question: string | null;
  card_payloads: DistributionCardSpec[];
  metadata: Record<string, unknown>;
  model: string | null;
  published_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

function iso(value: Date | string | null): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toDraftView(row: DraftRow): DistributionDraftView {
  return {
    id: row.id,
    platform: row.platform,
    format: row.format,
    kind: row.kind,
    sourceKey: row.source_key,
    dateBj: row.date_bj,
    status: row.status,
    titleCandidates: Array.isArray(row.title_candidates) ? row.title_candidates : [],
    selectedTitle: row.selected_title,
    bodyText: row.body_text,
    bodyHtml: renderBodyHtmlFromText(row.body_text),
    hook: row.hook,
    closingQuestion: row.closing_question,
    cards: Array.isArray(row.card_payloads) ? row.card_payloads : [],
    metadata: row.metadata && typeof row.metadata === "object" ? row.metadata : {},
    model: row.model,
    publishedAt: iso(row.published_at),
    createdAt: iso(row.created_at)!,
    updatedAt: iso(row.updated_at)!,
  };
}

export interface UpsertDraftInput {
  platform: DistributionPlatform;
  format: DistributionFormat;
  kind: DistributionKind;
  sourceKey: string;
  dateBj: string;
  titleCandidates: string[];
  selectedTitle: string;
  bodyText: string;
  hook: string | null;
  closingQuestion: string | null;
  cards: DistributionCardSpec[];
  metadata: Record<string, unknown>;
  model: string | null;
}

export async function upsertDraft(
  input: UpsertDraftInput,
  opts: { force?: boolean; db?: Db } = {},
): Promise<{ draft: DistributionDraftView; created: boolean }> {
  const db = opts.db ?? defaultSql;
  const id = `dist_${newShortId(10)}`;

  if (!opts.force) {
    const inserted = await db<DraftRow[]>`
      INSERT INTO distribution_drafts (
        id, platform, format, kind, source_key, date_bj, status,
        title_candidates, selected_title, body_text,
        hook, closing_question, card_payloads, metadata, model
      )
      VALUES (
        ${id}, ${input.platform}, ${input.format}, ${input.kind}, ${input.sourceKey}, ${input.dateBj}, 'draft',
        ${db.json(input.titleCandidates as never)}, ${input.selectedTitle}, ${input.bodyText},
        ${input.hook}, ${input.closingQuestion}, ${db.json(input.cards as never)}, ${db.json(input.metadata as never)}, ${input.model}
      )
      ON CONFLICT (platform, kind, source_key) DO NOTHING
      RETURNING *
    `;
    if (inserted[0]) {
      return { draft: toDraftView(inserted[0]), created: true };
    }
    const existing = await db<DraftRow[]>`
      SELECT * FROM distribution_drafts
      WHERE platform = ${input.platform} AND kind = ${input.kind} AND source_key = ${input.sourceKey}
    `;
    return { draft: toDraftView(existing[0]!), created: false };
  }

  const rows = await db<DraftRow[]>`
    INSERT INTO distribution_drafts (
      id, platform, format, kind, source_key, date_bj, status,
      title_candidates, selected_title, body_text,
      hook, closing_question, card_payloads, metadata, model
    )
    VALUES (
      ${id}, ${input.platform}, ${input.format}, ${input.kind}, ${input.sourceKey}, ${input.dateBj}, 'draft',
      ${db.json(input.titleCandidates as never)}, ${input.selectedTitle}, ${input.bodyText},
      ${input.hook}, ${input.closingQuestion}, ${db.json(input.cards as never)}, ${db.json(input.metadata as never)}, ${input.model}
    )
    ON CONFLICT (platform, kind, source_key) DO UPDATE SET
      format = EXCLUDED.format,
      date_bj = EXCLUDED.date_bj,
      title_candidates = EXCLUDED.title_candidates,
      selected_title = EXCLUDED.selected_title,
      body_text = EXCLUDED.body_text,
      hook = EXCLUDED.hook,
      closing_question = EXCLUDED.closing_question,
      card_payloads = EXCLUDED.card_payloads,
      metadata = EXCLUDED.metadata,
      model = EXCLUDED.model,
      updated_at = now()
    RETURNING *
  `;
  return { draft: toDraftView(rows[0]!), created: rows[0]!.id === id };
}

export async function listDrafts(
  opts: { status?: DistributionStatus | "all"; kind?: DistributionKind | "all"; limit?: number; db?: Db } = {},
): Promise<DistributionListResponse> {
  const db = opts.db ?? defaultSql;
  const limit = Math.max(1, Math.min(100, opts.limit ?? 50));
  const statusFilter = opts.status && opts.status !== "all" ? opts.status : null;
  const kindFilter = opts.kind && opts.kind !== "all" ? opts.kind : null;

  const [rows, statusCounts, kindCounts] = await Promise.all([
    db<DraftRow[]>`
      SELECT * FROM distribution_drafts
      WHERE (${statusFilter}::text IS NULL OR status = ${statusFilter})
        AND (${kindFilter}::text IS NULL OR kind = ${kindFilter})
      ORDER BY created_at DESC
      LIMIT ${limit}
    `,
    db<Array<{ status: DistributionStatus; count: number }>>`
      SELECT status, count(*)::int AS count FROM distribution_drafts GROUP BY status
    `,
    db<Array<{ kind: DistributionKind; count: number }>>`
      SELECT kind, count(*)::int AS count
      FROM distribution_drafts
      WHERE (${statusFilter}::text IS NULL OR status = ${statusFilter})
      GROUP BY kind
    `,
  ]);

  const byStatus: Record<DistributionStatus, number> = { draft: 0, published: 0, archived: 0 };
  for (const r of statusCounts) byStatus[r.status] = r.count;

  const byKind: Record<DistributionKind, number> = {
    daily_report: 0,
    postgame_redblack: 0,
    breaking_story: 0,
    weekly_power_rankings: 0,
  };
  for (const r of kindCounts) byKind[r.kind] = r.count;

  return {
    drafts: rows.map(toDraftView),
    counts: { byStatus, byKind },
  };
}

export async function getDraftById(id: string, db: Db = defaultSql): Promise<DistributionDraftView | null> {
  const rows = await db<DraftRow[]>`SELECT * FROM distribution_drafts WHERE id = ${id}`;
  return rows[0] ? toDraftView(rows[0]) : null;
}

export interface UpdateDraftPatch {
  selectedTitle?: string;
  bodyText?: string;
  status?: DistributionStatus;
  titleCandidates?: string[];
  hook?: string | null;
  closingQuestion?: string | null;
  cards?: DistributionCardSpec[];
  model?: string | null;
}

export async function updateDraft(
  id: string,
  patch: UpdateDraftPatch,
  db: Db = defaultSql,
): Promise<DistributionDraftView | null> {
  const existing = await getDraftById(id, db);
  if (!existing) return null;

  const nextStatus = patch.status ?? existing.status;
  const publishedAtExpr =
    nextStatus === "published" && !existing.publishedAt
      ? new Date().toISOString()
      : nextStatus !== "published"
        ? null
        : existing.publishedAt;

  const rows = await db<DraftRow[]>`
    UPDATE distribution_drafts
    SET
      selected_title = ${patch.selectedTitle ?? existing.selectedTitle},
      body_text = ${patch.bodyText ?? existing.bodyText},
      status = ${nextStatus},
      title_candidates = ${db.json((patch.titleCandidates ?? existing.titleCandidates) as never)},
      hook = ${patch.hook !== undefined ? patch.hook : existing.hook},
      closing_question = ${patch.closingQuestion !== undefined ? patch.closingQuestion : existing.closingQuestion},
      card_payloads = ${db.json((patch.cards ?? existing.cards) as never)},
      model = ${patch.model !== undefined ? patch.model : existing.model},
      published_at = ${publishedAtExpr}::timestamptz,
      updated_at = now()
    WHERE id = ${id}
    RETURNING *
  `;
  return rows[0] ? toDraftView(rows[0]) : null;
}

export async function countDraftsForDay(
  platform: DistributionPlatform,
  kind: DistributionKind,
  dateBj: string,
  db: Db = defaultSql,
): Promise<number> {
  const [row] = await db<Array<{ count: number }>>`
    SELECT count(*)::int AS count
    FROM distribution_drafts
    WHERE platform = ${platform} AND kind = ${kind} AND date_bj = ${dateBj}
  `;
  return row?.count ?? 0;
}

export async function existingSourceKeys(
  platform: DistributionPlatform,
  kind: DistributionKind,
  keys: readonly string[],
  db: Db = defaultSql,
): Promise<Set<string>> {
  if (!keys.length) return new Set();
  const rows = await db<Array<{ source_key: string }>>`
    SELECT source_key FROM distribution_drafts
    WHERE platform = ${platform} AND kind = ${kind} AND source_key = ANY(${[...keys]}::text[])
  `;
  return new Set(rows.map((r) => r.source_key));
}

/** Retention hook for `distribution_drafts` (90-day rolling window). */
export async function pruneDistributionDrafts(now: Date, db: Db = defaultSql): Promise<Record<string, number>> {
  const cutoff = new Date(now.getTime() - 90 * 86_400_000).toISOString();
  const deleted = await db<Array<{ id: string }>>`
    DELETE FROM distribution_drafts WHERE created_at < ${cutoff}::timestamptz RETURNING id
  `;
  return { distributionDrafts: deleted.length };
}
