import { createHash } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { sql, type Db } from "@aihot/backend/db";
import { siteUrl } from "@aihot/backend/publication/links";
import { etagMatches, NO_STORE } from "@aihot/contracts/http-policy";
import { isValidBoardKey, parseBoardKey } from "../contracts.ts";
import { loadLeaderboardMarkdown, loadLeaderboardPage } from "./queries.ts";

const CACHE_60 = "public, max-age=60, s-maxage=60, must-revalidate";

function weakEtag(prefix: string, content: string): string {
  return `W/"${prefix}-${createHash("sha256").update(content).digest("hex").slice(0, 16)}"`;
}

function readBoardQuery(req: FastifyRequest): string | null {
  const raw = req.raw.url ?? "";
  const idx = raw.indexOf("?");
  if (idx < 0) return "overall";
  const b = new URLSearchParams(raw.slice(idx + 1)).get("board");
  if (!b) return "overall";
  return isValidBoardKey(b) ? b : null;
}

export function registerLeaderboardRoutes(app: FastifyInstance, db: Db = sql): void {
  const sendSite = async (req: FastifyRequest, reply: FastifyReply) => {
    const board = readBoardQuery(req);
    if (!board) {
      return reply
        .code(400)
        .header("Content-Type", "application/problem+json")
        .header("Cache-Control", NO_STORE)
        .send(JSON.stringify({
          type: "/problems/invalid-request",
          title: "Bad request",
          status: 400,
          detail: "Invalid board parameter",
          code: "invalid_request",
          requestId: req.id,
        }));
    }
    const body = await loadLeaderboardPage(parseBoardKey(board), db);
    const json = JSON.stringify(body);
    const etag = weakEtag(`leaderboard-site-${board}`, json);
    reply.header("ETag", etag).header("Cache-Control", CACHE_60).header("Vary", "Accept-Encoding");
    if (etagMatches(req.headers["if-none-match"], etag)) return reply.code(304).send();
    return reply.header("Content-Type", "application/json; charset=utf-8").send(json);
  };

  app.get("/api/site/leaderboard", sendSite);
  app.get("/api/site/en/leaderboard", sendSite);

  app.get("/leaderboard.md", async (req, reply) => {
    const board = readBoardQuery(req);
    if (!board) {
      return reply.code(400).type("text/plain; charset=utf-8").send("Invalid board parameter\n");
    }
    const key = parseBoardKey(board);
    const md = await loadLeaderboardMarkdown(key, db);
    const etag = weakEtag(`leaderboard-md-${key}`, md);
    const canonical = siteUrl(key === "overall" ? "/leaderboard" : `/leaderboard?board=${key}`);
    reply
      .header("X-Robots-Tag", "noindex")
      .header("Link", `<${canonical}>; rel="canonical"`)
      .header("ETag", etag)
      .header("Cache-Control", CACHE_60)
      .header("Vary", "Accept-Encoding");
    if (etagMatches(req.headers["if-none-match"], etag)) return reply.code(304).send();
    return reply.header("Content-Type", "text/markdown; charset=utf-8").send(md);
  });
}
