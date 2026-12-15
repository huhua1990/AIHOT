import { useEffect, useRef, useState } from "react";
import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { Badge } from "@aihot/web/components/ui/Badge";
import { adminPageGet, GRAY_HEADERS } from "@aihot/web/lib/admin.server";
import { copyText } from "@aihot/web/lib/clipboard";
import { L, useT, type Phrase } from "@aihot/web/lib/i18n";
import type {
  DistributionCandidatesResponse,
  DistributionDraftView,
  DistributionKind,
  DistributionListResponse,
  DistributionStatus,
} from "../contracts.ts";

export { GRAY_HEADERS as headers };

export async function loader({ request }: LoaderFunctionArgs) {
  return adminPageGet<DistributionListResponse>(request, "/api/admin/distribution/drafts?limit=60");
}

const STATUS_LABELS: Record<DistributionStatus, Phrase> = {
  draft: L("待发布", "Draft"),
  published: L("已发布", "Published"),
  archived: L("已归档", "Archived"),
};

const KIND_LABELS: Record<DistributionKind, Phrase> = {
  daily_report: L("每日早报", "Daily Brief"),
  postgame_redblack: L("赛后红黑榜", "Postgame"),
  breaking_story: L("突发快讯", "Breaking"),
  weekly_power_rankings: L("周战力榜", "Power Rankings"),
};

const FORMAT_LABELS = {
  article: L("头条图文", "Article"),
  weitoutiao: L("微头条", "Post"),
} as const;

