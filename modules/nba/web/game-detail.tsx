import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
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
import type { NbaGameDetailResponse, NbaPlayerBoxView } from "../contracts.ts";
import { GameStatusBadge, TeamPill, formatTipoffBj } from "./shared.tsx";

export const handle: Screen = { home: "games", name: L("比赛详情", "Game") };
export { pageHeaders as headers } from "@aihot/web/lib/api.server";
export const { clientLoader, shouldRevalidate } = pageReuse<typeof loader>();

export async function loader({ params, request }: LoaderFunctionArgs) {
  const upstream = new Headers();
  const id = encodeURIComponent(params.id ?? "");
  const data = await loadOr404<NbaGameDetailResponse>(`/api/site/nba/games/${id}`, {
    responseHeaders: upstream,
    signal: request.signal,
  });
  return cachedPage(30, { data }, upstream);
}

export function meta({ loaderData, location }: { loaderData?: Awaited<ReturnType<typeof loader>>["data"]; location: { pathname: string } }) {
  const locale = localeOf(location.pathname);
  const t = translator(locale);
  const game = loaderData?.data.game;
  const title = game
    ? `${game.awayTeam.nameZh} vs ${game.homeTeam.nameZh} · ${game.gameDateBj}`
    : t("比赛详情", "Game Detail");
  return pageMeta({
    locale,
    title,
    description: game
      ? t(
          `${game.awayTeam.nameZh} 对阵 ${game.homeTeam.nameZh}（${game.gameDateBj}），含各节比分、球员数据面板与 AI 复盘看点。`,
          `${game.awayTeam.nameEn} at ${game.homeTeam.nameEn} (${game.gameDateBj}) box score and AI game brief.`,
        )
      : t("NBA 单场比赛数据与 AI 复盘。", "NBA game box score and brief."),
    path: game ? `/games/${game.gameId}` : "/games",
    jsonLd: game
      ? [breadcrumbLd([{ name: SITE.name, path: "/" }, { name: L("赛程", "Games"), path: "/games" }, { name: title, path: `/games/${game.gameId}` }], locale)]
      : undefined,
  });
}

