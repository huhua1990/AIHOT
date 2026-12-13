import { Badge } from "@aihot/web/components/ui/Badge";
import { monthDay } from "@aihot/web/lib/format";
import { useLocale, useT } from "@aihot/web/lib/i18n";
import type { ResetPageResponse } from "../../contracts.ts";
import { PostCard } from "./PostCard.tsx";

export function HeroStatus({ page }: { page: ResetPageResponse }) {
  const t = useT();
  const locale = useLocale();

  if (page.empty) {
    return (
      <section className="card p-5">
        <div className="flex items-center gap-2 text-ui-label font-semibold text-amber-ink">
          <span className="size-2 rounded-full bg-amber" aria-hidden="true" />
          <span>{t("正在等待首次数据同步", "Waiting for initial data sync")}</span>
        </div>
        <p className="mt-2 text-ui-body-sm leading-relaxed text-ink-3">
          {t(
            "后台任务每 10 分钟从 aihot.news 公开 API 同步最新状态，同步完成后这里会立即展示公告与历史月历。",
            "The worker syncs status from the aihot.news public API every 10 minutes. Announcements and history will appear here right after the first sync.",
          )}
        </p>
      </section>
    );
  }

  const pending = page.pendingEvents[0] ?? null;
  const featured = pending ?? page.latestEvent;
  const featuredLabel = pending
    ? locale === "en"
      ? pending.titleEn
      : pending.titleZh
    : featured
      ? `${t("上一次", "Last ")}${locale === "en" ? featured.labelEn : featured.labelZh}${t("：", ": ")}${monthDay(featured.date, undefined, locale)}${featured.confirmed ? t("确认", " confirmed") : t("（推算）", " (est.)")}`
      : t("暂无重置记录", "No reset records yet");

  const scopeText = featured
    ? (locale === "en" ? featured.scopeEn : featured.scopeZh) ?? t("未说明适用范围", "Scope not specified")
    : t("未说明适用范围", "Scope not specified");

  const scheduleText = featured
    ? locale === "en"
      ? featured.scheduleLabelEn
      : featured.scheduleLabelZh
    : null;

  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div className="card flex flex-col justify-between p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-2 text-ui-caption font-semibold ${pending ? "text-amber-ink" : "text-ok-ink"}`}>
              <span className={`live-dot ${pending ? "text-amber" : "text-ok"}`} aria-hidden="true" />
              <span>{pending ? t("有待生效预告", "Pending announcement") : t("暂无新的待生效预告", "No pending announcements")}</span>
            </span>
            {featured && (
              <Badge tone={featured.semanticKind === "quota_reset" ? "ok" : featured.semanticKind === "reset_card" ? "accent" : "amber"}>
                {locale === "en" ? featured.badgeTextEn : featured.badgeTextZh}
              </Badge>
            )}
          </div>

          <h2 className="mt-3 text-ui-heading-sm font-semibold text-ink">{featuredLabel}</h2>

          <dl className="mt-3 space-y-1.5 text-ui-label text-ink-3">
            {scheduleText && (
              <div className="flex flex-wrap gap-1.5">
                <dt className="text-ink-4">{t("预计时间：", "Expected:")}</dt>
                <dd className="font-medium text-ink-2">{scheduleText}</dd>
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              <dt className="text-ink-4">{t("适用范围：", "Scope:")}</dt>
              <dd className="text-ink-2">{scopeText}</dd>
            </div>
          </dl>
        </div>

        <p className="mt-4 border-t border-line-soft pt-3 text-ui-caption leading-relaxed text-ink-4">
          {t(
            `确认帖时间不代表精确到账时间。不预测尚未宣布的下一次重置。${page.product.sourcesLabel}宣布后，这里会同步更新预计时间与原帖。`,
            `Confirmation post time does not represent the exact rollout time. Unannounced future resets are never predicted. Updates appear here after ${page.product.sourcesLabelEn} announce them.`,
          )}
        </p>
      </div>

      <div>
        {featured?.primaryPost ? (
          <PostCard post={featured.primaryPost} />
        ) : (
          <div className="card flex h-full items-center justify-center p-6 text-ui-label text-ink-4">
            {t("暂无关联原帖", "No primary post available")}
          </div>
        )}
      </div>
    </section>
  );
}
