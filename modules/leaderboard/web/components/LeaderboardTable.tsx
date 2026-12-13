import { IconChevronDown, IconExternal } from "@aihot/web/components/icons";
import { L, useT, zh } from "@aihot/web/lib/i18n";
import type { LeaderboardEntry } from "../../contracts.ts";
import { ProviderLogo } from "./ProviderLogo.tsx";

export type LeaderboardSortKey = "rank" | "releaseDate" | "cachedCny" | "inputCny" | "outputCny" | "score";
export type SortDir = "asc" | "desc";

function formatRank(rank: number | null): string {
  if (rank === null) return "—";
  return String(rank).padStart(2, "0");
}

function formatMonthDayShort(date: string | null) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return date ?? "—";
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return L(`${m}月${d}日上线`, `${months[m - 1]!} ${d}`);
}

function stripPriceParens(raw: string | null): string {
  if (!raw) return "—";
  return raw.split(zh("（"))[0]!.trim() || "—";
}

function SortHeader({
  label,
  sublabel,
  active,
  dir,
  align = "left",
  className = "",
  onClick,
}: {
  label: string;
  sublabel?: string;
  active: boolean;
  dir: SortDir;
  align?: "left" | "right";
  className?: string;
  onClick: () => void;
}) {
  return (
    <th className={`px-3 py-3 align-bottom ${align === "right" ? "text-right" : "text-left"} ${className}`}>
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex flex-col ${align === "right" ? "items-end" : "items-start"} gap-0.5 text-left transition-colors hover:text-ink ${
          active ? "text-accent" : "text-ink-3"
        }`}
      >
        <span className="inline-flex items-center gap-1 text-ui-caption font-semibold whitespace-nowrap">
          <span>{label}</span>
          {active && (
            <IconChevronDown
              size={12}
              className={`transition-transform ${dir === "asc" ? "rotate-180" : ""}`}
            />
          )}
        </span>
        {sublabel && <span className="text-ui-micro-8 font-normal text-ink-4 whitespace-nowrap">{sublabel}</span>}
      </button>
    </th>
  );
}

export function LeaderboardTable({
  entries,
  sortKey,
  sortDir,
  onSort,
  totalCount,
}: {
  entries: readonly LeaderboardEntry[];
  sortKey: LeaderboardSortKey;
  sortDir: SortDir;
  onSort: (key: LeaderboardSortKey) => void;
  totalCount: number;
}) {
  const t = useT();
  const priceSub = t("人民币 / 百万 Token", "CNY / 1M tokens");

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-y border-line bg-bg-sunk/60">
              <SortHeader
                label={t("名次", "Rank")}
                active={sortKey === "rank"}
                dir={sortDir}
                className="w-16 pl-5"
                onClick={() => onSort("rank")}
              />
              <th className="px-3 py-3 align-bottom text-ui-caption font-semibold text-ink-3">
                {t("模型", "Model")}
              </th>
              <SortHeader
                label={t("上线日期", "Released")}
                active={sortKey === "releaseDate"}
                dir={sortDir}
                className="hidden side:table-cell"
                onClick={() => onSort("releaseDate")}
              />
              <SortHeader
                label={t("缓存命中", "Cached")}
                sublabel={priceSub}
                active={sortKey === "cachedCny"}
                dir={sortDir}
                align="right"
                className="hidden side:table-cell"
                onClick={() => onSort("cachedCny")}
              />
              <SortHeader
                label={t("输入价格", "Input")}
                sublabel={priceSub}
                active={sortKey === "inputCny"}
                dir={sortDir}
                align="right"
                className="hidden wide:table-cell"
                onClick={() => onSort("inputCny")}
              />
              <SortHeader
                label={t("输出价格", "Output")}
                sublabel={priceSub}
                active={sortKey === "outputCny"}
                dir={sortDir}
                align="right"
                className="hidden wide:table-cell"
                onClick={() => onSort("outputCny")}
              />
              <SortHeader
                label={t("AIHOT 评分", "AIHOT Score")}
                active={sortKey === "score"}
                dir={sortDir}
                align="right"
                className="pr-5"
                onClick={() => onSort("score")}
              />
            </tr>
          </thead>

          <tbody className="divide-y divide-line-soft">
            {entries.map((entry, idx) => (
              <tr
                key={`${entry.model}-${idx}`}
                className="group transition-colors hover:bg-bg-sunk/70"
              >
                <td className="num py-3.5 pl-5 pr-3 text-ui-label font-medium text-ink-4">
                  {formatRank(entry.rank)}
                </td>
                <td className="px-3 py-3.5">
                  <div className="flex items-center gap-3">
                    <ProviderLogo provider={entry.provider} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {entry.modelUrl ? (
                          <a
                            href={entry.modelUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="truncate text-ui-body-sm font-semibold text-ink transition-colors hover:text-accent"
                          >
                            {entry.model}
                          </a>
                        ) : (
                          <span className="truncate text-ui-body-sm font-semibold text-ink">{entry.model}</span>
                        )}
                        {entry.isOpenWeights && entry.weightsUrl && (
                          <a
                            href={entry.weightsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hidden items-center gap-0.5 rounded-full bg-accent-soft px-2 py-0.5 text-ui-caption-sm font-medium text-accent transition-colors hover:text-accent-ink lg:inline-flex"
                          >
                            <span>{t("开源权重", "Open weights")}</span>
                            <IconExternal size={11} />
                          </a>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-ui-caption text-ink-4">
                        <span className="hidden side:inline">{entry.provider}</span>
                        <span className="side:hidden">
                          {entry.provider} · {t(formatMonthDayShort(entry.releaseDate))}
                        </span>
                      </div>
                    </div>
                  </div>
                </td>
                <td className="num hidden px-3 py-3.5 text-ui-label text-ink-3 side:table-cell">
                  {entry.releaseDate ?? "—"}
                </td>
                <td className="num hidden px-3 py-3.5 text-right text-ui-label text-ink-3 side:table-cell">
                  {stripPriceParens(entry.cachedPrice)}
                </td>
                <td className="num hidden px-3 py-3.5 text-right text-ui-label text-ink-3 wide:table-cell">
                  {stripPriceParens(entry.inputPrice)}
                </td>
                <td className="num hidden px-3 py-3.5 text-right text-ui-label text-ink-3 wide:table-cell">
                  {stripPriceParens(entry.outputPrice)}
                </td>
                <td className="num py-3.5 pl-3 pr-5 text-right text-ui-body font-bold text-accent">
                  {entry.score !== null ? entry.score.toFixed(1) : "—"}
                </td>
              </tr>
            ))}

            {entries.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-ui-label text-ink-4">
                  {t("没有符合筛选条件的模型", "No models match your filters")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="border-t border-line-soft px-5 py-3 text-ui-caption text-ink-4">
        {t(
          `当前展示 ${entries.length} 个模型（该榜总计 ${totalCount} 个）。名次不设并列，分差不到 3 分时排序可能随评测集微调。`,
          `Showing ${entries.length} of ${totalCount} models. No ties; gaps under 3 points may shift across eval sets.`,
        )}
      </p>
    </div>
  );
}