function BoxTable({ teamName, slug, players }: { teamName: string; slug: string; players: NbaPlayerBoxView[] }) {
  const t = useT();
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="text-ui-body font-bold text-ink">{teamName}</h2>
        <IntentLink to={`/topics/${slug}`} className="text-ui-caption font-medium text-accent hover:text-accent-ink">
          {t("球队专题 →", "Team topic →")}
        </IntentLink>
      </div>
      {players.length === 0 ? (
        <div className="px-4 py-6 text-ui-label text-ink-4">
          {t("暂无本场球员统计数据（开赛后或赛后同步更新）。", "No player box score rows synced yet.")}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-ui-label tabular-nums">
            <thead className="border-b border-line-soft bg-bg-sunk text-ui-caption text-ink-3">
              <tr>
                <th className="px-4 py-2 font-medium">{t("球员", "Player")}</th>
                <th className="px-2 py-2 text-right font-medium">{t("时间", "MIN")}</th>
                <th className="px-2 py-2 text-right font-medium">{t("得分", "PTS")}</th>
                <th className="px-2 py-2 text-right font-medium">{t("篮板", "REB")}</th>
                <th className="px-2 py-2 text-right font-medium">{t("助攻", "AST")}</th>
                <th className="px-2 py-2 text-right font-medium">{t("投篮", "FG")}</th>
                <th className="px-2 py-2 text-right font-medium">{t("三分", "3PT")}</th>
                <th className="px-4 py-2 text-right font-medium">+/-</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {players.map((p) => (
                <tr key={p.playerId} className="hover:bg-bg-sunk/60">
                  <td className="px-4 py-2.5">
                    <IntentLink to={`/players/${p.playerId}`} className="font-medium text-ink hover:text-accent">
                      {p.playerName}
                    </IntentLink>
                    {p.starter && (
                      <span className="ml-1.5 rounded-mark bg-accent-soft px-1.5 py-0.5 text-ui-caption-sm text-accent">
                        {t("首", "S")}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-right text-ink-3">{p.minutes ?? "-"}</td>
                  <td className="px-2 py-2.5 text-right font-bold text-ink">{p.pts}</td>
                  <td className="px-2 py-2.5 text-right text-ink-2">{p.reb}</td>
                  <td className="px-2 py-2.5 text-right text-ink-2">{p.ast}</td>
                  <td className="px-2 py-2.5 text-right text-ink-3">{p.fg ?? "-"}</td>
                  <td className="px-2 py-2.5 text-right text-ink-3">{p.tp ?? "-"}</td>
                  <td className="px-4 py-2.5 text-right text-ink-3">
                    {p.plusMinus === null ? "-" : p.plusMinus > 0 ? `+${p.plusMinus}` : p.plusMinus}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function GameDetailPage() {
  const { data } = useLoaderData<typeof loader>();
  const t = useT();
  const { game, awayPlayers, homePlayers } = data;
  const awayQ = game.quarterScores.away ?? [];
  const homeQ = game.quarterScores.home ?? [];
  const quarterCount = Math.max(awayQ.length, homeQ.length);
  const activeBrief = game.briefs.postgame ?? game.briefs.pregame;

  return (
    <div className="space-y-5 pb-14">
      <PhoneBar back={{ to: "/games", label: L("赛程", "Games") }} title={`${game.awayTeam.abbr} vs ${game.homeTeam.abbr}`} />

      <div className="pt-2 lg:pt-0">
        <IntentLink to="/games" className="hidden text-ui-label text-ink-3 hover:text-accent lg:inline-flex">
          ← {t("返回赛程列表", "Back to Games")}
        </IntentLink>
      </div>

      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GameStatusBadge status={game.status} period={game.period} clock={game.clock} />
            <span className="text-ui-caption tabular-nums text-ink-3">
              {game.gameDateBj} {formatTipoffBj(game.tipoffAt)}
            </span>
          </div>
          {game.venue && <span className="text-ui-caption text-ink-4">{game.venue}</span>}
        </div>

        <div className="mt-4 grid items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
          <IntentLink to={`/topics/${game.awayTeam.slug}`} className="flex items-center gap-3 hover:text-accent">
            <TeamPill team={game.awayTeam} />
            <div>
              <h1 data-page-title="" className="text-ui-heading font-bold text-ink">
                {game.awayTeam.nameZh}
              </h1>
              <div className="text-ui-caption text-ink-4">
                {game.awayTeam.wins}-{game.awayTeam.losses} ({t("客队", "Away")})
              </div>
            </div>
          </IntentLink>

          <div className="flex items-center justify-center gap-4 text-ui-title-4 font-bold tabular-nums text-ink">
            <span>{game.awayScore ?? "-"}</span>
            <span className="text-ui-body text-ink-4">:</span>
            <span>{game.homeScore ?? "-"}</span>
          </div>

          <IntentLink to={`/topics/${game.homeTeam.slug}`} className="flex items-center gap-3 hover:text-accent sm:flex-row-reverse sm:text-right">
            <TeamPill team={game.homeTeam} />
            <div>
              <div className="text-ui-heading font-bold text-ink">{game.homeTeam.nameZh}</div>
              <div className="text-ui-caption text-ink-4">
                {game.homeTeam.wins}-{game.homeTeam.losses} ({t("主队", "Home")})
              </div>
            </div>
          </IntentLink>
        </div>

        {quarterCount > 0 && (
          <div className="mt-4 overflow-x-auto border-t border-line-soft pt-3">
            <table className="w-full max-w-md text-ui-caption tabular-nums">
              <thead>
                <tr className="text-ink-4">
                  <th className="py-1 text-left font-medium">{t("球队", "Team")}</th>
                  {Array.from({ length: quarterCount }, (_, i) => (
                    <th key={i} className="px-2 py-1 text-right font-medium">
                      {i < 4 ? `Q${i + 1}` : `OT${i - 3}`}
                    </th>
                  ))}
                  <th className="px-2 py-1 text-right font-semibold text-ink">{t("总分", "T")}</th>
                </tr>
              </thead>
              <tbody className="text-ink-2">
                <tr>
                  <td className="py-1 font-semibold">{game.awayTeam.abbr}</td>
                  {Array.from({ length: quarterCount }, (_, i) => (
                    <td key={i} className="px-2 py-1 text-right">{awayQ[i] ?? "-"}</td>
                  ))}
                  <td className="px-2 py-1 text-right font-bold text-ink">{game.awayScore ?? "-"}</td>
                </tr>
                <tr>
                  <td className="py-1 font-semibold">{game.homeTeam.abbr}</td>
                  {Array.from({ length: quarterCount }, (_, i) => (
                    <td key={i} className="px-2 py-1 text-right">{homeQ[i] ?? "-"}</td>
                  ))}
                  <td className="px-2 py-1 text-right font-bold text-ink">{game.homeScore ?? "-"}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      {activeBrief ? (
        <section className="card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Badge tone="accent">{activeBrief.kind === "postgame" ? t("AI 赛后 1 分钟复盘", "AI Postgame Recap") : t("AI 赛前 3 大看点", "AI Pregame Preview")}</Badge>
            <span className="text-ui-caption text-ink-4">{activeBrief.model}</span>
          </div>
          <h2 className="text-ui-subheading font-bold text-ink">{activeBrief.headline}</h2>
          <p className="text-ui-body-sm leading-relaxed text-ink-2">{activeBrief.tldr}</p>
          {activeBrief.watchPoints.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-ui-label text-ink-2">
              {activeBrief.watchPoints.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
          {activeBrief.turningPoint && (
            <div className="rounded-tile bg-bg-sunk p-3 text-ui-label text-ink-2">
              <strong className="text-ink">{t("胜负手：", "Turning point: ")}</strong>
              {activeBrief.turningPoint}
            </div>
          )}
          {activeBrief.fanTakeaway && (
            <div className="text-ui-label text-ink-3">
              <strong className="text-ink-2">{t("球迷锐评：", "Fan takeaway: ")}</strong>
              {activeBrief.fanTakeaway}
            </div>
          )}
        </section>
      ) : (
        <section className="card">
          <EmptyState title={t("AI 赛况简报待生成", "AI brief pending")}>
            {t("基础比分与球员面板已就绪，AI 赛前看点与赛后一分钟复盘会在赛前/赛后定时任务自动生成。", "Box scores are live. AI pregame/postgame summaries are generated asynchronously by the worker.")}
          </EmptyState>
        </section>
      )}

      <div className="space-y-4">
        <BoxTable teamName={`${game.awayTeam.nameZh} (${t("客队", "Away")})`} slug={game.awayTeam.slug} players={awayPlayers} />
        <BoxTable teamName={`${game.homeTeam.nameZh} (${t("主队", "Home")})`} slug={game.homeTeam.slug} players={homePlayers} />
      </div>
    </div>
  );
}
