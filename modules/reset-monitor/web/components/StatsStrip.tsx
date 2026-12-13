import { formatCount, monthDay } from "@aihot/web/lib/format";
import { useLocale, useT } from "@aihot/web/lib/i18n";
import type { ResetPageResponse } from "../../contracts.ts";

export function StatsStrip({ stats }: { stats: ResetPageResponse["stats90d"] }) {
  const t = useT();
  const locale = useLocale();

  const cards = [
    {
      label: t("近 90 天额度重置", "Quota resets (90d)"),
      value: `${formatCount(stats.quotaResetCount, locale)}${t(" 次", "")}`,
    },
    {
      label: t("近 90 天发重置卡", "Reset cards (90d)"),
      value: `${formatCount(stats.resetCardCount, locale)}${t(" 次", "")}`,
    },
    {
      label: t("通常间隔", "Typical interval"),
      value: stats.typicalIntervalDays !== null ? `${stats.typicalIntervalDays}${t(" 天", "d")}` : t("暂无", "N/A"),
    },
    {
      label: t("上次额度重置", "Last quota reset"),
      value: stats.lastQuotaResetDate ? monthDay(stats.lastQuotaResetDate, undefined, locale) : t("暂无", "None"),
    },
  ];

  return (
    <section aria-label={t("近 90 天统计", "90-day statistics")}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="card px-4 py-3.5">
            <div className="text-ui-caption text-ink-4">{card.label}</div>
            <div className="num mt-1 text-ui-heading font-bold tracking-[-0.02em] text-ink">{card.value}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-ui-caption text-ink-4">
        {t("推算记录也计入统计。", "Estimated records are included in statistics.")}
      </p>
    </section>
  );
}
