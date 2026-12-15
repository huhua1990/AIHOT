import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { SITE } from "@aihot/site";
import { cachedPage, loadOr404, pagePathname } from "@aihot/web/lib/api.server";
import { pageReuse } from "@aihot/web/lib/page-reuse";
import { breadcrumbLd, pageMeta } from "@aihot/web/lib/seo";
import { L, localeOf, translator, useT } from "@aihot/web/lib/i18n";
import { IntentLink } from "@aihot/web/components/ui/IntentLink";
import { Badge } from "@aihot/web/components/ui/Badge";
import { EmptyState } from "@aihot/web/components/ui/Page";
import { PhoneBar } from "@aihot/web/components/shell/PhoneBar";
import type { Screen } from "@aihot/web/components/shell/screens";
import type { NbaGameView, NbaGamesResponse } from "../contracts.ts";
import { GameStatusBadge, TeamPill, formatTipoffBj } from "./shared.tsx";

export const handle: Screen = { tab: "games", name: L("赛程", "Games") };
export { pageHeaders as headers } from "@aihot/web/lib/api.server";
export const { clientLoader, shouldRevalidate } = pageReuse<typeof loader>();

export async function loader({ request }: LoaderFunctionArgs) {
  const upstream = new Headers();
  const url = new URL(request.url);
  const date = url.searchParams.get("date");
  const qs = date ? `?date=${encodeURIComponent(date)}` : "";
  const data = await loadOr404<NbaGamesResponse>(`/api/site/nba/games${qs}`, {
    responseHeaders: upstream,
    signal: request.signal,
  });
  return cachedPage(30, { data, pathname: pagePathname(request) }, upstream);
}

export function meta({ loaderData, location }: { loaderData?: Awaited<ReturnType<typeof loader>>["data"]; location: { pathname: string } }) {
  const locale = localeOf(location.pathname);
  const t = translator(locale);
  const date = loaderData?.data.date ?? "";
  return pageMeta({
    locale,
    title: t(date ? `NBA 赛程与比分 · ${date}` : "NBA 赛程与比分", date ? `NBA Games · ${date}` : "NBA Games"),
    description: t(
      "NBA 当日赛程、实时比分、焦点战排序，以及 AI 赛前看点与赛后一分钟复盘。",
      "Daily NBA schedule, scores, marquee matchups, and AI pregame/postgame summaries.",
    ),
    path: "/games",
    jsonLd: [breadcrumbLd([{ name: SITE.name, path: "/" }, { name: L("赛程", "Games"), path: "/games" }], locale)],
  });
}

