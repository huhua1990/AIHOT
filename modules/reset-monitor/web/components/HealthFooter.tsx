import { useState } from "react";
import { SITE } from "@aihot/site";
import { IconChevronDown } from "@aihot/web/components/icons";
import { monthDayTime } from "@aihot/web/lib/format";
import { useLocale, useT } from "@aihot/web/lib/i18n";
import type { ResetMonitorStatusView } from "../../contracts.ts";

export function HealthFooter({ monitor }: { monitor: ResetMonitorStatusView }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);

  const fmt = (iso: string | null) => (iso ? monthDayTime(iso, locale) : t("暂无", "N/A"));

  return (
    <footer className="space-y-2 pt-2 text-ui-caption text-ink-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="inline-flex items-center gap-2 rounded-full border border-line-soft bg-surface px-3 py-1.5 text-ui-caption text-ink-3 transition-colors hover:border-line-strong hover:text-ink touch:h-11"
        >
          <span className={`size-2 rounded-full ${monitor.healthy ? "bg-ok" : "bg-amber"}`} aria-hidden="true" />
          <span>
            {monitor.healthy ? t("监控正常", "Monitor healthy") : t("监控待更新", "Sync delayed")}
            {" · "}
            {t("最近检查", "Last check")} {fmt(monitor.lastVerifiedAt)}
          </span>
          <IconChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>

        <span>
          {t(
            `数据同步自 aihot.news 公开 API · ${SITE.name} 整理展示`,
            `Data synced from aihot.news public API · Displayed by ${SITE.name}`,
          )}
        </span>
      </div>

      {open && (
        <div className="card grid gap-2 px-4 py-3 text-ui-caption text-ink-3 sm:grid-cols-3 anim-fade-in">
          <div>
            <span className="text-ink-4">{t("最近尝试拉取：", "Last attempt: ")}</span>
            <span className="num font-medium text-ink-2">{fmt(monitor.lastAttemptAt)}</span>
          </div>
          <div>
            <span className="text-ink-4">{t("最近完成拉取：", "Last collected: ")}</span>
            <span className="num font-medium text-ink-2">{fmt(monitor.lastCollectedAt)}</span>
          </div>
          <div>
            <span className="text-ink-4">{t("最近完整核对：", "Last verified: ")}</span>
            <span className="num font-medium text-ink-2">{fmt(monitor.lastVerifiedAt)}</span>
          </div>
        </div>
      )}
    </footer>
  );
}
