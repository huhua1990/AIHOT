import { IntentLink } from "@aihot/web/components/ui/IntentLink";
import { Badge } from "@aihot/web/components/ui/Badge";
import { L, useT } from "@aihot/web/lib/i18n";
import type { TopicPagePart } from "@aihot/web/modules";
import type { NbaTopicPartData } from "../contracts.ts";
import { RecentFormBadge, TeamPill, formatTipoffBj } from "./shared.tsx";

function isNbaTopicData(value: unknown): value is NbaTopicPartData {
  return Boolean(value && typeof value === "object" && ("kind" in value) && ((value as { kind?: unknown }).kind === "team" || (value as { kind?: unknown }).kind === "player"));
}

function TopicNbaBlock({ data }: { data: unknown }) {
  const t = useT();
  if (!isNbaTopicData(data)) return null;

  if (data.kind === "team") {
    const { team, recentGame, injuredPlayers } = data;
    return (
      <section className="card mb-5 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <TeamPill team={team} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-ui-body font-bold text-ink">{team.nameZh}</span>
                {team.confRank !== null && (
                  <Badge tone="accent">
                    {team.conference === "East" ? t("东部", "East") : t("西部", "West")} #{team.confRank}
                  </Badge>
                )}
              </div>
              <div className="mt-0.5 text-ui-caption tabular-nums text-ink-3">
                {team.wins}-{team.losses}
                {team.last10 ? ` · ${t("近10场", "L10")} ${team.last10}` : ""}
                {team.streak ? ` · ${team.streak}` : ""}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-ui-caption">
            <IntentLink to="/standings" className="rounded-control border border-line bg-bg px-2.5 py-1 text-ink-2 hover:text-accent">
              {t("战绩榜", "Standings")}
            </IntentLink>
            <IntentLink to="/games" className="rounded-control border border-line bg-bg px-2.5 py-1 text-ink-2 hover:text-accent">
              {t("看赛程", "Schedule")}
            </IntentLink>
          </div>
        </div>

        {recentGame && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2.5 text-ui-label">
            <span className="text-ink-2">
              {t("最近比赛：", "Latest matchup: ")}
              <strong className="text-ink">
                {recentGame.isHome ? t("主场 vs", "vs") : t("客场 @", "@")} {recentGame.opponentNameZh}
              </strong>
              {recentGame.scoreLine ? ` (${recentGame.scoreLine})` : ` · ${recentGame.gameDateBj} ${formatTipoffBj(recentGame.tipoffAt)}`}
            </span>
            <IntentLink to={`/games/${recentGame.gameId}`} className="text-accent hover:text-accent-ink">
              {t("比赛面板 →", "Box score →")}
            </IntentLink>
          </div>
        )}

        {injuredPlayers.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line-soft pt-2.5 text-ui-caption text-ink-3">
            <span className="font-semibold text-ink-2">{t("伤病关注：", "Injuries:")}</span>
            {injuredPlayers.map((p) => (
              <IntentLink key={p.playerId} to={`/players/${p.playerId}`} className="rounded-full bg-bg-sunk px-2 py-0.5 hover:text-accent">
                {p.nameZh} ({p.injuryStatus})
              </IntentLink>
            ))}
          </div>
        )}
      </section>
    );
  }

  const { player, recentGames } = data;
  return (
    <section className="card mb-5 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-ui-body font-bold text-ink">{player.nameZh}</span>
            <RecentFormBadge form={player.recentForm} />
            {player.injuryStatus && <Badge tone="amber">{player.injuryStatus}</Badge>}
          </div>
          <div className="mt-0.5 text-ui-caption tabular-nums text-ink-3">
            {player.team ? `${player.team.nameZh} · ` : ""}
            {t(`场均 ${player.ppg?.toFixed(1) ?? "-"} 分 ${player.rpg?.toFixed(1) ?? "-"} 篮 ${player.apg?.toFixed(1) ?? "-"} 助`, `${player.ppg?.toFixed(1) ?? "-"} PPG · ${player.rpg?.toFixed(1) ?? "-"} RPG · ${player.apg?.toFixed(1) ?? "-"} APG`)}
          </div>
        </div>
        <IntentLink to={`/players/${player.slug ?? player.playerId}`} className="rounded-control border border-line bg-bg px-2.5 py-1 text-ui-caption font-medium text-accent hover:text-accent-ink">
          {t("球员档案与 PK →", "Stats & Compare →")}
        </IntentLink>
      </div>

      {recentGames.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t border-line-soft pt-2.5 text-ui-caption tabular-nums text-ink-3">
          <span className="font-semibold text-ink-2">{t("近战表现：", "Recent:")}</span>
          {recentGames.map((g) => (
            <IntentLink key={g.gameId} to={`/games/${g.gameId}`} className="rounded-full bg-bg-sunk px-2 py-0.5 hover:text-accent">
              vs {g.opponentAbbr} {g.pts}/{g.reb}/{g.ast}
            </IntentLink>
          ))}
        </div>
      )}
    </section>
  );
}

const topicNbaPart: TopicPagePart = {
  name: L("球队与球员即时数据", "Live Team & Player Stats"),
  shows: (data) => isNbaTopicData(data),
  Block: TopicNbaBlock,
  entries: (data) => {
    if (!isNbaTopicData(data)) return [];
    if (data.kind === "team" && data.recentGame) {
      return [{ title: `${data.team.nameZh} ${data.recentGame.opponentAbbr}`, href: `/games/${data.recentGame.gameId}` }];
    }
    if (data.kind === "player") {
      return [{ title: data.player.nameZh, href: `/players/${data.player.slug ?? data.player.playerId}` }];
    }
    return [];
  },
  news: () => [],
};

export default topicNbaPart;
