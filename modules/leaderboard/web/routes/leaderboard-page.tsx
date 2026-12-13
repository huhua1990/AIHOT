import { useMemo, useState } from "react";
import { useLoaderData } from "react-router";
import type { MetaDescriptor } from "react-router";
import { IconArrowRight, IconChevronDown, IconExternal, IconFilter, IconInfo, IconSearch } from "@aihot/web/components/icons";
import { PhoneBar } from "@aihot/web/components/shell/PhoneBar";
import type { Screen } from "@aihot/web/components/shell/screens";
import { Badge } from "@aihot/web/components/ui/Badge";
import { ToggleChip } from "@aihot/web/components/ui/Controls";
import { PillTabs } from "@aihot/web/components/ui/Tabs";
import { cachedPage, loadOr404, pagePathname } from "@aihot/web/lib/api.server";
import { apiIn, L, localeOf, translator, useLocale, useT, zh } from "@aihot/web/lib/i18n";
import { pageReuse } from "@aihot/web/lib/page-reuse";
import { breadcrumbLd, pageMeta } from "@aihot/web/lib/seo";
import { SITE } from "@aihot/site";
import {
  LEADERBOARD_BOARD_MAP,
  LEADERBOARD_CATEGORY_BOARDS,
  parseBoardKey,
  parseCategoryKey,
  type LeaderboardEntry,
  type LeaderboardKey,
  type LeaderboardPageResponse,
} from "../../contracts.ts";
import { FrontierChart } from "../components/FrontierChart.tsx";
import { LeaderboardTable, type LeaderboardSortKey, type SortDir } from "../components/LeaderboardTable.tsx";
import { PricesTable, type PricesSortKey } from "../components/PricesTable.tsx";

export const handle: Screen = { tab: "me", name: L("模型榜", "Leaderboard") };
export { pageHeaders as headers } from "@aihot/web/lib/api.server";
export const { clientLoader, shouldRevalidate } = pageReuse<typeof loader>();

function resolveBoardFromRequest(pathname: string, searchParams: URLSearchParams): LeaderboardKey {
  const m = /\/leaderboard\/category\/([a-z-]+)\/?$/.exec(pathname);
  if (m) return parseCategoryKey(m[1]) ?? "overall";
  return parseBoardKey(searchParams.get("board"));
}

export async function loader({ request }: { request: Request }) {
  const pathname = pagePathname(request);
  const locale = localeOf(pathname);
  const url = new URL(request.url);
  const boardKey = resolveBoardFromRequest(pathname, url.searchParams);
  const qs = boardKey === "overall" ? "" : `?board=${boardKey}`;
  const data = await loadOr404<LeaderboardPageResponse>(apiIn(`/leaderboard${qs}`, locale), { signal: request.signal });
  return cachedPage(120, { data, boardKey });
}

export function meta({ location }: { location: { pathname: string; search: string } }): MetaDescriptor[] {
  const locale = localeOf(location.pathname);
  const t = translator(locale);
  const boardKey = resolveBoardFromRequest(location.pathname, new URLSearchParams(location.search));
  const board = LEADERBOARD_BOARD_MAP[boardKey];
  const path = boardKey === "overall" ? "/leaderboard" : boardKey === "coding" || boardKey === "reasoning" || boardKey === "professional" || boardKey === "knowledge"
    ? `/leaderboard/category/${boardKey}`
    : `/leaderboard?board=${boardKey}`;
  return pageMeta({
    locale,
    title: t(`${board.pageTitle}：最新 AI 模型实测排名`, `${board.pageTitleEn}`),
    description: t(board.description, board.descriptionEn),
    path,
    markdown: boardKey === "overall" ? "/leaderboard.md" : `/leaderboard.md?board=${boardKey}`,
    jsonLd: breadcrumbLd(
      [
        { name: SITE.name, path: "/" },
        { name: L("模型榜", "Leaderboard"), path: "/leaderboard" },
      ],
      locale,
    ),
  });
}

type ViewMode = "board" | "prices" | "frontier";

function compareNullableNum(a: number | null, b: number | null, dir: SortDir): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return dir === "asc" ? a - b : b - a;
}

function compareNullableStr(a: string | null, b: string | null, dir: SortDir): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return dir === "asc" ? a.localeCompare(b) : b.localeCompare(a);
}

function filterModels(
  list: readonly LeaderboardEntry[],
  query: string,
  onlyDomestic: boolean,
  onlyOpen: boolean,
): LeaderboardEntry[] {
  const q = query.trim().toLowerCase();
  return list.filter((e) => {
    if (onlyDomestic && !e.isDomestic) return false;
    if (onlyOpen && !e.isOpenWeights) return false;
    if (!q) return true;
    return e.model.toLowerCase().includes(q) || e.provider.toLowerCase().includes(q);
  });
}

