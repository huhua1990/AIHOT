import { createHash } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { sql, type Db } from "@aihot/backend/db";
import { siteUrl } from "@aihot/backend/publication/links";
import { etagMatches, NO_STORE, PUBLIC_API_CORS } from "@aihot/contracts/http-policy";
import { POLICY } from "@aihot/site";
import { RESET_PRODUCTS, type ResetProductMeta } from "../contracts.ts";
import { loadResetDay, loadResetMarkdown, loadResetPage, loadResetV1 } from "./queries.ts";
import { isValidCalendarDate } from "./view-model.ts";

const CACHE_60 = "public, max-age=60, s-maxage=60, must-revalidate";

function weakEtag(prefix: string, content: string): string {
  return `W/"${prefix}-${createHash("sha256").update(content).digest("hex").slice(0, 16)}"`;
}

function sendJsonCached(
  req: FastifyRequest,
  reply: FastifyReply,
  body: unknown,
  prefix: string,
  cacheControl = CACHE_60,
) {
  const json = JSON.stringify(body);
  const etag = weakEtag(prefix, json);
  reply.header("ETag", etag).header("Cache-Control", cacheControl).header("Vary", "Accept-Encoding");
  if (etagMatches(req.headers["if-none-match"], etag)) return reply.code(304).send();
  return reply.header("Content-Type", "application/json; charset=utf-8").send(json);
}

function applyPolicyHeaders(reply: FastifyReply) {
  for (const [k, v] of Object.entries(PUBLIC_API_CORS)) reply.header(k, v);
  if (POLICY.terms.headers) {
    for (const [k, v] of Object.entries(POLICY.terms.headers)) reply.header(k, v);
    reply.header("Link", `<${siteUrl("/terms")}>; rel="terms-of-service"`);
  }
}

function sendProblemJson(
  req: FastifyRequest,
  reply: FastifyReply,
  status: number,
  code: string,
  detail: string,
) {
  return reply
    .code(status)
    .header("Content-Type", "application/problem+json")
    .header("Cache-Control", NO_STORE)
    .send(JSON.stringify({
      type: `/problems/${code.replace(/_/g, "-")}`,
      title: status === 400 ? "Bad request" : status === 404 ? "Not found" : "Temporarily unavailable",
      status,
      detail,
      code,
      requestId: req.id,
    }));
}

function registerProductRoutes(app: FastifyInstance, product: ResetProductMeta, db: Db) {
  const sendPage = async (req: FastifyRequest, reply: FastifyReply) => {
    const page = await loadResetPage(product.key, db);
    return sendJsonCached(req, reply, page, `reset-site-${product.key}`);
  };

  const sendDay = async (req: FastifyRequest, reply: FastifyReply) => {
    const date = (req.params as { date: string }).date;
    if (!isValidCalendarDate(date)) {
      return sendProblemJson(req, reply, 400, "invalid_request", "date must be YYYY-MM-DD");
    }
    const day = await loadResetDay(product.key, date, db);
    return sendJsonCached(req, reply, day, `reset-day-${product.key}-${date}`);
  };

  app.get(`/api/site/${product.pagePath}`, sendPage);
  app.get(`/api/site/en/${product.pagePath}`, sendPage);
  app.get(`/api/site/${product.pagePath}/days/:date`, sendDay);
  app.get(`/api/site/en/${product.pagePath}/days/:date`, sendDay);

  app.get(`/api/v1/${product.apiSlug}`, async (req, reply) => {
    applyPolicyHeaders(reply);
    const payload = await loadResetV1(product.key, false, db);
    if (!payload) {
      return sendProblemJson(req, reply, 503, "temporarily_unavailable", "Reset monitor snapshot is not synced yet.");
    }
    return sendJsonCached(req, reply, payload, `reset-v1-${product.key}`);
  });

  app.get(`/api/v1/${product.apiSlug}/recent`, async (req, reply) => {
    applyPolicyHeaders(reply);
    const payload = await loadResetV1(product.key, true, db);
    if (!payload) {
      return sendProblemJson(req, reply, 503, "temporarily_unavailable", "Reset monitor snapshot is not synced yet.");
    }
    return sendJsonCached(req, reply, payload, `reset-v1-recent-${product.key}`);
  });

  app.get(`/${product.pagePath}.md`, async (req, reply) => {
    const md = await loadResetMarkdown(product.key, db);
    const etag = weakEtag(`reset-md-${product.key}`, md);
    reply
      .header("X-Robots-Tag", "noindex")
      .header("Link", `<${siteUrl(`/${product.pagePath}`)}>; rel="canonical"`)
      .header("ETag", etag)
      .header("Cache-Control", CACHE_60)
      .header("Vary", "Accept-Encoding");
    if (etagMatches(req.headers["if-none-match"], etag)) return reply.code(304).send();
    return reply.header("Content-Type", "text/markdown; charset=utf-8").send(md);
  });
}

export function registerResetMonitorRoutes(app: FastifyInstance, db: Db = sql): void {
  for (const product of RESET_PRODUCTS) {
    registerProductRoutes(app, product, db);
  }
}
