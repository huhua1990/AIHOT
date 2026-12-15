import { useState } from "react";
import { useLoaderData, type LoaderFunctionArgs } from "react-router";
import { SITE } from "@aihot/site";
import { cachedPage, loadOr404 } from "@aihot/web/lib/api.server";
import { pageReuse } from "@aihot/web/lib/page-reuse";
import { breadcrumbLd, pageMeta } from "@aihot/web/lib/seo";
import { L, localeOf, translator, useT } from "@aihot/web/lib/i18n";
import { IntentLink } from "@aihot/web/components/ui/IntentLink";
import { Badge } from "@aihot/web/components/ui/Badge";
import { EmptyState } from "@aihot/web/components/ui/Page";
import { PhoneBar } from "@aihot/web/components/shell/PhoneBar";
import type { Screen } from "@aihot/web/components/shell/screens";
import type { NbaStandingsResponse, NbaTeamView } from "../contracts.ts";
import { TeamPill } from "./shared.tsx";

export const handle: Screen = { tab: "games", name: L("战绩与排行", "Standings") };
export { pageHeaders as headers } from "@aihot/web/lib/api.server";
export const { clientLoader, shouldRevalidate } = pageReuse<typeof loader>();

export async function loader({ request }: LoaderFunctionArgs) {
  const upstream = new Headers();
  const data = await loadOr404<NbaStandingsResponse>("/api/site/nba/standings", {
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
    title: t("NBA 战绩榜与 AI 战力榜", "NBA Standings & Power Rankings"),
    description: t(
      "NBA 东西部实时战绩排名（季后赛区与附加赛区分界线）及每周 AI 战力榜。",
      "NBA Eastern and Western Conference standings with playoff/play-in cutoffs and weekly AI power rankings.",
    ),
    path: "/standings",
    jsonLd: [breadcrumbLd([{ name: SITE.name, path: "/" }, { name: L("战绩榜", "Standings"), path: "/standings" }], locale)],
  });
}

