import { useLoaderData, type LoaderFunctionArgs } from "react-router";
import { SITE } from "@aihot/site";
import { cachedPage, loadOr404 } from "@aihot/web/lib/api.server";
import { pageReuse } from "@aihot/web/lib/page-reuse";
import { breadcrumbLd, pageMeta } from "@aihot/web/lib/seo";
import { L, localeOf, translator, useT } from "@aihot/web/lib/i18n";
import { useNavigate } from "@aihot/web/lib/link";
import { IntentLink } from "@aihot/web/components/ui/IntentLink";
import { Badge } from "@aihot/web/components/ui/Badge";
import { PhoneBar } from "@aihot/web/components/shell/PhoneBar";
import type { Screen } from "@aihot/web/components/shell/screens";
import type { NbaPlayerDetailResponse, NbaPlayerView } from "../contracts.ts";
import { RecentFormBadge, formatPct } from "./shared.tsx";

export const handle: Screen = { home: "games", name: L("球员档案", "Player") };
export { pageHeaders as headers } from "@aihot/web/lib/api.server";
export const { clientLoader, shouldRevalidate } = pageReuse<typeof loader>();

export async function loader({ params, request }: LoaderFunctionArgs) {
  const upstream = new Headers();
  const id = encodeURIComponent(params.id ?? "");
  const compare = new URL(request.url).searchParams.get("compare");
  const qs = compare ? `?compare=${encodeURIComponent(compare)}` : "";
  const data = await loadOr404<NbaPlayerDetailResponse>(`/api/site/nba/players/${id}${qs}`, {
    responseHeaders: upstream,
    signal: request.signal,
  });
  return cachedPage(300, { data }, upstream);
}

export function meta({ loaderData, location }: { loaderData?: Awaited<ReturnType<typeof loader>>["data"]; location: { pathname: string } }) {
  const locale = localeOf(location.pathname);
  const t = translator(locale);
  const p = loaderData?.data.player;
  const title = p ? `${p.nameZh} (${p.nameEn})` : t("球员档案", "Player Profile");
  return pageMeta({
    locale,
    title,
    description: p
      ? t(
          `${p.nameZh} 本赛季场均 ${p.ppg ?? "-"} 分 ${p.rpg ?? "-"} 篮 ${p.apg ?? "-"} 助，含近场战绩与球星 PK 对比。`,
          `${p.nameEn} season averages (${p.ppg ?? "-"} PPG, ${p.rpg ?? "-"} RPG, ${p.apg ?? "-"} APG), recent game log, and comparison.`,
        )
      : t("NBA 球员数据与对比。", "NBA player stats and comparison."),
    path: p ? `/players/${p.slug ?? p.playerId}` : "/players",
    jsonLd: p
      ? [breadcrumbLd([{ name: SITE.name, path: "/" }, { name: L("球星", "Players"), path: "/players" }, { name: title, path: `/players/${p.slug ?? p.playerId}` }], locale)]
      : undefined,
  });
}

function CompareRow({ label, a, b, isPct = false }: { label: string; a: number | null; b: number | null; isPct?: boolean }) {
  const va = a ?? 0;
  const vb = b ?? 0;
  const max = Math.max(va, vb, 0.001);
  const wa = `${Math.round((va / max) * 100)}%`;
  const wb = `${Math.round((vb / max) * 100)}%`;
  const fmt = (v: number | null) => (v === null ? "-" : isPct ? formatPct(v) : v.toFixed(1));
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-ui-caption tabular-nums text-ink-3">
        <span className={va >= vb ? "font-bold text-ink" : ""}>{fmt(a)}</span>
        <span className="font-medium text-ink-2">{label}</span>
        <span className={vb >= va ? "font-bold text-ink" : ""}>{fmt(b)}</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="flex justify-end overflow-hidden rounded-full bg-bg-sunk h-2">
          <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: wa }} />
        </div>
        <div className="overflow-hidden rounded-full bg-bg-sunk h-2">
          <div className="h-full rounded-full bg-ink-3 transition-[width]" style={{ width: wb }} />
        </div>
      </div>
    </div>
  );
}

