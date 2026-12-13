import { useState } from "react";
import { IconChevronDown, IconExternal } from "@aihot/web/components/icons";
import { Badge } from "@aihot/web/components/ui/Badge";
import { monthDay, monthDayTime, weekdayLong } from "@aihot/web/lib/format";
import { useLocale, useT } from "@aihot/web/lib/i18n";
import type { ResetActivityView, ResetEventView } from "../../contracts.ts";
import { PostCard } from "./PostCard.tsx";

function EventCard({ event }: { event: ResetEventView }) {
  const t = useT();
  const locale = useLocale();
  const [showRelated, setShowRelated] = useState(false);

  const badgeTone = event.semanticKind === "quota_reset" ? "ok" : event.semanticKind === "reset_card" ? "accent" : "amber";
  const title = locale === "en" ? event.titleEn : event.titleZh;
  const schedule = locale === "en" ? event.scheduleLabelEn : event.scheduleLabelZh;
  const scope = locale === "en" ? event.scopeEn : event.scopeZh;
  const reason = locale === "en" ? event.reasonEn : event.reasonZh;

  const earliestRelated = event.relatedPosts.length > 0
    ? event.relatedPosts.reduce((min, p) => (p.publishedAt < min.publishedAt ? p : min), event.relatedPosts[0]!)
    : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={badgeTone}>{locale === "en" ? event.badgeTextEn : event.badgeTextZh}</Badge>
        <span className="text-ui-caption text-ink-4">
          {event.confirmed ? t("已确认", "Confirmed") : event.pending ? t("待生效", "Pending") : t("推算未核实", "Estimated")}
        </span>
      </div>

      <h4 className="text-ui-body font-semibold text-ink">{title}</h4>

      {(schedule || scope || reason) && (
        <div className="space-y-1 text-ui-caption text-ink-3">
          {schedule && <div>{schedule}</div>}
          {scope && <div>{t("适用范围：", "Scope: ")}{scope}</div>}
          {reason && <div className="text-ink-4">{reason}</div>}
        </div>
      )}

      {event.primaryPost && <PostCard post={event.primaryPost} compact />}

      {event.relatedPosts.length > 0 && earliestRelated && (
        <div>
          <button
            type="button"
            onClick={() => setShowRelated((v) => !v)}
            aria-expanded={showRelated}
            className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1 text-ui-caption font-medium text-ink-3 transition-colors hover:border-line-strong hover:text-ink touch:h-11"
          >
            <span>
              {showRelated
                ? t("收起", "Collapse")
                : t(
                    `另有 ${event.relatedPosts.length} 条相关原帖，最早 ${monthDayTime(earliestRelated.publishedAt, locale)}`,
                    `${event.relatedPosts.length} more related posts, earliest ${monthDayTime(earliestRelated.publishedAt, locale)}`,
                  )}
            </span>
            <IconChevronDown size={13} className={`transition-transform ${showRelated ? "rotate-180" : ""}`} />
          </button>
          {showRelated && (
            <div className="mt-2.5 space-y-2.5 anim-fade-in">
              {event.relatedPosts.map((post) => (
                <PostCard key={post.id} post={post} compact />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function DayDetailPanel({
  selectedDate,
  today,
  events,
  latestActivity,
  loading,
  error,
}: {
  selectedDate: string;
  today: string;
  events: readonly ResetEventView[];
  latestActivity: ResetActivityView | null;
  loading: boolean;
  error: boolean;
}) {
  const t = useT();
  const locale = useLocale();

  const yesterday = (() => {
    const ms = Date.parse(`${today}T00:00:00Z`) - 86_400_000;
    return new Date(ms).toISOString().slice(0, 10);
  })();

  const dayTag = selectedDate === today
    ? t("今天", "Today")
    : selectedDate === yesterday
      ? t("昨天", "Yesterday")
      : weekdayLong(selectedDate, locale);

  return (
    <aside className="flex flex-col border-t border-line p-5 lg:border-l lg:border-t-0" aria-live="polite">
      <div className="flex items-baseline justify-between gap-2 border-b border-line-soft pb-3">
        <h3 className="text-ui-subheading-sm font-semibold text-ink">
          {monthDay(selectedDate, Date.parse(`${today}T12:00:00Z`), locale)}{" "}
          <span className="text-ui-label font-medium text-accent">{dayTag}</span>
        </h3>
        <span className="num text-ui-caption text-ink-4">{selectedDate.slice(0, 4)}</span>
      </div>

      <div className="mt-4 flex-1">
        {loading ? (
          <div className="py-8 text-center text-ui-label text-ink-4">{t("正在读取当天记录…", "Loading day records…")}</div>
        ) : error ? (
          <div className="py-8 text-center text-ui-label text-ink-4">{t("当天记录读取失败，请稍后重试。", "Failed to load records for this day.")}</div>
        ) : events.length > 0 ? (
          <div className="space-y-6">
            {events.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        ) : (
          <div className="space-y-4 py-4">
            <h4 className="text-ui-body-sm font-medium text-ink-3">{t("这一天没有记录", "No records on this day")}</h4>
            {latestActivity && (
              <div className="rounded-card border border-line-soft bg-bg-sunk p-3.5">
                <div className="flex items-center justify-between gap-2 text-ui-caption text-ink-4">
                  <span>{t("最近一条相关动态", "Latest related activity")} · @{latestActivity.author}</span>
                  <span className="num">{monthDayTime(latestActivity.publishedAt, locale)}</span>
                </div>
                <p className="mt-2 line-clamp-3 text-ui-label leading-relaxed text-ink-3">
                  {locale === "en" ? latestActivity.textEn : latestActivity.textZh}
                </p>
                <a
                  href={latestActivity.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-ui-caption font-medium text-accent hover:text-accent-ink"
                >
                  <span>{t("在 X 查看", "View on X")}</span>
                  <IconExternal size={12} />
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