function ConferenceTable({ title, teams }: { title: string; teams: NbaTeamView[] }) {
  const t = useT();
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="text-ui-body font-bold text-ink">{title}</h2>
        <div className="flex items-center gap-2 text-ui-caption-sm text-ink-4">
          <span>1-6 {t("直通季后赛", "Playoffs")}</span>
          <span>·</span>
          <span>7-10 {t("附加赛", "Play-In")}</span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-ui-label tabular-nums">
          <thead className="border-b border-line-soft bg-bg-sunk text-ui-caption text-ink-3">
            <tr>
              <th className="w-10 px-3 py-2 text-center font-medium">#</th>
              <th className="px-2 py-2 font-medium">{t("球队", "Team")}</th>
              <th className="px-2 py-2 text-right font-medium">{t("胜", "W")}</th>
              <th className="px-2 py-2 text-right font-medium">{t("负", "L")}</th>
              <th className="px-2 py-2 text-right font-medium">{t("胜率", "PCT")}</th>
              <th className="px-2 py-2 text-right font-medium">{t("胜差", "GB")}</th>
              <th className="px-2 py-2 text-right font-medium">{t("近10场", "L10")}</th>
              <th className="px-3 py-2 text-right font-medium">{t("连胜/负", "STRK")}</th>
            </tr>
          </thead>
          <tbody>
            {teams.map((team, idx) => {
              const rank = team.confRank ?? idx + 1;
              const divider = rank === 6 || rank === 10 ? "border-b-2 border-accent/40" : "border-b border-line-soft";
              return (
                <tr key={team.teamId} className={`${divider} hover:bg-bg-sunk/60`}>
                  <td className="px-3 py-2.5 text-center font-semibold text-ink-3">{rank}</td>
                  <td className="px-2 py-2.5">
                    <IntentLink to={`/topics/${team.slug}`} className="flex items-center gap-2 font-medium text-ink hover:text-accent">
                      <span className="inline-block size-2 shrink-0 rounded-full" style={{ backgroundColor: team.colorHex ?? "var(--accent)" }} />
                      <span className="truncate">{team.nameZh}</span>
                    </IntentLink>
                  </td>
                  <td className="px-2 py-2.5 text-right font-semibold text-ink">{team.wins}</td>
                  <td className="px-2 py-2.5 text-right text-ink-2">{team.losses}</td>
                  <td className="px-2 py-2.5 text-right text-ink-2">{team.winPct.toFixed(3).replace(/^0/, "")}</td>
                  <td className="px-2 py-2.5 text-right text-ink-3">{team.gamesBack ?? "-"}</td>
                  <td className="px-2 py-2.5 text-right text-ink-3">{team.last10 ?? "-"}</td>
                  <td className="px-3 py-2.5 text-right text-ink-3">{team.streak ?? "-"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function StandingsPage() {
  const { data } = useLoaderData<typeof loader>();
  const t = useT();
  const [tab, setTab] = useState<"conf" | "power">("conf");

  return (
    <div className="space-y-5 pb-14">
      <PhoneBar title={t("NBA 战绩榜", "NBA Standings")} />

      <div className="flex flex-wrap items-end justify-between gap-3 pt-4 lg:pt-0">
        <div>
          <h1 data-page-title="" className="text-ui-title-fluid font-bold tracking-tight text-ink">
            {t("战绩与 AI 战力榜", "Standings & AI Power Rankings")}
          </h1>
          <p className="mt-1 text-ui-body-sm text-ink-3">
            {data.snapshotDate
              ? t(`最新战绩快照：${data.snapshotDate}`, `Snapshot updated: ${data.snapshotDate}`)
              : t("展示 NBA 30 支球队分部排位，点击队名看球队动态与伤病。", "Click any team for latest team news, schedule, and injury status.")}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("conf")}
            className={`h-11 rounded-full px-4 text-ui-label font-medium transition-colors lg:h-9 touch:h-11 ${
              tab === "conf" ? "bg-accent text-accent-contrast" : "border border-line bg-surface text-ink-2 hover:text-ink"
            }`}
          >
            {t("东西部战绩", "Conference")}
          </button>
          <button
            type="button"
            onClick={() => setTab("power")}
            className={`h-11 rounded-full px-4 text-ui-label font-medium transition-colors lg:h-9 touch:h-11 ${
              tab === "power" ? "bg-accent text-accent-contrast" : "border border-line bg-surface text-ink-2 hover:text-ink"
            }`}
          >
            {t("AI 战力榜", "AI Power Rankings")}
          </button>
        </div>
      </div>

      {tab === "conf" ? (
        <div className="grid gap-5 xl:grid-cols-2">
          <ConferenceTable title={t("东部联盟 (East)", "Eastern Conference")} teams={data.east} />
          <ConferenceTable title={t("西部联盟 (West)", "Western Conference")} teams={data.west} />
        </div>
      ) : data.powerRankings.length === 0 ? (
        <div className="card">
          <EmptyState title={t("本周 AI 战力榜尚未生成", "No weekly AI power rankings yet")}>
            {t("可先切换查看“东西部战绩”，AI 战力榜将按周自动出榜。", "Switch to Conference Standings for live W-L records; weekly AI power rankings are generated by the worker.")}
          </EmptyState>
        </div>
      ) : (
        <div className="space-y-3">
          {data.powerRankings.map((row) => {
            const delta = row.prevRank !== null ? row.prevRank - row.rank : 0;
            return (
              <div key={row.team.teamId} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <div className="w-9 text-center text-ui-heading-lg font-bold tabular-nums text-ink">{row.rank}</div>
                  <TeamPill team={row.team} />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <IntentLink to={`/topics/${row.team.slug}`} className="text-ui-body font-bold text-ink hover:text-accent">
                        {row.team.nameZh}
                      </IntentLink>
                      <Badge tone="neutral">{row.tier}</Badge>
                      {row.mvpRank !== null && (
                        <Badge tone="amber">{t(`MVP 榜 #${row.mvpRank}`, `MVP #${row.mvpRank}`)}</Badge>
                      )}
                    </div>
                    <div className="mt-0.5 text-ui-caption text-ink-4">
                      {row.team.wins}-{row.team.losses} · {delta > 0 ? `↑${delta}` : delta < 0 ? `↓${Math.abs(delta)}` : "—"}
                    </div>
                  </div>
                </div>
                <p className="text-ui-label leading-relaxed text-ink-2 sm:ml-auto sm:max-w-xl">{row.blurbZh}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
