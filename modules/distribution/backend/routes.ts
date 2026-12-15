import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { isProduction } from "@aihot/backend/config";
import { runsOverview } from "@aihot/backend/admin/runs";
import {
  authenticateDistributionRequest,
  clearDistributionSessionCookie,
  createDistributionSessionCookie,
} from "./auth.ts";
import { ensureDistributionCardPng } from "./cards.ts";
import { distributionAdminToken } from "./config.ts";
import { generateDraftManually, listDistributionCandidates } from "./generate.ts";
import { getDraftById, listDrafts, updateDraft } from "./store.ts";

const SessionBody = z.object({ token: z.string().min(1).max(256) });

const UpdateDraftBody = z.object({
  selectedTitle: z.string().min(1).max(160).optional(),
  bodyText: z.string().min(1).max(50_000).optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
});

const GenerateBody = z.object({
  kind: z.enum(["daily_report", "postgame_redblack", "breaking_story", "weekly_power_rankings"]),
  targetId: z.string().min(1).max(160).optional(),
  force: z.boolean().optional(),
});

function setPrivateNoStore(reply: FastifyReply) {
  reply.header("Cache-Control", "private, no-store");
}

async function requireAdmin(req: FastifyRequest, reply: FastifyReply): Promise<boolean> {
  setPrivateNoStore(reply);
  const principal = await authenticateDistributionRequest(req);
  if (!principal) {
    reply.code(401).send({ error: "unauthorized", detail: "Admin access required." });
    return false;
  }
  return true;
}

export function registerDistributionRoutes(app: FastifyInstance): void {
  app.post("/api/admin/distribution/session", async (req, reply) => {
    setPrivateNoStore(reply);
    const parsed = SessionBody.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request", detail: "Token required." });
    }
    const expected = distributionAdminToken();
    if (!expected || parsed.data.token.trim() !== expected) {
      return reply.code(401).send({ error: "unauthorized", detail: "Invalid distribution admin token." });
    }
    const secure = isProduction || req.protocol === "https";
    reply.header("Set-Cookie", createDistributionSessionCookie(expected, secure));
    return { ok: true };
  });

  app.delete("/api/admin/distribution/session", async (req, reply) => {
    setPrivateNoStore(reply);
    const secure = isProduction || req.protocol === "https";
    reply.header("Set-Cookie", clearDistributionSessionCookie(secure));
    return { ok: true };
  });

  app.get<{ Querystring: { status?: string; kind?: string; limit?: string } }>(
    "/api/admin/distribution/drafts",
    async (req, reply) => {
      if (!(await requireAdmin(req, reply))) return;
      const status = req.query?.status;
      const kind = req.query?.kind;
      const limit = req.query?.limit ? Number.parseInt(req.query.limit, 10) : undefined;
      return listDrafts({
        status: status === "draft" || status === "published" || status === "archived" || status === "all" ? status : undefined,
        kind:
          kind === "daily_report" ||
          kind === "postgame_redblack" ||
          kind === "breaking_story" ||
          kind === "weekly_power_rankings" ||
          kind === "all"
            ? kind
            : undefined,
        limit: Number.isFinite(limit) ? limit : undefined,
      });
    },
  );

  app.get<{ Params: { id: string } }>("/api/admin/distribution/drafts/:id", async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const draft = await getDraftById(req.params.id);
    if (!draft) return reply.code(404).send({ error: "not_found" });
    return { draft };
  });

  app.patch<{ Params: { id: string } }>("/api/admin/distribution/drafts/:id", async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const parsed = UpdateDraftBody.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request", detail: "Invalid draft update payload." });
    }
    const updated = await updateDraft(req.params.id, parsed.data);
    if (!updated) return reply.code(404).send({ error: "not_found" });
    return { draft: updated };
  });

  app.get<{ Params: { id: string; cardKey: string }; Querystring: { download?: string } }>(
    "/api/admin/distribution/drafts/:id/cards/:cardKey.png",
    async (req, reply) => {
      if (!(await requireAdmin(req, reply))) return;
      const draft = await getDraftById(req.params.id);
      if (!draft) return reply.code(404).send({ error: "not_found" });
      const card = draft.cards.find((c) => c.key === req.params.cardKey);
      if (!card) return reply.code(404).send({ error: "card_not_found" });

      const loc = await ensureDistributionCardPng(card);
      const info = await stat(loc.file);
      reply
        .header("Content-Type", "image/png")
        .header("Content-Length", String(info.size))
        .header("ETag", loc.etag)
        .header("X-Content-Type-Options", "nosniff");
      if (req.query?.download === "1") {
        const filename = `${draft.dateBj}-${draft.kind}-${card.key}.png`.replace(/[^a-zA-Z0-9._-]/g, "_");
        reply.header("Content-Disposition", `attachment; filename="${filename}"`);
      }
      return reply.send(createReadStream(loc.file));
    },
  );

  app.get("/api/admin/distribution/candidates", async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    return listDistributionCandidates();
  });

  app.post("/api/admin/distribution/generate", async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const parsed = GenerateBody.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request", detail: "Invalid generate payload." });
    }
    const result = await generateDraftManually(parsed.data);
    if (!result) {
      return reply.code(404).send({ error: "source_not_found", detail: "Target source has no eligible data yet." });
    }
    return result;
  });

  app.get("/api/admin/distribution/runs", async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    return runsOverview();
  });
}
