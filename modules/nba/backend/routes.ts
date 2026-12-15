import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  getBuzzPage,
  getGameDetail,
  getGamesPage,
  getPlayerDetail,
  getPlayersPage,
  getStandingsPage,
  voteOnDebate,
} from "./queries.ts";

const VoteBody = z.object({ side: z.enum(["A", "B"]) });

const VOTE_COOLDOWN_MS = 10 * 60_000;
const MAX_VOTE_CACHE = 5000;

/** Bounded in-memory IP+debate throttle preventing spam clicks without requiring login or cookies. */
export class DebateVoteLimiter {
  private readonly seen = new Map<string, number>();

  allow(ip: string, debateId: string, now = Date.now()): boolean {
    const key = `${ip}:${debateId}`;
    const last = this.seen.get(key);
    if (last !== undefined && now - last < VOTE_COOLDOWN_MS) return false;
    if (this.seen.size >= MAX_VOTE_CACHE) {
      for (const [k, ts] of this.seen) {
        if (now - ts >= VOTE_COOLDOWN_MS) this.seen.delete(k);
        if (this.seen.size < MAX_VOTE_CACHE * 0.8) break;
      }
      if (this.seen.size >= MAX_VOTE_CACHE) this.seen.clear();
    }
    this.seen.set(key, now);
    return true;
  }

  clear(): void {
    this.seen.clear();
  }
}

export const defaultVoteLimiter = new DebateVoteLimiter();

function requestIp(req: FastifyRequest): string {
  return String(req.headers["x-real-ip"] ?? req.ip ?? "unknown").slice(0, 64);
}

export function registerNbaRoutes(app: FastifyInstance, opts?: { voteLimiter?: DebateVoteLimiter }): void {
  const limiter = opts?.voteLimiter ?? defaultVoteLimiter;

  app.get<{ Querystring: { date?: string } }>("/api/site/nba/games", async (req, reply) => {
    const date = typeof req.query?.date === "string" ? req.query.date.trim() : undefined;
    const data = await getGamesPage(date);
    return reply.header("Cache-Control", "public, s-maxage=30").send(data);
  });

  app.get<{ Params: { id: string } }>("/api/site/nba/games/:id", async (req, reply) => {
    const data = await getGameDetail(req.params.id);
    if (!data) return reply.code(404).header("Cache-Control", "no-store").send({ error: "not_found" });
    return reply.header("Cache-Control", "public, s-maxage=30").send(data);
  });

  app.get("/api/site/nba/standings", async (_req, reply) => {
    const data = await getStandingsPage();
    return reply.header("Cache-Control", "public, s-maxage=300").send(data);
  });

  app.get<{ Querystring: { q?: string; team?: string; sort?: string } }>("/api/site/nba/players", async (req, reply) => {
    const data = await getPlayersPage({
      q: typeof req.query?.q === "string" ? req.query.q : undefined,
      team: typeof req.query?.team === "string" ? req.query.team : undefined,
      sort: typeof req.query?.sort === "string" ? req.query.sort : undefined,
    });
    return reply.header("Cache-Control", "public, s-maxage=300").send(data);
  });

  app.get<{ Params: { id: string }; Querystring: { compare?: string } }>("/api/site/nba/players/:id", async (req, reply) => {
    const compare = typeof req.query?.compare === "string" ? req.query.compare.trim() : undefined;
    const data = await getPlayerDetail(req.params.id, compare);
    if (!data) return reply.code(404).header("Cache-Control", "no-store").send({ error: "not_found" });
    return reply.header("Cache-Control", "public, s-maxage=300").send(data);
  });

  app.get("/api/site/nba/buzz", async (_req, reply) => {
    const data = await getBuzzPage();
    return reply.header("Cache-Control", "public, s-maxage=60").send(data);
  });

  app.post<{ Params: { id: string } }>("/api/site/nba/debates/:id/vote", async (req, reply) => {
    const parsed = VoteBody.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).header("Cache-Control", "no-store").send({ error: "invalid_side" });
    }
    const ip = requestIp(req);
    if (!limiter.allow(ip, req.params.id)) {
      return reply.code(429).header("Cache-Control", "no-store").header("Retry-After", "600").send({
        error: "rate_limited",
        detail: "同一场边辩论 10 分钟内只能投一次票。",
      });
    }
    const result = await voteOnDebate(req.params.id, parsed.data.side);
    if (!result) {
      return reply.code(404).header("Cache-Control", "no-store").send({ error: "not_found" });
    }
    return reply.header("Cache-Control", "no-store").send(result);
  });
}
