import { useEffect, useState } from "react";
import { useLoaderData, type LoaderFunctionArgs } from "react-router";
import { SITE } from "@aihot/site";
import { cachedPage, loadOr404 } from "@aihot/web/lib/api.server";
import { pageReuse } from "@aihot/web/lib/page-reuse";
import { breadcrumbLd, pageMeta } from "@aihot/web/lib/seo";
import { readJson, writeRaw } from "@aihot/web/lib/browser-storage";
import { L, localeOf, translator, useT } from "@aihot/web/lib/i18n";
import { IntentLink } from "@aihot/web/components/ui/IntentLink";
import { Badge } from "@aihot/web/components/ui/Badge";
import { EmptyState } from "@aihot/web/components/ui/Page";
import { PhoneBar } from "@aihot/web/components/shell/PhoneBar";
import type { Screen } from "@aihot/web/components/shell/screens";
import type { NbaBuzzResponse, NbaDebateView, NbaVoteResponse } from "../contracts.ts";

export const handle: Screen = { tab: "games", name: L("球迷热议", "Buzz") };
export { pageHeaders as headers } from "@aihot/web/lib/api.server";
export const { clientLoader, shouldRevalidate } = pageReuse<typeof loader>();

const VOTE_STORAGE_KEY = "courtside.nba.debate_votes.v1";

export async function loader({ request }: LoaderFunctionArgs) {
  const upstream = new Headers();
  const data = await loadOr404<NbaBuzzResponse>("/api/site/nba/buzz", {
    responseHeaders: upstream,
    signal: request.signal,
  });
  return cachedPage(60, { data }, upstream);
}

export function meta({ location }: { location: { pathname: string } }) {
  const locale = localeOf(location.pathname);
  const t = translator(locale);
  return pageMeta({
    locale,
    title: t("球迷在吵什么 · 场边热议与金句", "NBA Fan Debates & Sideline Quotes"),
    description: t(
      "每日整理 NBA 球迷社区争议焦点正反双方观点，支持匿名轻量投票站队，并收录当日场边金句。",
      "Daily NBA fan debate breakdowns with anonymous voting and memorable sideline quotes.",
    ),
    path: "/buzz",
    jsonLd: [breadcrumbLd([{ name: SITE.name, path: "/" }, { name: L("球迷热议", "Buzz"), path: "/buzz" }], locale)],
  });
}

function readVotedMap(): Record<string, "A" | "B"> {
  const raw = readJson(VOTE_STORAGE_KEY);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return raw as Record<string, "A" | "B">;
}

