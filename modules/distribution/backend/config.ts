import { credential } from "@aihot/backend/config";

export const MAX_DAILY_POSTGAME = 3;
export const MAX_DAILY_BREAKING = 3;

export function distributionEnabled(): boolean {
  return process.env.DISTRIBUTION_ENABLED === "true";
}

export function distributionAdminToken(): string | null {
  const raw = process.env.DISTRIBUTION_ADMIN_TOKEN ?? credential("auth", "DISTRIBUTION_ADMIN_TOKEN");
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}
