import { IconChevronDown, IconExternal } from "@aihot/web/components/icons";
import { useT } from "@aihot/web/lib/i18n";
import type { LeaderboardEntry } from "../../contracts.ts";
import { ProviderLogo } from "./ProviderLogo.tsx";
import type { SortDir } from "./LeaderboardTable.tsx";

export type PricesSortKey = "rank" | "inputCny" | "outputCny" | "cachedCny" | "blendedCny" | "score";

function formatRank(rank: number | null): string {
  if (rank === null) return "—";
  return String(rank).padStart(2, "0");
}

function PriceHeader({
  label,
  active,
  dir,
  align = "right",
  className = "",
  onClick,
}: {
  label: string;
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
        className={`inline-flex items-center gap-1 text-ui-caption font-semibold whitespace-nowrap transition-colors hover:text-ink ${
          active ? "text-accent" : "text-ink-3"
        }`}
      >
        <span>{label}</span>
        {active && <IconChevronDown size={12} className={`transition-transform ${dir === "asc" ? "rotate-180" : ""}`} />}
      </button>
    </th>
  );
}

export function PricesTable({
  entries,
  sortKey,
  sortDir,
  onSort,
}: {
  entries: readonly LeaderboardEntry[];
  sortKey: PricesSortKey;
  sortDir: SortDir;
  onSort: (key: PricesSortKey) => void;
}) {
  const t = useT();

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-y border-line bg-bg-sunk/60">
            <PriceHeader
              label={t("名次", "Rank")}
              active={sortKey === "rank"}
              dir={sortDir}
              align="left"
              className="w-16 pl-5"
              onClick={() => onSort("rank")}
            />
            <th className="px-3 py-3 text-ui-caption font-semibold text-ink-3">{t("模型", "Model")}</th>
            <PriceHeader
              label={t("输入", "Input")}
              active={sortKey === "inputCny"}
              dir={sortDir}
              className="hidden md:table-cell"
              onClick={() => onSort("inputCny")}
            />
            <PriceHeader
              label={t("输出", "Output")}
              active={sortKey === "outputCny"}
              dir={sortDir}
              className="hidden md:table-cell"
              onClick={() => onSort("outputCny")}
            />
            <PriceHeader
              label={t("缓存命中", "Cached")}
              active={sortKey === "cachedCny"}
              dir={sortDir}
              className="hidden side:table-cell"
              onClick={() => onSort("cachedCny")}
            />
            <PriceHeader
              label={t("一般用量折算", "Blended (7:2:1)")}
              active={sortKey === "blendedCny"}
              dir={sortDir}
              onClick={() => onSort("blendedCny")}
            />
            <th className="hidden px-3 py-3 text-right text-ui-caption font-semibold text-ink-3 wide:table-cell">
              {t("上下文", "Context")}
            </th>
            <PriceHeader
              label={t("AIHOT 评分", "Score")}
              active={sortKey === "score"}
              dir={sortDir}
              className="pr-5"
              onClick={() => onSort("score")}
            />
          </tr>
        </thead>
        <tbody className="divide-y divide-line-soft">
          {entries.map((entry, idx) => (
            <tr key={`${entry.model}-p-${idx}`} className="transition-colors hover:bg-bg-sunk/70">
              <td className="num py-3.5 pl-5 pr-3 text-ui-label font-medium text-ink-4">
                {formatRank(entry.rank)}
              </td>
              <td className="px-3 py-3.5">
                <div className="flex items-center gap-3">
                  <ProviderLogo provider={entry.provider} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {entry.modelUrl ? (
                        <a
                          href={entry.modelUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 truncate text-ui-body-sm font-semibold text-ink hover:text-accent"
                        >
                          <span>{entry.model}</span>
                          <IconExternal size={11} className="text-ink-4" />
                        </a>
                      ) : (
                        <span className="truncate text-ui-body-sm font-semibold text-ink">{entry.model}</span>
                      )}
                    </div>
                    <div className="mt-0.5 text-ui-caption text-ink-4">{entry.provider}</div>
                  </div>
                </div>
              </td>
              <td className="num hidden px-3 py-3.5 text-right text-ui-caption text-ink-3 md:table-cell">
                {entry.inputPrice ?? "—"}
              </td>
              <td className="num hidden px-3 py-3.5 text-right text-ui-caption text-ink-3 md:table-cell">
                {entry.outputPrice ?? "—"}
              </td>
              <td className="num hidden px-3 py-3.5 text-right text-ui-caption text-ink-3 side:table-cell">
                {entry.cachedPrice ?? "—"}
              </td>
              <td className="num px-3 py-3.5 text-right text-ui-body-sm font-semibold text-ink">
                {entry.blendedPrice ?? "—"}
              </td>
              <td className="num hidden px-3 py-3.5 text-right text-ui-caption text-ink-3 wide:table-cell">
                {entry.contextWindow ?? "—"}
              </td>
              <td className="num py-3.5 pl-3 pr-5 text-right text-ui-body font-bold text-accent">
                {entry.score !== null ? entry.score.toFixed(1) : "—"}
              </td>
            </tr>
          ))}
          {entries.length === 0 && (
            <tr>
              <td colSpan={8} className="px-5 py-12 text-center text-ui-label text-ink-4">
                {t("没有符合筛选条件的模型价格", "No matching price rows")}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
