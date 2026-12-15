import { useState, type FormEvent } from "react";
import { useLoaderData, type LoaderFunctionArgs } from "react-router";
import { SITE } from "@aihot/site";
import { cachedPage, loadOr404 } from "@aihot/web/lib/api.server";
import { pageReuse } from "@aihot/web/lib/page-reuse";
import { breadcrumbLd, pageMeta } from "@aihot/web/lib/seo";
import { L, localeOf, translator, useT } from "@aihot/web/lib/i18n";
import { useNavigate } from "@aihot/web/lib/link";
import { IntentLink } from "@aihot/web/components/ui/IntentLink";
import { Badge } from "@aihot/web/components/ui/Badge";
import { EmptyState } from "@aihot/web/components/ui/Page";
import { PhoneBar } from "@aihot/web/components/shell/PhoneBar";
import type { Screen } from "@aihot/web/components/shell/screens";
import type { NbaPlayersResponse } from "../contracts.ts";
import { RecentFormBadge, formatPct } from "./shared.tsx";

export const handle: Screen = { tab: "games", name: L("球星", "Players") };
export { pageHeaders as headers } from "@aihot/web/lib/api.server";
export const { clientLoader, shouldRevalidate } = pageReuse<typeof loader>();

export async function loader({ request }: LoaderFunctionArgs) {
  const upstream = new Headers();
  const url = new URL(request.url);
  const sp = new URLSearchParams();
  for (const key of ["q", "team", "sort"]) {
    const val = url.searchParams.get(key)?.trim();
    if (val) sp.set(key, val);
  }
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  const data = await loadOr404<NbaPlayersResponse>(`/api/site/nba/players${qs}`, {
    responseHeaders: upstream,
    signal: request.signal,
  });
  return cachedPage(300, { data }, upstream);
}

export function meta({ location }: { location: { pathname: string } }) {
  const locale = localeOf(location.pathname);
  const t = translator(locale);
  return pageMeta({
    locale,
    title: t("NBA 球星榜与数据对比", "NBA Players & Stats Leaders"),
    description: t(
      "NBA 球星赛季场均数据榜、近期手感温度计、伤病状态与球星 PK 对比。",
      "NBA season leaders, recent hot/cold form tracker, injury status, and player comparison.",
    ),
    path: "/players",
    jsonLd: [breadcrumbLd([{ name: SITE.name, path: "/" }, { name: L("球星", "Players"), path: "/players" }], locale)],
  });
}

const SORTS: Array<{ key: NbaPlayersResponse["sort"]; label: ReturnType<typeof L> }> = [
  { key: "ppg", label: L("得分", "PTS") },
  { key: "rpg", label: L("篮板", "REB") },
  { key: "apg", label: L("助攻", "AST") },
  { key: "spg", label: L("抢断", "STL") },
  { key: "bpg", label: L("盖帽", "BLK") },
];

