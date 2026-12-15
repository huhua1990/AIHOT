import { useState } from "react";
import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import type { AdminRuns } from "@aihot/contracts/admin";
import { beijingStamp } from "@aihot/contracts/time";
import { Badge } from "@aihot/web/components/ui/Badge";
import { adminPageGet, GRAY_HEADERS } from "@aihot/web/lib/admin.server";
import { useT } from "@aihot/web/lib/i18n";

export { GRAY_HEADERS as headers };

export async function loader({ request }: LoaderFunctionArgs) {
  return adminPageGet<AdminRuns>(request, "/api/admin/distribution/runs");
}

function statusTone(status: string): "ok" | "hot" | "amber" | "neutral" {
  if (status === "ok" || status === "sent" || status === "accepted") return "ok";
  if (status === "failed" || status === "unknown") return "hot";
  if (status === "running" || status === "sending" || status === "skipped") return "amber";
  return "neutral";
}

function formatDuration(startedAt: string, finishedAt: string | null): string {
  if (!finishedAt) return "—";
  const ms = Date.parse(finishedAt) - Date.parse(startedAt);
  if (!Number.isFinite(ms) || ms < 0) return "—";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export default function AdminRunsPage() {
  const t = useT();
  const initial = useLoaderData<typeof loader>();
  const [runs, setRuns] = useState<AdminRuns>(initial);
  const [loading, setLoading] = useState(false);
  const [timelineFilter, setTimelineFilter] = useState<"all" | "failed" | "running">("all");

  async function refresh() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/distribution/runs", { credentials: "same-origin" });
      if (res.ok) setRuns((await res.json()) as AdminRuns);
    } finally {
      setLoading(false);
    }
  }

  const queueTotal = runs.queues.reduce((sum, q) => sum + q.n, 0);
  const failed24hTotal = runs.failedJobs.reduce((sum, j) => sum + j.failed, 0);
  const receiptTotal = Object.values(runs.receipts.counts).reduce((sum, n) => sum + n, 0);

  const visibleTimeline = runs.timeline.filter((row) => {
    if (timelineFilter === "failed") return row.status === "failed";
    if (timelineFilter === "running") return row.status === "running";
    return true;
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-ui-h2 font-semibold text-ink">{t("运行监控与任务日志", "Runtime Monitor & Job Logs")}</h1>
          <p className="mt-1 text-ui-body-sm text-ink-3">
            {t("查看进程心跳、定时任务执行记录、队列堆积与异常信源。", "Inspect process heartbeats, scheduled job runs, queue backlogs, and lagging sources.")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-ui-caption tabular-nums text-ink-4">
            {t("检查时间：", "Checked: ")}{beijingStamp(runs.checkedAt)}
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={() => void refresh()}
            className="rounded-control border border-line bg-surface px-3.5 py-2 text-ui-label font-medium text-ink shadow-sm transition-colors hover:bg-bg-sunk disabled:opacity-60"
          >
            {loading ? t("刷新中…", "Refreshing...") : t("刷新状态", "Refresh")}
          </button>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <div className="text-ui-caption text-ink-3">{t("队列待处理 / 进行中", "Active Queue Jobs")}</div>
          <div className="mt-1 text-ui-h2 font-semibold tabular-nums text-ink">{queueTotal}</div>
          <div className="mt-1 text-ui-caption text-ink-4">
            {t("归组待审：", "Grouping waiting: ")}{runs.grouping.waiting}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-ui-caption text-ink-3">{t("24 小时失败队列任务", "Failed Queue Jobs (24h)")}</div>
          <div className={`mt-1 text-ui-h2 font-semibold tabular-nums ${failed24hTotal > 0 ? "text-hot" : "text-ink"}`}>
            {failed24hTotal}
          </div>
          <div className="mt-1 text-ui-caption text-ink-4">
            {t("等待重试文章：", "Articles retrying: ")}{runs.retrying.count}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-ui-caption text-ink-3">{t("滞后 / 故障信源", "Lagging / Failing Sources")}</div>
          <div className={`mt-1 text-ui-h2 font-semibold tabular-nums ${runs.lagging.length > 0 ? "text-amber-ink" : "text-ink"}`}>
            {runs.lagging.length}
          </div>
          <div className="mt-1 text-ui-caption text-ink-4">
            {t("30 天失败文章组：", "Failed article groups (30d): ")}{runs.errors.length}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-ui-caption text-ink-3">{t("近 7 天付费调用回执", "Paid Receipts (7d)")}</div>
          <div className="mt-1 text-ui-h2 font-semibold tabular-nums text-ink">{receiptTotal}</div>
          <div className="mt-1 text-ui-caption text-ink-4">
            {t("待处理异常回执：", "Receipt issues: ")}{runs.receipts.issues.length}
          </div>
        </div>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="text-ui-body font-semibold text-ink">{t("进程心跳", "Process Heartbeats")}</h2>
        {runs.processes.length === 0 ? (
          <div className="text-ui-body-sm text-ink-3">{t("暂无进程心跳记录", "No process heartbeats recorded yet")}</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {runs.processes.map((p) => (
              <div key={`${p.role}-${p.pid}`} className="rounded-tile border border-line-soft bg-bg p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-ui-body-sm font-semibold text-ink">{p.role}</span>
                  <Badge tone={p.alive ? "ok" : "hot"} dot>
                    {p.alive ? t("在线", "Alive") : t("失联", "Stale")}
                  </Badge>
                </div>
                <div className="mt-2 space-y-0.5 text-ui-caption text-ink-3">
                  <div>PID: {p.pid} · {p.host}</div>
                  <div>{t("版本：", "Release: ")}{p.release}</div>
                  <div>{t("最近心跳：", "Last beat: ")}{beijingStamp(p.at)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="text-ui-body font-semibold text-ink">{t("定时任务状态汇总", "Scheduled Jobs Summary")}</h2>
        {runs.jobs.length === 0 ? (
          <div className="text-ui-body-sm text-ink-3">{t("暂无已注册的定时任务记录", "No scheduled jobs recorded yet")}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-ui-caption-lg">
              <thead>
                <tr className="border-b border-line text-ink-3">
                  <th className="py-2 pr-3 font-medium">{t("任务名", "Job")}</th>
                  <th className="py-2 pr-3 font-medium">{t("最近状态", "Latest")}</th>
                  <th className="py-2 pr-3 font-medium">{t("24h 次数 / 失败", "24h Runs / Failed")}</th>
                  <th className="py-2 pr-3 font-medium">{t("最近开始", "Started")}</th>
                  <th className="py-2 font-medium">{t("错误信息", "Error")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {runs.jobs.map((job) => (
                  <tr key={job.job}>
                    <td className="py-2 pr-3 font-mono text-ink">{job.job}</td>
                    <td className="py-2 pr-3">
                      <Badge tone={statusTone(job.status)}>{job.status}</Badge>
                    </td>
                    <td className="py-2 pr-3 tabular-nums text-ink-2">
                      {job.runs_24h} / <span className={job.failed_24h > 0 ? "font-semibold text-hot" : ""}>{job.failed_24h}</span>
                    </td>
                    <td className="py-2 pr-3 tabular-nums text-ink-3">{beijingStamp(job.started_at)}</td>
                    <td className="max-w-xs truncate py-2 text-ui-caption text-hot">{job.error ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-ui-body font-semibold text-ink">{t("最近任务执行流水（最多 80 条）", "Recent Job Execution Timeline (latest 80)")}</h2>
          <div className="flex items-center gap-1.5">
            {(["all", "failed", "running"] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setTimelineFilter(filter)}
                className={`rounded-full px-3 py-1 text-ui-caption-lg font-medium transition-colors ${
                  timelineFilter === filter ? "bg-ink text-bg" : "text-ink-3 hover:bg-bg-sunk hover:text-ink"
                }`}
              >
                {filter === "all" ? t("全部", "All") : filter === "failed" ? t("仅失败", "Failed") : t("运行中", "Running")}
              </button>
            ))}
          </div>
        </div>
        {visibleTimeline.length === 0 ? (
          <div className="text-ui-body-sm text-ink-3">{t("当前筛选下暂无执行记录", "No execution logs match this filter")}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-ui-caption-lg">
              <thead>
                <tr className="border-b border-line text-ink-3">
                  <th className="py-2 pr-3 font-medium">{t("时间", "Time")}</th>
                  <th className="py-2 pr-3 font-medium">{t("任务", "Job")}</th>
                  <th className="py-2 pr-3 font-medium">{t("状态", "Status")}</th>
                  <th className="py-2 pr-3 font-medium">{t("耗时", "Duration")}</th>
                  <th className="py-2 font-medium">{t("异常详情", "Error")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {visibleTimeline.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap py-2 pr-3 tabular-nums text-ink-3">{beijingStamp(row.started_at)}</td>
                    <td className="py-2 pr-3 font-mono text-ink">{row.job}</td>
                    <td className="py-2 pr-3">
                      <Badge tone={statusTone(row.status)}>{row.status}</Badge>
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3 tabular-nums text-ink-3">
                      {formatDuration(row.started_at, row.finished_at)}
                    </td>
                    <td className="max-w-md truncate py-2 text-ui-caption text-hot">{row.error ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {(runs.lagging.length > 0 || runs.errors.length > 0 || runs.failedJobs.length > 0 || runs.receipts.issues.length > 0) && (
        <section className="grid gap-4 lg:grid-cols-2">
          {runs.lagging.length > 0 && (
            <div className="card space-y-2.5 p-4">
              <h3 className="text-ui-body font-semibold text-ink">{t("滞后 / 报错信源", "Lagging / Failing Sources")}</h3>
              <div className="space-y-2">
                {runs.lagging.slice(0, 12).map((src) => (
                  <div key={src.id} className="rounded-control border border-line-soft bg-bg p-2.5 text-ui-caption-lg">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink">{src.name}</span>
                      <Badge tone={src.health === "failing" ? "hot" : "amber"}>
                        {src.health} ({src.fail_count})
                      </Badge>
                    </div>
                    {src.last_error && <div className="mt-1 truncate text-ui-caption text-hot">{src.last_error}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {(runs.errors.length > 0 || runs.failedJobs.length > 0 || runs.receipts.issues.length > 0) && (
            <div className="card space-y-2.5 p-4">
              <h3 className="text-ui-body font-semibold text-ink">{t("异常与积压明细", "Errors & Queue Issues")}</h3>
              <div className="space-y-2">
                {runs.failedJobs.map((j) => (
                  <div key={j.name} className="rounded-control border border-line-soft bg-bg p-2.5 text-ui-caption-lg">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-medium text-ink">{j.name}</span>
                      <Badge tone="hot">{j.failed} {t("次失败", "failed")}</Badge>
                    </div>
                    {j.last_output && <div className="mt-1 truncate text-ui-caption text-ink-3">{j.last_output}</div>}
                  </div>
                ))}
                {runs.errors.map((err) => (
                  <div key={err.error} className="rounded-control border border-line-soft bg-bg p-2.5 text-ui-caption-lg">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-hot">{err.error}</span>
                      <Badge tone="neutral">{err.n}</Badge>
                    </div>
                  </div>
                ))}
                {runs.receipts.issues.slice(0, 8).map((r) => (
                  <div key={r.id} className="rounded-control border border-line-soft bg-bg p-2.5 text-ui-caption-lg">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-ink">{r.service} · {r.purpose}</span>
                      <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                    </div>
                    {r.error && <div className="mt-1 truncate text-ui-caption text-hot">{r.error}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <footer className="rounded-tile border border-line-soft bg-bg-sunk/60 px-4 py-3 text-ui-caption text-ink-3">
        {t(
          "数据留存说明：系统每天自动清理过期日志与缓存——普通任务流水（job_runs）保留 30 天、失败任务保留 90 天；抓取记录保留 30 天；队列记录保留 24 小时～7 天；磁盘图片缓存保留 7 天（上限 4GB）。",
          "Retention policy: daily housekeeping keeps job_runs for 30 days (90 days for failures), fetch_runs for 30 days, pg-boss jobs for 24h-7d, and disk caches for 7 days (4GB cap).",
        )}
      </footer>
    </div>
  );
}
