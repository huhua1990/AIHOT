import { useState } from "react";
import { IconChevronDown } from "@aihot/web/components/icons";
import { useLocale, useT } from "@aihot/web/lib/i18n";
import type { ResetProductMeta } from "../../contracts.ts";

export function RulesAccordion({ product }: { product: ResetProductMeta }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);

  return (
    <section className="card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-ui-body-sm font-medium text-ink transition-colors hover:bg-bg-sunk touch:min-h-11"
      >
        <span>{t("时间是怎么推算的？ 来源与规则", "How times are inferred: sources & rules")}</span>
        <IconChevronDown size={16} className={`shrink-0 text-ink-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="grid gap-4 border-t border-line-soft px-5 py-4 text-ui-label leading-relaxed text-ink-3 sm:grid-cols-2 anim-fade-in">
          <div>
            <h3 className="font-semibold text-ink">{t("有原话按原话", "Exact wording first")}</h3>
            <p className="mt-1">
              {t(
                "帖子写明了具体时间或相对小时（如 by 8pm PST、in 2 hours）时，直接换算为北京时间（GMT+8）并标注预计窗口。",
                "When a post specifies an exact time or relative offset (e.g., by 8pm PST, in 2 hours), it is converted directly to GMT+8.",
              )}
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-ink">{t("没写时间按习惯", "Historical window fallback")}</h3>
            <p className="mt-1">{locale === "en" ? product.habitNoteEn : product.habitNote}</p>
          </div>

          <div>
            <h3 className="font-semibold text-ink">{t("已生效与等待中", "Confirmed vs. pending")}</h3>
            <p className="mt-1">
              {t(
                "发帖宣布了重置但未见确认完成贴时，标记为待生效或推算未核实；确认完成原帖发出后自动更新为已核实。",
                "Announcements without a confirmation post remain pending or estimated; once confirmed, they update to verified.",
              )}
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-ink">{t("持续跟踪公开数据", "Continuous sync")}</h3>
            <p className="mt-1">
              {t(
                `每 10 分钟从 aihot.news 公开 API 同步一次最新状态与历史记录（信源：${product.sourcesLabel}），不预测尚未宣布的重置。`,
                `Synced every 10 minutes from the aihot.news public API (sources: ${product.sourcesLabelEn}). Unannounced resets are never predicted.`,
              )}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