function CompareCard({ player, compare }: { player: NbaPlayerView; compare: NbaPlayerView }) {
  const t = useT();
  return (
    <div className="mt-4 space-y-3 border-t border-line-soft pt-4">
      <div className="flex items-center justify-between text-ui-label font-bold text-ink">
        <span>{player.nameZh}</span>
        <span className="text-ui-caption text-ink-4">VS</span>
        <span>{compare.nameZh}</span>
      </div>
      <CompareRow label={t("场均得分", "PPG")} a={player.ppg} b={compare.ppg} />
      <CompareRow label={t("场均篮板", "RPG")} a={player.rpg} b={compare.rpg} />
      <CompareRow label={t("场均助攻", "APG")} a={player.apg} b={compare.apg} />
      <CompareRow label={t("场均抢断", "SPG")} a={player.spg} b={compare.spg} />
      <CompareRow label={t("场均盖帽", "BPG")} a={player.bpg} b={compare.bpg} />
      <CompareRow label={t("投篮命中率", "FG%")} a={player.fgPct} b={compare.fgPct} isPct />
      <CompareRow label={t("三分命中率", "3P%")} a={player.tpPct} b={compare.tpPct} isPct />
    </div>
  );
}

export default function PlayerDetailPage() {
  const { data } = useLoaderData<typeof loader>();
  const t = useT();
  const navigate = useNavigate();
  const { player, recentGames, compare, candidates } = data;
  const selfKey = player.slug ?? player.playerId;

  return (
    <div className="space-y-5 pb-14">
      <PhoneBar back={{ to: "/players", label: L("球星", "Players") }} title={player.nameZh} />

      <div className="pt-2 lg:pt-0">
        <IntentLink to="/players" className="hidden text-ui-label text-ink-3 hover:text-accent lg:inline-flex">
          ← {t("返回球星榜", "Back to Players")}
        </IntentLink>
      </div>

      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 data-page-title="" className="text-ui-title-2 font-bold text-ink">
                {player.nameZh}
              </h1>
              <RecentFormBadge form={player.recentForm} />
              {player.injuryStatus && <Badge tone="amber">{player.injuryStatus}</Badge>}
            </div>
            <div className="mt-1 text-ui-body-sm text-ink-3">
              {player.nameEn}
              {player.team && (
                <>
                  {" · "}
                  <IntentLink to={`/topics/${player.team.slug}`} className="text-accent hover:text-accent-ink">
                    {player.team.nameZh}
                  </IntentLink>
                </>
              )}
              {player.position && ` · ${player.position}`}
              {player.jersey && ` · #${player.jersey}`}
              {` · ${player.season}`}
            </div>
          </div>

          {player.slug && (
            <IntentLink
              to={`/topics/${player.slug}`}
              className="rounded-control border border-line bg-bg px-3 py-1.5 text-ui-label font-medium text-ink-2 hover:text-accent"
            >
              {t("相关新闻主题 →", "News topic →")}
            </IntentLink>
          )}
        </div>

        {player.injuryNote && (
          <div className="mt-3 rounded-tile bg-bg-sunk px-3 py-2 text-ui-label text-ink-2">
            <strong className="text-ink">{t("伤病动态：", "Injury update: ")}</strong>
            {player.injuryNote}
          </div>
        )}

        <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line-soft pt-4 text-center tabular-nums sm:grid-cols-6">
          <div>
            <div className="text-ui-heading font-bold text-ink">{player.ppg?.toFixed(1) ?? "-"}</div>
            <div className="text-ui-caption text-ink-4">{t("场均得分", "PPG")}</div>
          </div>
          <div>
            <div className="text-ui-heading font-bold text-ink">{player.rpg?.toFixed(1) ?? "-"}</div>
            <div className="text-ui-caption text-ink-4">{t("场均篮板", "RPG")}</div>
          </div>
          <div>
            <div className="text-ui-heading font-bold text-ink">{player.apg?.toFixed(1) ?? "-"}</div>
            <div className="text-ui-caption text-ink-4">{t("场均助攻", "APG")}</div>
          </div>
          <div>
            <div className="text-ui-heading font-bold text-ink">{formatPct(player.fgPct)}</div>
            <div className="text-ui-caption text-ink-4">{t("投篮命中", "FG%")}</div>
          </div>
          <div>
            <div className="text-ui-heading font-bold text-ink">{formatPct(player.tpPct)}</div>
            <div className="text-ui-caption text-ink-4">{t("三分命中", "3P%")}</div>
          </div>
          <div>
            <div className="text-ui-heading font-bold text-ink">{formatPct(player.ftPct)}</div>
            <div className="text-ui-caption text-ink-4">{t("罚球命中", "FT%")}</div>
          </div>
        </div>

        {player.aiScoutSummary && (
          <div className="mt-4 rounded-tile border border-line-soft bg-bg p-3.5 text-ui-label leading-relaxed text-ink-2">
            <span className="mr-1.5 font-semibold text-accent">{t("AI 球探简评：", "AI Scout: ")}</span>
            {player.aiScoutSummary}
          </div>
        )}
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-ui-body font-bold text-ink">{t("球星 PK 对比", "Head-to-Head Compare")}</h2>
            <p className="text-ui-caption text-ink-4">{t("选择另一位球星，直观对比场均火力与效率。", "Pick another player for a side-by-side comparison.")}</p>
          </div>
          <select
            value={compare ? (compare.slug ?? compare.playerId) : ""}
            onChange={(e) => {
              const target = e.target.value;
              navigate(target ? `/players/${selfKey}?compare=${encodeURIComponent(target)}` : `/players/${selfKey}`);
            }}
            aria-label={t("选择对比球员", "Select player to compare")}
            className="h-11 rounded-control border border-line bg-bg px-3 text-ui-label text-ink focus:border-accent focus:outline-none lg:h-9 touch:h-11"
          >
            <option value="">{t("选择要 PK 的球星…", "Select a player...")}</option>
            {candidates.map((c) => (
              <option key={c.playerId} value={c.slug ?? c.playerId}>
                {c.nameZh}{c.teamAbbr ? ` (${c.teamAbbr})` : ""}{c.ppg !== null ? ` · ${c.ppg.toFixed(1)} PPG` : ""}
              </option>
            ))}
          </select>
        </div>
        {compare && <CompareCard player={player} compare={compare} />}
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-ui-body font-bold text-ink">{t("近期比赛日志", "Recent Game Log")}</h2>
        </div>
        {recentGames.length === 0 ? (
          <div className="px-4 py-6 text-ui-label text-ink-4">
            {t("暂无已录入的近场盒饭统计记录。", "No recent box score rows recorded yet.")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-ui-label tabular-nums">
              <thead className="border-b border-line-soft bg-bg-sunk text-ui-caption text-ink-3">
                <tr>
                  <th className="px-4 py-2 font-medium">{t("日期", "Date")}</th>
                  <th className="px-2 py-2 font-medium">{t("对手", "Opp")}</th>
                  <th className="px-2 py-2 font-medium">{t("赛果", "Result")}</th>
                  <th className="px-2 py-2 text-right font-medium">{t("时间", "MIN")}</th>
                  <th className="px-2 py-2 text-right font-medium">{t("得分", "PTS")}</th>
                  <th className="px-2 py-2 text-right font-medium">{t("篮板", "REB")}</th>
                  <th className="px-2 py-2 text-right font-medium">{t("助攻", "AST")}</th>
                  <th className="px-4 py-2 text-right font-medium">{t("投篮", "FG")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {recentGames.map((g) => (
                  <tr key={g.gameId} className="hover:bg-bg-sunk/60">
                    <td className="px-4 py-2.5">
                      <IntentLink to={`/games/${g.gameId}`} className="text-accent hover:text-accent-ink">
                        {g.gameDateBj}
                      </IntentLink>
                    </td>
                    <td className="px-2 py-2.5 text-ink">
                      {g.homeOrAway === "H" ? t("主", "vs") : t("客", "@")} {g.opponentNameZh}
                    </td>
                    <td className="px-2 py-2.5 text-ink-3">{g.result}</td>
                    <td className="px-2 py-2.5 text-right text-ink-3">{g.minutes ?? "-"}</td>
                    <td className="px-2 py-2.5 text-right font-bold text-ink">{g.pts}</td>
                    <td className="px-2 py-2.5 text-right text-ink-2">{g.reb}</td>
                    <td className="px-2 py-2.5 text-right text-ink-2">{g.ast}</td>
                    <td className="px-4 py-2.5 text-right text-ink-3">{g.fg ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