export default function LeaderboardPage() {
  const { data, boardKey } = useLoaderData<typeof loader>();
  const t = useT();
  const locale = useLocale();

  const [view, setView] = useState<ViewMode>(() =>
    boardKey === "prices" ? "prices" : boardKey === "value" ? "frontier" : "board",
  );
  const [query, setQuery] = useState("");
  const [onlyDomestic, setOnlyDomestic] = useState(false);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [sortKey, setSortKey] = useState<LeaderboardSortKey>("rank");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [priceSortKey, setPriceSortKey] = useState<PricesSortKey>("rank");
  const [priceSortDir, setPriceSortDir] = useState<SortDir>("asc");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [showAllDirectory, setShowAllDirectory] = useState(false);

  const payload = data.payload;
  const rawEntries = payload?.entries ?? [];
  const unranked = payload?.unranked ?? [];

  const activeCategory: string = LEADERBOARD_CATEGORY_BOARDS.some((b) => b.key === boardKey) ? boardKey : "overall";

  const boardTitle = boardKey === "overall"
    ? t("综合榜", "Overall")
    : locale === "en"
      ? data.board.nameEn
      : `${data.board.name}${t("榜", "")}`;

  const toggleSort = (key: LeaderboardSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "score" || key === "releaseDate" ? "desc" : "asc");
    }
  };

  const togglePriceSort = (key: PricesSortKey) => {
    if (priceSortKey === key) {
      setPriceSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setPriceSortKey(key);
      setPriceSortDir(key === "score" ? "desc" : "asc");
    }
  };

  const filteredBoard = useMemo(() => {
    const base = filterModels(rawEntries, query, onlyDomestic, onlyOpen);
    return [...base].sort((a, b) => {
      if (sortKey === "rank") return compareNullableNum(a.rank, b.rank, sortDir);
      if (sortKey === "score") return compareNullableNum(a.score, b.score, sortDir);
      if (sortKey === "releaseDate") return compareNullableStr(a.releaseDate, b.releaseDate, sortDir);
      if (sortKey === "inputCny") return compareNullableNum(a.inputCny, b.inputCny, sortDir);
      if (sortKey === "outputCny") return compareNullableNum(a.outputCny, b.outputCny, sortDir);
      return compareNullableNum(a.cachedCny, b.cachedCny, sortDir);
    });
  }, [rawEntries, query, onlyDomestic, onlyOpen, sortKey, sortDir]);

  const filteredPrices = useMemo(() => {
    const src = data.priceEntries.length > 0 ? data.priceEntries : rawEntries;
    const base = filterModels(src, query, onlyDomestic, onlyOpen);
    return [...base].sort((a, b) => {
      if (priceSortKey === "rank") return compareNullableNum(a.rank, b.rank, priceSortDir);
      if (priceSortKey === "score") return compareNullableNum(a.score, b.score, priceSortDir);
      if (priceSortKey === "inputCny") return compareNullableNum(a.inputCny, b.inputCny, priceSortDir);
      if (priceSortKey === "outputCny") return compareNullableNum(a.outputCny, b.outputCny, priceSortDir);
      if (priceSortKey === "cachedCny") return compareNullableNum(a.cachedCny, b.cachedCny, priceSortDir);
      return compareNullableNum(a.blendedCny, b.blendedCny, priceSortDir);
    });
  }, [data.priceEntries, rawEntries, query, onlyDomestic, onlyOpen, priceSortKey, priceSortDir]);

  const filteredFrontier = useMemo(() => {
    const src = data.valueEntries.length > 0 ? data.valueEntries : rawEntries;
    return filterModels(src, query, onlyDomestic, onlyOpen);
  }, [data.valueEntries, rawEntries, query, onlyDomestic, onlyOpen]);

  const directoryByProvider = useMemo(() => {
    const groups = new Map<string, Array<{ model: string; url: string | null; rank: number | null; score: number | null }>>();
    for (const e of rawEntries) {
      const list = groups.get(e.provider) ?? [];
      list.push({ model: e.model, url: e.modelUrl, rank: e.rank, score: e.score });
      groups.set(e.provider, list);
    }
    for (const u of unranked) {
      const list = groups.get(u.provider) ?? [];
      if (!list.some((x) => x.model === u.model)) {
        list.push({ model: u.model, url: u.modelUrl, rank: null, score: u.score });
      }
      groups.set(u.provider, list);
    }
    return [...groups.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  }, [rawEntries, unranked]);

  const visibleCount = view === "board"
    ? filteredBoard.length
    : view === "prices"
      ? filteredPrices.length
      : filteredFrontier.length;

  return (
    <div className="mx-auto max-w-[var(--page-max-wide)] space-y-5 pb-12 pt-5 lg:pt-0">
      <PhoneBar back={{ to: "/more", label: L("我的", "Me") }} title={t("模型榜", "Leaderboard")} />

      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 data-page-title="" className="text-ui-heading-lg font-semibold tracking-[-0.02em] text-ink">
            {locale === "en" ? data.board.pageTitleEn : data.board.pageTitle}
          </h1>

          <div className="flex items-center gap-2">
            <a
              href="https://aihot.news/leaderboard/sources"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-ui-caption font-medium text-ink-2 transition-colors hover:border-ink-4 hover:text-ink sm:inline-flex"
            >
              <span>{t("评测来源", "Eval sources")}</span>
              <IconArrowRight size={13} />
            </a>
            <a
              href="https://aihot.news/leaderboard/rules"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-ui-caption font-medium text-ink-2 transition-colors hover:border-ink-4 hover:text-ink touch:h-11"
            >
              <IconInfo size={14} className="sm:hidden" />
              <span>{t("排序怎么算", "Scoring rules")}</span>
              <IconArrowRight size={13} className="hidden sm:inline" />
            </a>
          </div>
        </div>

        <PillTabs
          layoutId="leaderboard-category-tabs"
          label={t("榜单分类", "Categories")}
          size="sm"
          items={LEADERBOARD_CATEGORY_BOARDS.map((b) => ({
            key: b.key,
            label: locale === "en" ? b.nameEn : b.name,
            to: b.key === "overall" ? "/leaderboard" : `/leaderboard/category/${b.key}`,
            prefetchOnPress: true,
            resetScroll: true,
          }))}
          active={activeCategory}
        />

        <div className="flex flex-col gap-2 lg:flex-row lg:items-baseline lg:justify-between lg:gap-6">
          <p className="max-w-3xl text-ui-label leading-relaxed text-ink-3">
            {locale === "en" ? data.board.descriptionEn : (payload?.summary || data.board.description)}
          </p>
          {(payload?.evalScale || payload?.updatedLabel) && (
            <div className="shrink-0 text-ui-caption text-ink-4">
              {[payload?.evalScale, payload?.updatedLabel ? `${payload.updatedLabel} ${t("更新", "updated")}` : null]
                .filter(Boolean)
                .join(" · ")}
            </div>
          )}
        </div>
      </header>

      {data.empty ? (
        <section className="card p-6">
          <div className="flex items-center gap-2 text-ui-label font-semibold text-amber-ink">
            <span className="size-2 rounded-full bg-amber" aria-hidden="true" />
            <span>{t("正在等待首次榜单同步", "Waiting for initial leaderboard sync")}</span>
          </div>
          <p className="mt-2 text-ui-body-sm text-ink-3">
            {t(
              "后台任务会定期从 aihot.news 公开榜单同步最新第三方实测排名与价格。",
              "The worker syncs third-party benchmark rankings and API pricing from aihot.news.",
            )}
          </p>
        </section>
      ) : (
        <>
          <section className="card overflow-hidden">
            {/* Toolbar: desktop single-row, mobile two-row */}
            <div className="space-y-3 p-4 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-baseline gap-2.5">
                  <h2 className="text-ui-subheading font-semibold text-ink">{boardTitle}</h2>
                  <span className="num text-ui-caption text-ink-4">
                    {visibleCount} {t("个模型", "models")}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Desktop search */}
                  <div className="relative hidden lg:block lg:w-44">
                    <IconSearch size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-4" />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={t("搜索模型", "Search models")}
                      aria-label={t("搜索模型", "Search models")}
                      className="h-8 w-full rounded-full border border-line bg-bg-sunk pl-8 pr-3 text-ui-caption text-ink placeholder:text-ink-4 outline-none transition-colors focus:border-accent"
                    />
                  </div>

                  {/* Desktop multi-select toggles */}
                  <div className="hidden items-center gap-1.5 lg:flex" role="group" aria-label={t("筛选模型（可多选）", "Filter models")}>
                    <ToggleChip on={onlyDomestic} onToggle={() => setOnlyDomestic((v) => !v)}>
                      {t("国产模型", "Domestic")}
                    </ToggleChip>
                    <ToggleChip on={onlyOpen} onToggle={() => setOnlyOpen((v) => !v)}>
                      {t("开源模型", "Open weights")}
                    </ToggleChip>
                  </div>

                  {/* Mobile filter toggle button */}
                  <button
                    type="button"
                    onClick={() => setMobileFilterOpen((v) => !v)}
                    aria-expanded={mobileFilterOpen}
                    className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 text-ui-caption font-medium transition-colors lg:hidden touch:h-11 ${
                      onlyDomestic || onlyOpen || mobileFilterOpen
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-line bg-surface text-ink-2"
                    }`}
                  >
                    <IconFilter size={13} />
                    <span>{t("筛选", "Filter")}</span>
                  </button>

                  {/* Segmented view switcher: 榜单 | 价格 | 斩杀线 */}
                  <div
                    role="tablist"
                    aria-label={t("查看方式", "View mode")}
                    className="inline-flex items-center rounded-full bg-well p-0.5 ring-1 ring-line-soft"
                  >
                    {(
                      [
                        { key: "board", label: t("榜单", "Ranking") },
                        { key: "prices", label: t("价格", "Pricing") },
                        { key: "frontier", label: t("斩杀线", "Frontier") },
                      ] as const
                    ).map((tab) => {
                      const active = view === tab.key;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setView(tab.key)}
                          className={`h-7 rounded-full px-3 text-ui-caption font-medium transition-colors touch:h-10 ${
                            active
                              ? "bg-surface text-ink shadow-[var(--shadow-thumb)] ring-1 ring-line dark:bg-raised"
                              : "text-ink-3 hover:text-ink"
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Mobile second row: full-width search */}
              <div className="relative lg:hidden">
                <IconSearch size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-4" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("搜索模型", "Search models")}
                  aria-label={t("搜索模型", "Search models")}
                  className="h-11 w-full rounded-full border border-line bg-bg-sunk pl-9 pr-4 text-ui-body-sm text-ink placeholder:text-ink-4 outline-none transition-colors focus:border-accent"
                />
              </div>

              {/* Mobile sort & filter drawer */}
              {mobileFilterOpen && (
                <div className="space-y-3 rounded-card border border-line-soft bg-bg-sunk p-3.5 lg:hidden anim-fade-in">
                  <div>
                    <div className="text-ui-caption font-semibold text-ink-3">{t("筛选", "Filters")}</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <ToggleChip on={onlyDomestic} onToggle={() => setOnlyDomestic((v) => !v)}>
                        {t("国产模型", "Domestic")}
                      </ToggleChip>
                      <ToggleChip on={onlyOpen} onToggle={() => setOnlyOpen((v) => !v)}>
                        {t("开源模型", "Open weights")}
                      </ToggleChip>
                    </div>
                  </div>
                  {view === "board" && (
                    <div>
                      <div className="text-ui-caption font-semibold text-ink-3">{t("排序", "Sort by")}</div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {(
                          [
                            { key: "rank", label: t("AIHOT 评分", "AIHOT Score") },
                            { key: "releaseDate", label: t("上线日期（新的在前）", "Release date") },
                            { key: "inputCny", label: t("输入价格（便宜的在前）", "Input price") },
                            { key: "outputCny", label: t("输出价格（便宜的在前）", "Output price") },
                            { key: "cachedCny", label: t("缓存命中价（便宜的在前）", "Cached price") },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => {
                              setSortKey(opt.key);
                              setSortDir(opt.key === "releaseDate" ? "desc" : "asc");
                            }}
                            className={`rounded-full border px-3 py-1.5 text-ui-caption font-medium transition-colors touch:h-11 ${
                              sortKey === opt.key
                                ? "border-accent bg-accent-soft text-accent"
                                : "border-line bg-surface text-ink-3"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {view === "board" && (
              <LeaderboardTable
                entries={filteredBoard}
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={toggleSort}
                totalCount={rawEntries.length}
              />
            )}
            {view === "prices" && (
              <PricesTable
                entries={filteredPrices}
                sortKey={priceSortKey}
                sortDir={priceSortDir}
                onSort={togglePriceSort}
              />
            )}
            {view === "frontier" && <FrontierChart entries={filteredFrontier} />}
          </section>

          {unranked.length > 0 && (
            <section className="card overflow-hidden">
              <div className="flex items-baseline justify-between gap-2 border-b border-line-soft px-5 py-4">
                <h2 className="text-ui-body font-semibold text-ink">{t("暂不排名", "Not Yet Ranked")}</h2>
                <span className="num text-ui-caption text-ink-4">
                  {unranked.length} {t("个模型", "models")}
                </span>
              </div>
              <div className="divide-y divide-line-soft">
                {unranked.map((u, idx) => (
                  <div key={`${u.model}-u-${idx}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-ui-body-sm">
                    <div className="flex items-center gap-2.5">
                      <span className="font-semibold text-ink">{u.model}</span>
                      <span className="text-ui-caption text-ink-4">{u.provider}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="num text-ui-label font-semibold text-ink-3">
                        {u.score !== null ? u.score.toFixed(1) : "—"}
                      </span>
                      <Badge tone="neutral">
                        {u.status === zh("评测数量还不够") ? t("评测数量还不够", "Insufficient evals") : u.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {directoryByProvider.length > 0 && (
            <section className="card overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAllDirectory((v) => !v)}
                aria-expanded={showAllDirectory}
                className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-ui-body-sm font-medium text-ink transition-colors hover:bg-bg-sunk touch:min-h-11"
              >
                <span>{t("全部模型（按厂商索引）", "All Tracked Models (by Provider)")}</span>
                <IconChevronDown size={16} className={`shrink-0 text-ink-4 transition-transform ${showAllDirectory ? "rotate-180" : ""}`} />
              </button>
              {showAllDirectory && (
                <div className="grid gap-4 border-t border-line-soft p-5 sm:grid-cols-2 lg:grid-cols-3 anim-fade-in">
                  {directoryByProvider.map(([prov, items]) => (
                    <div key={prov} className="space-y-1.5">
                      <div className="text-ui-caption font-semibold text-ink">
                        {prov} <span className="num font-normal text-ink-4">({items.length})</span>
                      </div>
                      <ul className="space-y-1 text-ui-caption text-ink-3">
                        {items.map((it) => (
                          <li key={it.model} className="flex items-center justify-between gap-2">
                            {it.url ? (
                              <a
                                href={it.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="truncate hover:text-accent"
                              >
                                {it.model}
                              </a>
                            ) : (
                              <span className="truncate">{it.model}</span>
                            )}
                            <span className="num shrink-0 text-ink-4">
                              {it.score !== null ? it.score.toFixed(1) : "—"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          <section className="grid gap-4 md:grid-cols-2">
            <div className="card flex flex-col justify-between p-5">
              <div>
                <h2 className="text-ui-body font-semibold text-ink">{t("如何看这张榜", "How to Read This Leaderboard")}</h2>
                <p className="mt-2 text-ui-label leading-relaxed text-ink-3">
                  {t(
                    "AIHOT 评分把不同难度的第三方实测折算到同一把尺子上：50 分是参照模型的平均水平，每 15 分约一个标准差；分差大于 3 分时排序基本稳定。评分不是正确率，缺项既不补分也不扣分。",
                    "Scores normalize independent third-party benchmarks onto one scale: 50 is the baseline average (~15 pts per SD). Differences over 3 points are generally stable. Missing evals are neither padded nor penalized.",
                  )}
                </p>
              </div>
              <div className="mt-4">
                <a
                  href="https://aihot.news/leaderboard/rules"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-ui-caption font-semibold text-accent hover:text-accent-ink"
                >
                  <span>{t("排序怎么算", "See scoring rules")}</span>
                  <IconArrowRight size={13} />
                </a>
              </div>
            </div>

            <div className="card flex flex-col justify-between p-5">
              <div>
                <h2 className="text-ui-body font-semibold text-ink">{t("关于价格", "About Pricing")}</h2>
                <p className="mt-2 text-ui-label leading-relaxed text-ink-3">
                  {t(
                    "价格采用各厂商官方 API 每百万 Token 标价（输入、输出与缓存命中价），美元报价按汇率折算人民币。",
                    "Prices reflect official vendor API rates per 1M tokens (input, output, and cached input), converted to CNY.",
                  )}
                  {data.exchangeRate ? t(` ${data.exchangeRate}。`, ` (${data.exchangeRate})`) : ""}
                </p>
              </div>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setView("prices")}
                  className="inline-flex items-center gap-1 text-ui-caption font-semibold text-accent hover:text-accent-ink"
                >
                  <span>{t("看全部模型的 API 价格", "Compare all API prices")}</span>
                  <IconArrowRight size={13} />
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2 pt-1 text-ui-caption text-ink-4">
        <span>
          {t(
            `数据同步自 aihot.news 公开榜单 · ${SITE.name} 整理展示`,
            `Synced from aihot.news public leaderboard · Displayed by ${SITE.name}`,
          )}
        </span>
        <a
          href={`https://aihot.news${data.board.upstreamWebPath}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-accent hover:text-accent-ink"
        >
          <span>{t("在 aihot.news 查看原页", "View on aihot.news")}</span>
          <IconExternal size={12} />
        </a>
      </footer>
    </div>
  );
}
