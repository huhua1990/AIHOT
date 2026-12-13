import { useMemo, useState } from "react";
import { Badge } from "@aihot/web/components/ui/Badge";
import { useT } from "@aihot/web/lib/i18n";
import type { LeaderboardEntry } from "../../contracts.ts";
import { ProviderLogo } from "./ProviderLogo.tsx";

const W = 760;
const H = 340;
const PAD_L = 52;
const PAD_R = 24;
const PAD_T = 24;
const PAD_B = 42;

export function FrontierChart({ entries }: { entries: readonly LeaderboardEntry[] }) {
  const t = useT();
  const [hovered, setHovered] = useState<LeaderboardEntry | null>(null);

  const points = useMemo(
    () =>
      entries
        .filter((e) => e.blendedCny !== null && e.blendedCny > 0 && e.score !== null)
        .map((e) => ({ ...e, cost: e.blendedCny!, val: e.score! })),
    [entries],
  );

  const frontier = useMemo(
    () => points.filter((p) => p.frontier).sort((a, b) => a.cost - b.cost),
    [points],
  );

  const { minLog, maxLog, minY, maxY, ticksX, ticksY } = useMemo(() => {
    const costs = points.map((p) => p.cost);
    const scores = points.map((p) => p.val);
    const loCost = costs.length ? Math.min(...costs) : 0.2;
    const hiCost = costs.length ? Math.max(...costs) : 80;
    const loLog = Math.log10(Math.max(0.05, loCost * 0.8));
    const hiLog = Math.log10(Math.max(1, hiCost * 1.25));
    const loY = scores.length ? Math.floor((Math.min(...scores) - 2) / 5) * 5 : 40;
    const hiY = scores.length ? Math.ceil((Math.max(...scores) + 2) / 5) * 5 : 80;
    const tx = [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100].filter((v) => Math.log10(v) >= loLog && Math.log10(v) <= hiLog);
    const ty: number[] = [];
    for (let y = loY; y <= hiY; y += 5) ty.push(y);
    return { minLog: loLog, maxLog: hiLog, minY: loY, maxY: hiY, ticksX: tx, ticksY: ty };
  }, [points]);

  const toX = (cost: number) => {
    const span = Math.max(0.1, maxLog - minLog);
    return PAD_L + ((Math.log10(cost) - minLog) / span) * (W - PAD_L - PAD_R);
  };
  const toY = (score: number) => {
    const span = Math.max(1, maxY - minY);
    return H - PAD_B - ((score - minY) / span) * (H - PAD_T - PAD_B);
  };

  // Step-line path across the Pareto frontier
  const stepPath = useMemo(() => {
    if (frontier.length === 0) return "";
    const parts: string[] = [`M ${toX(frontier[0]!.cost).toFixed(1)} ${toY(frontier[0]!.val).toFixed(1)}`];
    for (let i = 1; i < frontier.length; i++) {
      const currX = toX(frontier[i]!.cost).toFixed(1);
      const prevY = toY(frontier[i - 1]!.val).toFixed(1);
      const currY = toY(frontier[i]!.val).toFixed(1);
      parts.push(`L ${currX} ${prevY} L ${currX} ${currY}`);
    }
    return parts.join(" ");
  }, [frontier, minLog, maxLog, minY, maxY]);

  if (points.length === 0) {
    return (
      <div className="px-5 py-12 text-center text-ui-label text-ink-4">
        {t("暂无可用于绘制性价比斩杀线的数据", "No pricing/score data available for frontier chart")}
      </div>
    );
  }

  return (
    <div className="space-y-5 p-5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-ui-body-sm font-semibold text-ink">{t("斩杀线图", "Value Frontier Chart")}</h3>
            <p className="text-ui-caption text-ink-4">
              {t(
                "横轴为一般用量折算价（缓存命中 : 输入 : 输出 = 7 : 2 : 1，对数刻度），纵轴为 AIHOT 评分；连线上的模型为同预算最高分。",
                "X-axis: blended cost (log scale, 7:2:1 cached:input:output); Y-axis: AIHOT Score. Connected line marks the Pareto frontier.",
              )}
            </p>
          </div>
          {hovered && (
            <div className="rounded-full border border-line bg-bg-sunk px-3 py-1 text-ui-caption text-ink">
              <span className="font-semibold">{hovered.model}</span>
              {" · "}
              <span className="num text-accent">{hovered.score?.toFixed(1)}</span>
              {" · "}
              <span className="num text-ink-3">{hovered.blendedPrice}</span>
            </div>
          )}
        </div>

        <div className="mt-3 overflow-x-auto rounded-card border border-line-soft bg-surface-2 p-2">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full min-w-[540px]"
            role="img"
            aria-label={t("模型性价比斩杀线图", "Model value frontier chart")}
          >
            {ticksY.map((y) => {
              const py = toY(y);
              return (
                <g key={`y-${y}`}>
                  <line x1={PAD_L} y1={py} x2={W - PAD_R} y2={py} stroke="currentColor" className="text-line-soft" strokeWidth={1} />
                  <text x={PAD_L - 8} y={py + 4} textAnchor="end" className="fill-ink-4 text-ui-micro-7 num">
                    {y}
                  </text>
                </g>
              );
            })}

            {ticksX.map((x) => {
              const px = toX(x);
              return (
                <g key={`x-${x}`}>
                  <line x1={px} y1={PAD_T} x2={px} y2={H - PAD_B} stroke="currentColor" className="text-line-soft" strokeDasharray="3 3" strokeWidth={1} />
                  <text x={px} y={H - PAD_B + 16} textAnchor="middle" className="fill-ink-4 text-ui-micro-7 num">
                    ¥{x}
                  </text>
                </g>
              );
            })}

            <text x={W / 2} y={H - 6} textAnchor="middle" className="fill-ink-4 text-ui-micro-7">
              {t("价格（¥ / 百万 Token，对数刻度）", "Blended Price (CNY / 1M tokens, log scale)")}
            </text>

            {stepPath && (
              <path d={stepPath} fill="none" stroke="currentColor" className="text-accent" strokeWidth={2} />
            )}

            {points
              .filter((p) => !p.frontier)
              .map((p, i) => (
                <circle
                  key={`dot-${p.model}-${i}`}
                  cx={toX(p.cost)}
                  cy={toY(p.val)}
                  r={4}
                  className="cursor-pointer fill-ink-4/45 transition-colors hover:fill-ink"
                  onMouseEnter={() => setHovered(p)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <title>{`${p.model} · ${p.val.toFixed(1)} · ${p.blendedPrice ?? ""}`}</title>
                </circle>
              ))}

            {frontier.map((p, i) => {
              const cx = toX(p.cost);
              const cy = toY(p.val);
              const labelOnLeft = cx > W - 140;
              return (
                <g
                  key={`fr-${p.model}-${i}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHovered(p)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <circle cx={cx} cy={cy} r={6} className="fill-surface stroke-accent" strokeWidth={2.5} />
                  <text
                    x={labelOnLeft ? cx - 9 : cx + 9}
                    y={cy - 4}
                    textAnchor={labelOnLeft ? "end" : "start"}
                    className="fill-ink text-ui-micro-8 font-semibold"
                  >
                    {p.model}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-ui-body-sm font-semibold text-ink">{t("斩杀线", "Frontier Models")}</h3>
          <span className="text-ui-caption text-ink-4">
            {t(`${frontier.length} 个模型，从便宜到贵`, `${frontier.length} models, sorted low to high cost`)}
          </span>
        </div>

        <div className="mt-2.5 divide-y divide-line-soft rounded-card border border-line-soft bg-surface">
          {frontier.map((item, idx) => {
            const prev = idx > 0 ? frontier[idx - 1]! : null;
            const mult = prev && prev.cost > 0 ? (item.cost / prev.cost).toFixed(1) : null;
            const gain = prev ? (item.val - prev.val).toFixed(1) : null;
            return (
              <div key={`${item.model}-fl-${idx}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-3">
                  <ProviderLogo provider={item.provider} />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-ui-body-sm font-semibold text-ink">{item.model}</span>
                      <Badge tone="ok">{t("斩杀线", "Frontier")}</Badge>
                    </div>
                    <div className="text-ui-caption text-ink-4">
                      {item.provider}
                      {item.rank ? ` · #${String(item.rank).padStart(2, "0")}` : ""}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-right">
                  {mult && gain && (
                    <span className="num text-ui-caption text-ink-4">
                      {t(`价格 ×${mult}，+${gain} 分`, `${mult}x cost, +${gain} pts`)}
                    </span>
                  )}
                  <div>
                    <div className="num text-ui-body-sm font-bold text-accent">{item.val.toFixed(1)}</div>
                    <div className="num text-ui-caption text-ink-3">{item.blendedPrice}</div>
                  </div>
                </div>
              </div>
            );
          })}
          {frontier.length === 0 && (
            <div className="px-4 py-8 text-center text-ui-label text-ink-4">
              {t("当前筛选条件下的斩杀线模型为空", "No frontier models under current filters")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
