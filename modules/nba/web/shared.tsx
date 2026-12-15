import type { SVGProps } from "react";
import { beijingTime } from "@aihot/contracts/time";
import { Badge } from "@aihot/web/components/ui/Badge";
import { useT } from "@aihot/web/lib/i18n";
import type { NbaGameStatus, NbaRecentForm, NbaTeamView } from "../contracts.ts";

export function IconBasketball({ size = 18, ...rest }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5v17M6 6.2a8.2 8.2 0 010 11.6M18 6.2a8.2 8.2 0 010 11.6" />
    </svg>
  );
}

export function TeamPill({ team }: { team: Pick<NbaTeamView, "abbr" | "colorHex" | "nameZh"> }) {
  return (
    <span
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-tile border border-line-soft bg-bg-sunk text-ui-caption-sm font-bold tracking-tight text-ink"
      style={team.colorHex ? { borderColor: `${team.colorHex}55`, color: team.colorHex } : undefined}
      title={team.nameZh}
    >
      {team.abbr}
    </span>
  );
}

export function GameStatusBadge({ status, period, clock }: { status: NbaGameStatus; period: number | null; clock: string | null }) {
  const t = useT();
  if (status === "live") {
    const q = period ? (period > 4 ? `OT${period - 4}` : `Q${period}`) : t("进行中", "Live");
    return (
      <Badge tone="hot">
        <span className="live-dot size-[6px] rounded-full bg-current" aria-hidden="true" />
        <span>{clock ? `${q} ${clock}` : q}</span>
      </Badge>
    );
  }
  if (status === "final") {
    return <Badge tone="neutral">{period && period > 4 ? t("加时结束", "Final OT") : t("已结束", "Final")}</Badge>;
  }
  if (status === "postponed") {
    return <Badge tone="amber">{t("延期", "Postponed")}</Badge>;
  }
  return <Badge tone="accent">{t("未开赛", "Scheduled")}</Badge>;
}

export function RecentFormBadge({ form }: { form: NbaRecentForm | null }) {
  const t = useT();
  if (form === "hot") return <Badge tone="hot">{t("近期滚烫", "Hot")}</Badge>;
  if (form === "cold") return <Badge tone="neutral">{t("手感冰凉", "Cold")}</Badge>;
  if (form === "normal") return <Badge tone="ok">{t("状态稳定", "Steady")}</Badge>;
  return null;
}

export function formatTipoffBj(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return beijingTime(d);
}

export function formatPct(val: number | null): string {
  if (val === null) return "-";
  return `${(val * 100).toFixed(1)}%`;
}