export default function PlayersPage() {
  const { data } = useLoaderData<typeof loader>();
  const t = useT();
  const navigate = useNavigate();
  const [q, setQ] = useState(data.query);
  const [team, setTeam] = useState(data.team);

  function go(next: { q?: string; team?: string; sort?: string }) {
    const sp = new URLSearchParams();
    const nq = (next.q ?? q).trim();
    const nteam = (next.team ?? team).trim();
    const nsort = next.sort ?? data.sort;
    if (nq) sp.set("q", nq);
    if (nteam) sp.set("team", nteam);
    if (nsort && nsort !== "ppg") sp.set("sort", nsort);
    const qs = sp.toString();
    navigate(qs ? `/players?${qs}` : "/players");
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    go({ q });
  }

  return (
    <div className="space-y-5 pb-14">
      <PhoneBar title={t("NBA 球星", "NBA Players")} />

      <div className="pt-4 lg:pt-0">
        <h1 data-page-title="" className="text-ui-title-fluid font-bold tracking-tight text-ink">
          {t("球星与数据榜", "Players & Stat Leaders")}
        </h1>
        <p className="mt-1 text-ui-body-sm text-ink-3">
          {t("点击球员可看近 10 场状态、球探速览与双人 PK 对比。", "Click any player for game logs, AI scout summary, and head-to-head comparison.")}
        </p>
      </div>

      <div className="card p-4 space-y-3">
        <form onSubmit={onSubmit} className="flex flex-wrap gap-2">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("搜索球员中文名或英文名…", "Search player name...")}
            className="h-11 min-w-[200px] flex-1 rounded-control border border-line bg-bg px-3 text-ui-label text-ink placeholder:text-ink-4 focus:border-accent focus:outline-none lg:h-9 touch:h-11"
          />
          <select
            value={team}
            onChange={(e) => {
              setTeam(e.target.value);
              go({ team: e.target.value });
            }}
            aria-label={t("按球队筛选", "Filter by team")}
            className="h-11 rounded-control border border-line bg-bg px-3 text-ui-label text-ink focus:border-accent focus:outline-none lg:h-9 touch:h-11"
          >
            <option value="">{t("全部球队", "All teams")}</option>
            {data.teams.map((tm) => (
              <option key={tm.slug} value={tm.slug}>
                {tm.nameZh} ({tm.abbr})
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="h-11 rounded-control bg-accent px-4 text-ui-label font-medium text-accent-contrast transition-colors hover:opacity-90 lg:h-9 touch:h-11"
          >
            {t("筛选", "Apply")}
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {SORTS.map((s) => {
            const active = data.sort === s.key;
            return (
              <IntentLink
                key={s.key}
                to={`/players?${new URLSearchParams({ ...(q ? { q } : {}), ...(team ? { team } : {}), ...(s.key !== "ppg" ? { sort: s.key } : {}) }).toString()}`}
                className={`inline-flex h-11 items-center rounded-full px-3.5 text-ui-label font-medium transition-colors lg:h-9 touch:h-11 ${
                  active ? "bg-accent text-accent-contrast" : "border border-line bg-bg text-ink-2 hover:text-ink"
                }`}
              >
                {t(s.label.zh, s.label.en)}
              </IntentLink>
            );
          })}
        </div>
      </div>

      {data.players.length === 0 ? (
        <div className="card">
          <EmptyState title={t("没有找到符合条件的球员", "No matching players found")}>
            {t("试试清空筛选条件，或等待球员数据同步。", "Clear filters or wait for the player stats sync.")}
          </EmptyState>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.players.map((p, idx) => (
            <IntentLink key={p.playerId} to={`/players/${p.slug ?? p.playerId}`} className="card card-hover block p-4 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-ui-caption font-semibold tabular-nums text-ink-4">#{idx + 1}</span>
                    <span className="truncate text-ui-body font-bold text-ink">{p.nameZh}</span>
                  </div>
                  <div className="mt-0.5 truncate text-ui-caption text-ink-3">
                    {p.nameEn}{p.team ? ` · ${p.team.nameZh}` : ""}{p.position ? ` · ${p.position}` : ""}
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-1">
                  <RecentFormBadge form={p.recentForm} />
                  {p.injuryStatus && <Badge tone="amber">{p.injuryStatus}</Badge>}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-4 gap-2 border-t border-line-soft pt-3 text-center tabular-nums">
                <div>
                  <div className="text-ui-heading-sm font-bold text-ink">{p.ppg?.toFixed(1) ?? "-"}</div>
                  <div className="text-ui-caption-sm text-ink-4">{t("得分", "PPG")}</div>
                </div>
                <div>
                  <div className="text-ui-heading-sm font-bold text-ink">{p.rpg?.toFixed(1) ?? "-"}</div>
                  <div className="text-ui-caption-sm text-ink-4">{t("篮板", "RPG")}</div>
                </div>
                <div>
                  <div className="text-ui-heading-sm font-bold text-ink">{p.apg?.toFixed(1) ?? "-"}</div>
                  <div className="text-ui-caption-sm text-ink-4">{t("助攻", "APG")}</div>
                </div>
                <div>
                  <div className="text-ui-heading-sm font-bold text-ink">{formatPct(p.fgPct)}</div>
                  <div className="text-ui-caption-sm text-ink-4">{t("命中率", "FG%")}</div>
                </div>
              </div>
            </IntentLink>
          ))}
        </div>
      )}
    </div>
  );
}
