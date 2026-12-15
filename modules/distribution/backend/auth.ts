import { createHmac, timingSafeEqual } from "node:crypto";
import type { FastifyRequest } from "fastify";
import { cookie, parseCookies } from "@aihot/backend/admin/auth";
import { adminPagePrincipal } from "@aihot/backend/admin/preview";
import type { Previewer } from "@aihot/backend/modules";
import { distributionAdminToken } from "./config.ts";

export const DIST_ADMIN_COOKIE = "cb_dist_admin";
const SESSION_TTL_SECONDS = 30 * 86_400;

function signSessionPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function createDistributionSessionCookie(secret: string, secure: boolean, nowMs = Date.now()): string {
  const exp = Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS;
  const payload = `admin.${exp}`;
  const sig = signSessionPayload(payload, secret);
  return cookie(DIST_ADMIN_COOKIE, `${payload}.${sig}`, SESSION_TTL_SECONDS, secure);
}

export function clearDistributionSessionCookie(secure: boolean): string {
  return cookie(DIST_ADMIN_COOKIE, "", 0, secure);
}

export function verifyDistributionCookie(cookieHeader: string | undefined, secret: string | null = distributionAdminToken(), nowMs = Date.now()): Previewer | null {
  if (!secret) return null;
  const raw = parseCookies(cookieHeader)[DIST_ADMIN_COOKIE];
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [role, expStr, sig] = parts;
  if (role !== "admin" || !expStr || !sig) return null;
  const exp = Number.parseInt(expStr, 10);
  if (!Number.isFinite(exp) || exp <= Math.floor(nowMs / 1000)) return null;
  const expectedSig = signSessionPayload(`${role}.${expStr}`, secret);
  if (!safeEqualString(sig, expectedSig)) return null;
  return { name: "场边管理员", actor: "distribution:admin" };
}

/** Module admin guard (`ServerModule.admin`): verifies `cb_dist_admin` HMAC cookie. */
export async function distributionAdmin(cookieHeader: string | undefined): Promise<Previewer | null> {
  return verifyDistributionCookie(cookieHeader);
}

/** Authenticates API requests via dev stand-in/module cookie OR `Authorization: Bearer <token>`. */
export async function authenticateDistributionRequest(req: FastifyRequest): Promise<Previewer | null> {
  const viaPrincipal = await adminPagePrincipal(req.headers.cookie);
  if (viaPrincipal) return viaPrincipal;

  const secret = distributionAdminToken();
  if (!secret) return null;
  const auth = req.headers.authorization;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) {
    const token = auth.slice("Bearer ".length).trim();
    if (token && safeEqualString(token, secret)) {
      return { name: "场边管理员", actor: "distribution:bearer" };
    }
  }
  return null;
}