function DebateCard({
  debate,
  voted,
  onVoted,
}: {
  debate: NbaDebateView;
  voted: "A" | "B" | undefined;
  onVoted: (debateId: string, side: "A" | "B", res: NbaVoteResponse) => void;
}) {
  const t = useT();
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const total = debate.votesA + debate.votesB;
  const pctA = total > 0 ? Math.round((debate.votesA / total) * 100) : 50;
  const pctB = total > 0 ? 100 - pctA : 50;

  async function vote(side: "A" | "B") {
    if (submitting || voted) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/site/nba/debates/${encodeURIComponent(debate.debateId)}/vote`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ side }),
      });
      const body = (await res.json().catch(() => null)) as (NbaVoteResponse & { detail?: string }) | null;
      if (!res.ok || !body || typeof body.votesA !== "number") {
        setErrorMsg(body?.detail ?? t("投票暂不可用，请稍后再试。", "Vote unavailable right now."));
        return;
      }
      onVoted(debate.debateId, side, body);
    } catch {
      setErrorMsg(t("网络开小差了，请稍后再试。", "Network error, please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <article className="card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge tone="hot">{t("今日在吵什么", "Hot Debate")}</Badge>
          <span className="text-ui-caption tabular-nums text-ink-4">{debate.debateDate}</span>
        </div>
        {debate.relatedStoryId && (
          <IntentLink to={`/story/${debate.relatedStoryId}`} className="text-ui-caption font-medium text-accent hover:text-accent-ink">
            {t("看完整事件脉络 →", "Full story →")}
          </IntentLink>
        )}
      </div>

      <div>
        <h2 className="text-ui-heading font-bold text-ink">{debate.topicTitle}</h2>
        <p className="mt-1.5 text-ui-body-sm leading-relaxed text-ink-2">{debate.contextTldr}</p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className={`rounded-tile border p-4 ${voted === "A" ? "border-accent bg-accent-softer" : "border-line-soft bg-bg"}`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-ui-body-sm font-bold text-ink">{debate.sideALabel}</h3>
            <span className="text-ui-caption font-semibold tabular-nums text-accent">{pctA}%</span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-ui-label text-ink-2">
            {debate.sideAArgs.map((arg, i) => (
              <li key={i}>{arg}</li>
            ))}
          </ul>
          <button
            type="button"
            disabled={Boolean(voted) || submitting}
            onClick={() => void vote("A")}
            className={`mt-3 h-11 w-full rounded-control px-3 text-ui-label font-medium transition-colors lg:h-9 touch:h-11 ${
              voted === "A"
                ? "bg-accent text-accent-contrast"
                : voted
                  ? "border border-line bg-bg-sunk text-ink-4"
                  : "border border-line bg-surface text-ink hover:border-accent hover:text-accent"
            }`}
          >
            {voted === "A" ? t("已站队正方", "Voted A") : t(`支持正方 (${debate.votesA})`, `Vote A (${debate.votesA})`)}
          </button>
        </div>

        <div className={`rounded-tile border p-4 ${voted === "B" ? "border-accent bg-accent-softer" : "border-line-soft bg-bg"}`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-ui-body-sm font-bold text-ink">{debate.sideBLabel}</h3>
            <span className="text-ui-caption font-semibold tabular-nums text-ink-3">{pctB}%</span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-ui-label text-ink-2">
            {debate.sideBArgs.map((arg, i) => (
              <li key={i}>{arg}</li>
            ))}
          </ul>
          <button
            type="button"
            disabled={Boolean(voted) || submitting}
            onClick={() => void vote("B")}
            className={`mt-3 h-11 w-full rounded-control px-3 text-ui-label font-medium transition-colors lg:h-9 touch:h-11 ${
              voted === "B"
                ? "bg-accent text-accent-contrast"
                : voted
                  ? "border border-line bg-bg-sunk text-ink-4"
                  : "border border-line bg-surface text-ink hover:border-accent hover:text-accent"
            }`}
          >
            {voted === "B" ? t("已站队反方", "Voted B") : t(`支持反方 (${debate.votesB})`, `Vote B (${debate.votesB})`)}
          </button>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex h-2 overflow-hidden rounded-full bg-bg-sunk">
          <div className="h-full bg-accent transition-[width]" style={{ width: `${pctA}%` }} />
        </div>
        <div className="flex justify-between text-ui-caption tabular-nums text-ink-4">
          <span>{t(`共 ${total} 票参与`, `${total} votes`)}</span>
          {errorMsg && <span className="text-hot">{errorMsg}</span>}
        </div>
      </div>
    </article>
  );
}

export default function BuzzPage() {
  const { data } = useLoaderData<typeof loader>();
  const t = useT();
  const [debates, setDebates] = useState<NbaDebateView[]>(data.debates);
  const [votedMap, setVotedMap] = useState<Record<string, "A" | "B">>({});

  useEffect(() => {
    setDebates(data.debates);
    setVotedMap(readVotedMap());
  }, [data.debates]);

  function handleVoted(debateId: string, side: "A" | "B", res: NbaVoteResponse) {
    setDebates((prev) =>
      prev.map((d) => (d.debateId === debateId ? { ...d, votesA: res.votesA, votesB: res.votesB } : d)),
    );
    const next = { ...votedMap, [debateId]: side };
    setVotedMap(next);
    writeRaw(VOTE_STORAGE_KEY, JSON.stringify(next));
  }

  const quotes = debates.filter((d) => d.quoteText);

  return (
    <div className="space-y-6 pb-14">
      <PhoneBar title={t("球迷热议", "Fan Buzz")} />

      <div className="pt-4 lg:pt-0">
        <h1 data-page-title="" className="text-ui-title-fluid font-bold tracking-tight text-ink">
          {t("球迷热议与场边金句", "NBA Fan Buzz & Sideline Quotes")}
        </h1>
        <p className="mt-1 text-ui-body-sm text-ink-3">
          {t("免登录匿名投一票，快速看懂今天球迷圈在吵什么、谁又说了哪句神回复。", "Quick pro/con fan debates with anonymous voting plus today's best sideline quotes.")}
        </p>
      </div>

      {debates.length === 0 ? (
        <div className="card">
          <EmptyState title={t("今日辩论话题尚未出炉", "No active fan debates yet")}>
            {t("每日新闻精选整理后，会自动提炼当天最火的正反辩论与场边金句。", "Daily debates and sideline quotes are synthesized automatically after news curation.")}
          </EmptyState>
        </div>
      ) : (
        <div className="space-y-4">
          {debates.map((d) => (
            <DebateCard key={d.debateId} debate={d} voted={votedMap[d.debateId]} onVoted={handleVoted} />
          ))}
        </div>
      )}

      {quotes.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-ui-heading-sm font-bold text-ink">{t("今日场边金句", "Sideline Quotes")}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {quotes.map((q) => (
              <blockquote key={`q-${q.debateId}`} className="card p-4">
                <p className="text-ui-body-sm font-medium leading-relaxed text-ink">“{q.quoteText}”</p>
                <footer className="mt-2 text-ui-caption text-ink-4">
                  — {q.quoteAuthor ?? t("联盟人士", "League source")}
                  {q.quoteContext ? ` · ${q.quoteContext}` : ""}
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