export default function DistributionWorkbench() {
  const t = useT();
  const initial = useLoaderData<typeof loader>();
  const [data, setData] = useState<DistributionListResponse>(initial);
  const [statusFilter, setStatusFilter] = useState<DistributionStatus>("draft");
  const [kindFilter, setKindFilter] = useState<DistributionKind | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(initial.drafts[0]?.id ?? null);

  const [titleInput, setTitleInput] = useState("");
  const [bodyInput, setBodyInput] = useState("");
  const [previewMode, setPreviewMode] = useState<"edit" | "html">("edit");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [showCandidates, setShowCandidates] = useState(false);
  const [candidates, setCandidates] = useState<DistributionCandidatesResponse | null>(null);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const previewRef = useRef<HTMLDivElement | null>(null);

  const visibleDrafts = data.drafts.filter(
    (d) => d.status === statusFilter && (kindFilter === "all" || d.kind === kindFilter),
  );
  const activeDraft: DistributionDraftView | null =
    visibleDrafts.find((d) => d.id === selectedId) ?? visibleDrafts[0] ?? null;

  useEffect(() => {
    if (activeDraft) {
      setTitleInput(activeDraft.selectedTitle);
      setBodyInput(activeDraft.bodyText);
    } else {
      setTitleInput("");
      setBodyInput("");
    }
  }, [activeDraft?.id, activeDraft?.updatedAt]);

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 2600);
  }

  async function refreshDrafts(focusId?: string) {
    const res = await fetch("/api/admin/distribution/drafts?limit=60", { credentials: "same-origin" });
    if (!res.ok) return;
    const next = (await res.json()) as DistributionListResponse;
    setData(next);
    if (focusId) setSelectedId(focusId);
  }

  async function openCandidates() {
    setShowCandidates((prev) => !prev);
    if (candidates || loadingCandidates) return;
    setLoadingCandidates(true);
    try {
      const res = await fetch("/api/admin/distribution/candidates", { credentials: "same-origin" });
      if (res.ok) setCandidates((await res.json()) as DistributionCandidatesResponse);
    } finally {
      setLoadingCandidates(false);
    }
  }

  async function handleGenerate(kind: DistributionKind, targetId?: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/distribution/generate", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, targetId }),
      });
      if (!res.ok) {
        flash(t("生成失败，请确认对应信源或赛况数据已就绪", "Generation failed; source data unavailable"));
        return;
      }
      const result = (await res.json()) as { draft: DistributionDraftView; created: boolean; queuedPolish: boolean };
      setStatusFilter(result.draft.status);
      setKindFilter("all");
      await refreshDrafts(result.draft.id);
      setShowCandidates(false);
      flash(
        result.created
          ? result.queuedPolish
            ? t("已生成草稿（后台正在润色标题与钩子）", "Draft generated (polishing in background)")
            : t("已生成草稿", "Draft generated")
          : t("已定位到已有草稿", "Selected existing draft"),
      );
    } finally {
      setBusy(false);
    }
  }

  async function savePatch(
    patch: { selectedTitle?: string; bodyText?: string; status?: DistributionStatus },
    message: string,
  ) {
    if (!activeDraft) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/distribution/drafts/${encodeURIComponent(activeDraft.id)}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        flash(t("保存失败，请重试", "Save failed, please retry"));
        return;
      }
      const updated = (await res.json()) as { draft: DistributionDraftView };
      if (patch.status) setStatusFilter(updated.draft.status);
      await refreshDrafts(updated.draft.id);
      flash(message);
    } finally {
      setBusy(false);
    }
  }

  async function copyPlain(text: string, label: string) {
    try {
      await copyText(text);
      flash(`${t("已复制", "Copied ")}${label}`);
    } catch {
      flash(t("复制失败，请手动选中复制", "Copy failed, please copy manually"));
    }
  }

  function selectRichPreview() {
    setPreviewMode("html");
    setTimeout(() => {
      if (!previewRef.current) return;
      const selection = window.getSelection();
      if (!selection) return;
      const range = document.createRange();
      range.selectNodeContents(previewRef.current);
      selection.removeAllRanges();
      selection.addRange(range);
      flash(t("已选中富文本排版，请按 Ctrl/Cmd+C 复制到头条编辑器", "Rich preview selected; press Ctrl/Cmd+C to copy"));
    }, 30);
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-ui-h2 font-semibold text-ink">{t("今日头条内容分发工作台", "Toutiao Distribution Workbench")}</h1>
          <p className="mt-1 text-ui-body-sm text-ink-3">
            {t(
              "自动聚合早报、焦点战红黑榜、突发快讯与周战力榜，一键复制文案与无版权数据卡片。",
              "Aggregates daily briefs, postgame red/black lists, breaking stories, and power rankings into copy-ready drafts and cards.",
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {notice && <Badge tone="accent">{notice}</Badge>}
          <button
            type="button"
            onClick={() => void openCandidates()}
            className="rounded-control border border-line bg-surface px-3.5 py-2 text-ui-label font-medium text-ink shadow-sm transition-colors hover:bg-bg-sunk"
          >
            {showCandidates ? t("收起手动生成", "Hide Generator") : t("手动生成草稿", "Manual Generate")}
          </button>
        </div>
      </header>

      {showCandidates && (
        <section className="card space-y-4 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-ui-body font-semibold text-ink">{t("从站内最新内容补生成草稿", "Generate Draft from Latest Site Content")}</h2>
            {loadingCandidates && <span className="text-ui-caption text-ink-4">{t("加载候选内容…", "Loading candidates...")}</span>}
          </div>
          {candidates && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <div className="text-ui-label font-medium text-ink-2">{t("固定栏目（图文长文）", "Scheduled Columns (Article)")}</div>
                <div className="flex flex-wrap gap-2">
                  {candidates.dailyReport && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleGenerate("daily_report", candidates.dailyReport!.date)}
                      className="rounded-control border border-line bg-bg px-3 py-2 text-left text-ui-caption-lg text-ink hover:border-accent"
                    >
                      <div className="font-medium">{t("每日早报", "Daily Brief")} · {candidates.dailyReport.date}</div>
                      <div className="text-ink-3">{candidates.dailyReport.hasDraft ? t("已生成（点击定位）", "Generated (open)") : t("点击生成", "Generate")}</div>
                    </button>
                  )}
                  {candidates.powerRankings && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleGenerate("weekly_power_rankings", candidates.powerRankings!.weekKey)}
                      className="rounded-control border border-line bg-bg px-3 py-2 text-left text-ui-caption-lg text-ink hover:border-accent"
                    >
                      <div className="font-medium">{t("周战力榜", "Power Rankings")} · {candidates.powerRankings.weekKey}</div>
                      <div className="text-ink-3">{candidates.powerRankings.hasDraft ? t("已生成（点击定位）", "Generated (open)") : t("点击生成", "Generate")}</div>
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-ui-label font-medium text-ink-2">{t("近期已完赛焦点战（红黑榜微头条）", "Recent Final Marquee Games (Postgame)")}</div>
                <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                  {candidates.games.length === 0 && <div className="text-ui-caption text-ink-4">{t("暂无已出赛后简报的比赛", "No postgame briefs available yet")}</div>}
                  {candidates.games.map((g) => (
                    <div key={g.gameId} className="flex items-center justify-between gap-2 rounded-control border border-line-soft px-2.5 py-1.5 text-ui-caption-lg">
                      <div className="min-w-0 truncate">
                        <span className="font-medium text-ink">{g.matchup}</span>
                        <span className="ml-1.5 text-ink-3">{g.scoreline}</span>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleGenerate("postgame_redblack", g.gameId)}
                        className="shrink-0 rounded-control px-2 py-1 text-ui-caption font-medium text-accent hover:bg-bg-sunk"
                      >
                        {g.hasDraft ? t("查看", "View") : t("生成", "Generate")}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2 md:col-span-2">
                <div className="text-ui-label font-medium text-ink-2">{t("当前热点事件（突发快讯微头条）", "Hot Stories (Breaking Post)")}</div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {candidates.stories.slice(0, 8).map((s) => (
                    <div key={s.publicId} className="flex items-center justify-between gap-2 rounded-control border border-line-soft px-2.5 py-1.5 text-ui-caption-lg">
                      <div className="min-w-0 truncate">
                        <span className="mr-1.5 text-ink-4">#{s.rank}</span>
                        <span className="font-medium text-ink">{s.title}</span>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleGenerate("breaking_story", s.publicId)}
                        className="shrink-0 rounded-control px-2 py-1 text-ui-caption font-medium text-accent hover:bg-bg-sunk"
                      >
                        {s.hasDraft ? t("查看", "View") : t("生成", "Generate")}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="flex items-center gap-1.5">
          {(["draft", "published", "archived"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-ui-label font-medium transition-colors ${
                statusFilter === st ? "bg-ink text-bg" : "text-ink-3 hover:bg-bg-sunk hover:text-ink"
              }`}
            >
              {t(STATUS_LABELS[st].zh, STATUS_LABELS[st].en)} ({data.counts.byStatus[st] ?? 0})
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setKindFilter("all")}
            className={`rounded-control px-2.5 py-1 text-ui-caption-lg ${kindFilter === "all" ? "bg-bg-sunk font-medium text-ink" : "text-ink-3 hover:text-ink"}`}
          >
            {t("全部", "All")}
          </button>
          {(Object.keys(KIND_LABELS) as DistributionKind[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter(k)}
              className={`rounded-control px-2.5 py-1 text-ui-caption-lg ${kindFilter === k ? "bg-bg-sunk font-medium text-ink" : "text-ink-3 hover:text-ink"}`}
            >
              {t(KIND_LABELS[k].zh, KIND_LABELS[k].en)}
            </button>
          ))}
        </div>
      </div>

      {visibleDrafts.length === 0 ? (
        <div className="card p-8 text-center text-ui-body text-ink-3">
          {t("当前筛选下暂无内容，可点击右上角「手动生成草稿」立即生成。", "No drafts match this filter. Click Manual Generate above to create one.")}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[330px_1fr]">
          <aside className="space-y-2">
            {visibleDrafts.map((item) => {
              const active = item.id === activeDraft?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full rounded-tile border p-3 text-left transition-colors ${
                    active
                      ? "border-accent bg-surface shadow-sm ring-1 ring-accent/30"
                      : "border-line bg-surface/60 hover:border-line-strong"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge tone={item.format === "article" ? "accent" : "amber"}>
                        {t(FORMAT_LABELS[item.format].zh, FORMAT_LABELS[item.format].en)}
                      </Badge>
                      <span className="text-ui-caption text-ink-3">
                        {t(KIND_LABELS[item.kind].zh, KIND_LABELS[item.kind].en)}
                      </span>
                    </div>
                    <span className="text-ui-caption tabular-nums text-ink-4">{item.dateBj}</span>
                  </div>
                  <div className="mt-2 line-clamp-2 text-ui-body-sm font-medium text-ink">{item.selectedTitle}</div>
                </button>
              );
            })}
          </aside>

          {activeDraft && (
            <section className="card space-y-5 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft pb-3">
                <div className="flex items-center gap-2">
                  <Badge tone={activeDraft.format === "article" ? "accent" : "amber"}>
                    {t(FORMAT_LABELS[activeDraft.format].zh, FORMAT_LABELS[activeDraft.format].en)}
                  </Badge>
                  <Badge tone="neutral">{t(KIND_LABELS[activeDraft.kind].zh, KIND_LABELS[activeDraft.kind].en)}</Badge>
                  {activeDraft.model && (
                    <span className="text-ui-caption text-ink-4">{t("润色：", "Polish: ")}{activeDraft.model}</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {activeDraft.status !== "published" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void savePatch({ status: "published" }, t("已标记为已发布", "Marked as published"))}
                      className="rounded-control bg-accent px-3 py-1.5 text-ui-label font-medium text-white hover:opacity-90"
                    >
                      {t("标记已发布", "Mark Published")}
                    </button>
                  )}
                  {activeDraft.status !== "draft" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void savePatch({ status: "draft" }, t("已移回待发布", "Moved back to draft"))}
                      className="rounded-control border border-line px-3 py-1.5 text-ui-label text-ink-2 hover:bg-bg-sunk"
                    >
                      {t("移回草稿", "Move to Draft")}
                    </button>
                  )}
                  {activeDraft.status !== "archived" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void savePatch({ status: "archived" }, t("已归档", "Archived"))}
                      className="rounded-control border border-line px-3 py-1.5 text-ui-label text-ink-3 hover:bg-bg-sunk"
                    >
                      {t("归档", "Archive")}
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-ui-label font-medium text-ink-2">{t("备选头条标题（点击切换）", "Title Candidates (click to apply)")}</div>
                <div className="flex flex-wrap gap-2">
                  {activeDraft.titleCandidates.map((cand) => (
                    <button
                      key={cand}
                      type="button"
                      onClick={() => setTitleInput(cand)}
                      className={`rounded-control border px-2.5 py-1.5 text-left text-ui-caption-lg transition-colors ${
                        titleInput === cand
                          ? "border-accent bg-accent/10 font-medium text-ink"
                          : "border-line-soft bg-bg text-ink-2 hover:border-line"
                      }`}
                    >
                      {cand}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    className="w-full rounded-control border border-line bg-bg px-3 py-2 text-ui-body-sm font-medium text-ink focus:border-accent focus:outline-none"
                    aria-label={t("当前采用标题", "Selected title")}
                  />
                  <button
                    type="button"
                    onClick={() => void copyPlain(titleInput, t("标题", "title"))}
                    className="shrink-0 rounded-control border border-line px-3 py-2 text-ui-label text-ink-2 hover:bg-bg-sunk"
                  >
                    {t("复制标题", "Copy Title")}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-ui-label font-medium text-ink-2">{t("正文内容", "Body Content")}</span>
                    <button
                      type="button"
                      onClick={() => setPreviewMode((m) => (m === "edit" ? "html" : "edit"))}
                      className="text-ui-caption text-accent hover:underline"
                    >
                      {previewMode === "edit" ? t("预览富文本排版", "Preview Rich HTML") : t("返回文本编辑", "Back to Editor")}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyPlain(bodyInput, t("纯文本（微头条）", "plain text"))}
                      className="rounded-control border border-line bg-bg px-3 py-1.5 text-ui-label font-medium text-ink hover:bg-bg-sunk"
                    >
                      {t("复制纯文本（微头条）", "Copy Plain Text")}
                    </button>
                    <button
                      type="button"
                      onClick={selectRichPreview}
                      className="rounded-control border border-accent/50 bg-accent/10 px-3 py-1.5 text-ui-label font-medium text-accent hover:bg-accent/15"
                    >
                      {t("选中富文本（头条图文）", "Select Rich Preview")}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void savePatch({ selectedTitle: titleInput, bodyText: bodyInput }, t("草稿修改已保存", "Draft saved"))
                      }
                      className="rounded-control bg-ink px-3 py-1.5 text-ui-label font-medium text-bg hover:opacity-90"
                    >
                      {t("保存修改", "Save")}
                    </button>
                  </div>
                </div>

                {previewMode === "edit" ? (
                  <textarea
                    rows={14}
                    value={bodyInput}
                    onChange={(e) => setBodyInput(e.target.value)}
                    className="w-full rounded-control border border-line bg-bg p-3 font-sans text-ui-body-sm leading-relaxed text-ink focus:border-accent focus:outline-none"
                  />
                ) : (
                  <div
                    ref={previewRef}
                    className="prose prose-sm max-w-none rounded-control border border-line bg-bg p-4 text-ink"
                    dangerouslySetInnerHTML={{ __html: activeDraft.bodyHtml }}
                  />
                )}
              </div>

              {activeDraft.cards.length > 0 && (
                <div className="space-y-3 border-t border-line-soft pt-4">
                  <div className="text-ui-label font-medium text-ink-2">
                    {t("自动生成配图（无版权数据视觉卡，不含站外网址）", "Auto-generated Visual Cards (Copyright-free, no external URLs)")}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {activeDraft.cards.map((card) => {
                      const imgUrl = `/api/admin/distribution/drafts/${encodeURIComponent(activeDraft.id)}/cards/${encodeURIComponent(card.key)}.png`;
                      return (
                        <div key={card.key} className="space-y-2 rounded-tile border border-line-soft bg-bg p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-ui-caption-lg font-medium text-ink">
                              {`${card.label} (${card.width}×${card.height})`}
                            </span>
                            <a
                              href={`${imgUrl}?download=1`}
                              download={`${activeDraft.dateBj}-${card.key}.png`}
                              className="rounded-control border border-line px-2.5 py-1 text-ui-caption font-medium text-accent hover:bg-bg-sunk"
                            >
                              {t("下载 PNG", "Download PNG")}
                            </a>
                          </div>
                          <img
                            src={imgUrl}
                            alt={card.label}
                            className="w-full rounded-control border border-line-soft bg-bg-sunk object-contain"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