function GameCard({ game }: { game: NbaGameView }) {
  const t = useT();
  const brief = game.briefs.postgame ?? game.briefs.pregame;
  const awayWin = game.status === "final" && (game.awayScore ?? 0) > (game.homeScore ?? 0);
  const homeWin = game.status === "final" && (game.homeScore ?? 0) > (game.awayScore ?? 0);

  return (
    <IntentLink
      viewTransition
      to={`/games/${game.gameId}`}
      className="card card-hover block p-4 transition-colors"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GameStatusBadge status={game.status} period={game.period} clock={game.clock} />
          <span className="text-ui-caption tabular-nums text-ink-4">
            {formatTipoffBj(game.tipoffAt)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {game.marqueeScore >= 75 && <Badge tone="amber">{t("焦点战", "Marquee")}</Badge>}
          {game.gameScore !== null && game.gameScore >= 85 && <Badge tone="hot">{t("名局", "Thriller")}</Badge>}
        </div>
      </div>

      <div className="mt-3 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <TeamPill team={game.awayTeam} />
            <div className="min-w-0">
              <div className={`truncate text-ui-body font-semibold ${awayWin ? "text-ink" : "text-ink-2"}`}>
                {game.awayTeam.nameZh}
              </div>
              <div className="text-ui-caption text-ink-4">
                {game.awayTeam.wins}-{game.awayTeam.losses} · {t("客", "A")}
              </div>
            </div>
          </div>
          <div className={`text-ui-heading font-bold tabular-nums ${awayWin ? "text-ink" : "text-ink-3"}`}>
            {game.awayScore ?? "-"}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <TeamPill team={game.homeTeam} />
            <div className="min-w-0">
              <div className={`truncate text-ui-body font-semibold ${homeWin ? "text-ink" : "text-ink-2"}`}>
                {game.homeTeam.nameZh}
              </div>
              <div className="text-ui-caption text-ink-4">
                {game.homeTeam.wins}-{game.homeTeam.losses} · {t("主", "H")}
              </div>
            </div>
          </div>
          <div className={`text-ui-heading font-bold tabular-nums ${homeWin ? "text-ink" : "text-ink-3"}`}>
            {game.homeScore ?? "-"}
          </div>
        </div>
      </div>

      {brief ? (
        <div className="mt-3 border-t border-line-soft pt-2.5 text-ui-label text-ink-2">
          <span className="mr-1.5 font-semibold text-accent">
            {brief.kind === "postgame" ? t("赛后复盘", "Recap") : t("赛前看点", "Preview")}
          </span>
          <span className="line-clamp-2">{brief.headline}</span>
        </div>
      ) : (
        <div className="mt-3 border-t border-line-soft pt-2.5 text-ui-caption text-ink-4">
          {game.venue ? `${game.venue} · ` : ""}{t("查看对阵与数据面板", "View matchup & box score")}
        </div>
      )}
    </IntentLink>
  );
}

export default function GamesPage() {
  const { data } = useLoaderData<typeof loader>();
  const t = useT();
  const dates = data.availableDates.length ? data.availableDates : [data.date];

  return (
    <div className="pb-14">
      <PhoneBar title={t("NBA 赛程", "NBA Games")} />

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 pt-4 lg:pt-0">
        <div>
          <h1 data-page-title="" className="text-ui-title-fluid font-bold tracking-tight text-ink">
            {t("NBA 赛程与比分", "NBA Games & Scores")}
          </h1>
          <p className="mt-1 text-ui-body-sm text-ink-3">
            {t("北京时间显示，按比赛看点排序，点击进入球员数据与复盘。", "Beijing time (UTC+8), sorted by marquee matchup score.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-ui-label">
          <IntentLink to="/standings" className="rounded-control border border-line bg-surface px-3 py-1.5 text-ink-2 transition-colors hover:text-accent">
            {t("看战绩榜", "Standings")}
          </IntentLink>
          <IntentLink to="/buzz" className="rounded-control border border-line bg-surface px-3 py-1.5 text-ink-2 transition-colors hover:text-accent">
            {t("球迷辩论", "Fan Buzz")}
          </IntentLink>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {dates.slice(0, 7).map((d) => {
          const active = d === data.date;
          return (
            <IntentLink
              key={d}
              to={`/games?date=${encodeURIComponent(d)}`}
              className={`inline-flex h-11 items-center rounded-full px-3.5 text-ui-label font-medium transition-colors lg:h-9 touch:h-11 ${
                active
                  ? "bg-accent text-accent-contrast"
                  : "border border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink"
              }`}
            >
              {d === data.todayBj ? `${d} (${t("今日", "Today")})` : d}
            </IntentLink>
          );
        })}
      </div>

      {data.games.length === 0 ? (
        <div className="card">
          <EmptyState title={t("这一天暂无 NBA 赛程数据", "No NBA games recorded for this date")}>
            {t("可以切换上方日期，或等待赛程同步任务更新比赛数据。", "Try another date above, or wait for the schedule sync worker to populate games.")}
          </EmptyState>
        </div>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {data.games.map((g) => (
            <GameCard key={g.gameId} game={g} />
          ))}
        </div>
      )}
    </div>
  );
}
