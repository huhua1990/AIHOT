import { createHash } from "node:crypto";
import { clamp, ensurePngFile, h, nameMark, renderPng, type Node } from "@aihot/backend/media/og";
import type {
  BreakingFlashCardData,
  DailyBriefCoverCardData,
  DistributionCardSpec,
  PostgameScorecardCardData,
  PowerRankingsCardData,
} from "../contracts.ts";

export const CARD_TEMPLATE_VERSION = "dist-card-2026-12-14.1";

const INK_LIGHT = "#f3f6f7";
const INK_MUTED = "#98a9b0";
const BG_DARK = "#0c1418";
const SURFACE_DARK = "#142026";
const ACCENT_TEAL = "#2ce2e8";
const ACCENT_CORAL = "#ff6b57";
const ACCENT_AMBER = "#f0b44c";

export function cardCacheKey(spec: DistributionCardSpec): string {
  const digest = createHash("sha256")
    .update(CARD_TEMPLATE_VERSION)
    .update(JSON.stringify(spec))
    .digest("hex")
    .slice(0, 24);
  return `dist-${digest}`;
}

function footerBar(tag: string, dark = true): Node {
  const fg = dark ? "#8da0a7" : "#5a6b71";
  const border = dark ? "rgba(255,255,255,0.12)" : "rgba(14,25,27,0.12)";
  return h(
    "div",
    {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      borderTop: `1px solid ${border}`,
      paddingTop: 22,
      marginTop: 24,
    },
    [
      nameMark(26, dark ? "#e6eded" : "#0e191b", ACCENT_TEAL),
      h("div", { display: "flex", fontSize: 22, color: fg }, tag),
    ],
  );
}

function safeColor(hex: string | null, fallback: string): string {
  return hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : fallback;
}

function renderPostgameScorecard(data: PostgameScorecardCardData): Node {
  const awayColor = safeColor(data.awayTeam.colorHex, ACCENT_TEAL);
  const homeColor = safeColor(data.homeTeam.colorHex, ACCENT_AMBER);
  const awayWin = data.awayTeam.score > data.homeTeam.score;
  const homeWin = data.homeTeam.score > data.awayTeam.score;
  const quarters = Math.max(data.quarterScores.away.length, data.quarterScores.home.length);

  return h(
    "div",
    {
      width: 1080,
      height: 1350,
      display: "flex",
      flexDirection: "column",
      padding: "56px 60px 48px",
      fontFamily: "Noto Sans SC",
      backgroundColor: BG_DARK,
      backgroundImage: `radial-gradient(circle at 0% 0%, ${awayColor}26, rgba(12,20,24,0) 48%), radial-gradient(circle at 100% 0%, ${homeColor}26, rgba(12,20,24,0) 48%)`,
      color: INK_LIGHT,
    },
    [
      h("div", { display: "flex", alignItems: "center", justifyContent: "space-between" }, [
        h(
          "div",
          {
            display: "flex",
            padding: "8px 18px",
            borderRadius: 999,
            backgroundColor: "rgba(44,226,232,0.14)",
            color: ACCENT_TEAL,
            fontSize: 24,
            fontWeight: 700,
          },
          "赛后红黑榜战报",
        ),
        h("div", { display: "flex", fontSize: 24, color: INK_MUTED }, data.dateBj),
      ]),
      h(
        "div",
        { display: "flex", marginTop: 26, fontSize: 40, fontWeight: 700, lineHeight: 1.3, color: "#ffffff" },
        clamp(data.headline, 44),
      ),
      h(
        "div",
        {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginTop: 28,
          padding: "28px 34px",
          borderRadius: 24,
          backgroundColor: SURFACE_DARK,
          border: "1px solid rgba(255,255,255,0.08)",
        },
        [
          h("div", { display: "flex", flexDirection: "column", alignItems: "flex-start", width: 320 }, [
            h("div", { display: "flex", alignItems: "center" }, [
              h("div", { width: 14, height: 14, borderRadius: 999, backgroundColor: awayColor, marginRight: 12 }),
              h("div", { display: "flex", fontSize: 24, color: INK_MUTED }, `${data.awayTeam.abbr} · 客队`),
            ]),
            h("div", { display: "flex", marginTop: 8, fontSize: 34, fontWeight: 700, color: awayWin ? "#ffffff" : "#c7d3d7" }, data.awayTeam.nameZh),
          ]),
          h("div", { display: "flex", alignItems: "baseline" }, [
            h("div", { display: "flex", fontSize: 78, fontWeight: 700, color: awayWin ? ACCENT_TEAL : "#c7d3d7" }, String(data.awayTeam.score)),
            h("div", { display: "flex", fontSize: 40, color: INK_MUTED, marginLeft: 18, marginRight: 18 }, ":"),
            h("div", { display: "flex", fontSize: 78, fontWeight: 700, color: homeWin ? ACCENT_TEAL : "#c7d3d7" }, String(data.homeTeam.score)),
          ]),
          h("div", { display: "flex", flexDirection: "column", alignItems: "flex-end", width: 320 }, [
            h("div", { display: "flex", alignItems: "center" }, [
              h("div", { display: "flex", fontSize: 24, color: INK_MUTED, marginRight: 12 }, `主队 · ${data.homeTeam.abbr}`),
              h("div", { width: 14, height: 14, borderRadius: 999, backgroundColor: homeColor }),
            ]),
            h("div", { display: "flex", marginTop: 8, fontSize: 34, fontWeight: 700, color: homeWin ? "#ffffff" : "#c7d3d7" }, data.homeTeam.nameZh),
          ]),
        ],
      ),
      quarters > 0
        ? h(
            "div",
            {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 16,
              padding: "14px 26px",
              borderRadius: 14,
              backgroundColor: "rgba(255,255,255,0.04)",
              fontSize: 22,
              color: INK_MUTED,
            },
            [
              h("div", { display: "flex" }, `${data.awayTeam.abbr} ${data.quarterScores.away.join(" · ")}`),
              h("div", { display: "flex" }, "单节比分"),
              h("div", { display: "flex" }, `${data.quarterScores.home.join(" · ")} ${data.homeTeam.abbr}`),
            ],
          )
        : null,
      h("div", { display: "flex", flexDirection: "column", flex: 1, marginTop: 26 }, [
        h("div", { display: "flex", alignItems: "center", marginBottom: 14 }, [
          h("div", { width: 12, height: 12, borderRadius: 999, backgroundColor: ACCENT_CORAL, marginRight: 12 }),
          h("div", { display: "flex", fontSize: 28, fontWeight: 700, color: "#ff9b8f" }, "本场红榜"),
        ]),
        ...(data.redList.length > 0
          ? data.redList.slice(0, 3).map((item) =>
              h(
                "div",
                {
                  display: "flex",
                  flexDirection: "column",
                  padding: "16px 22px",
                  marginBottom: 12,
                  borderRadius: 16,
                  backgroundColor: "rgba(255,107,87,0.10)",
                  border: "1px solid rgba(255,107,87,0.28)",
                },
                [
                  h("div", { display: "flex", alignItems: "center", justifyContent: "space-between" }, [
                    h("div", { display: "flex", fontSize: 26, fontWeight: 700, color: "#ffffff" }, clamp(item.player, 24)),
                    h("div", { display: "flex", fontSize: 22, fontWeight: 700, color: "#ffb1a7" }, clamp(item.stats, 32)),
                  ]),
                  h("div", { display: "flex", marginTop: 6, fontSize: 22, color: "#dce4e6", lineHeight: 1.45 }, clamp(item.reason, 48)),
                ],
              ),
            )
          : [h("div", { display: "flex", fontSize: 22, color: INK_MUTED, marginBottom: 14 }, "暂无红榜人选")]),
        h("div", { display: "flex", alignItems: "center", marginTop: 14, marginBottom: 14 }, [
          h("div", { width: 12, height: 12, borderRadius: 999, backgroundColor: "#7e8f96", marginRight: 12 }),
          h("div", { display: "flex", fontSize: 28, fontWeight: 700, color: "#b7c4c9" }, "本场黑榜"),
        ]),
        ...(data.blackList.length > 0
          ? data.blackList.slice(0, 3).map((item) =>
              h(
                "div",
                {
                  display: "flex",
                  flexDirection: "column",
                  padding: "16px 22px",
                  marginBottom: 12,
                  borderRadius: 16,
                  backgroundColor: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.12)",
                },
                [
                  h("div", { display: "flex", alignItems: "center", justifyContent: "space-between" }, [
                    h("div", { display: "flex", fontSize: 26, fontWeight: 700, color: "#ffffff" }, clamp(item.player, 24)),
                    h("div", { display: "flex", fontSize: 22, fontWeight: 700, color: "#9fb0b6" }, clamp(item.stats, 32)),
                  ]),
                  h("div", { display: "flex", marginTop: 6, fontSize: 22, color: "#c1ced2", lineHeight: 1.45 }, clamp(item.reason, 48)),
                ],
              ),
            )
          : [h("div", { display: "flex", fontSize: 22, color: INK_MUTED }, "本场全员发挥在线")]),
      ]),
      footerBar("NBA 赛后复盘", true),
    ].filter(Boolean),
  );
}

function renderDailyBriefCover(data: DailyBriefCoverCardData): Node {
  return h(
    "div",
    {
      width: 1200,
      height: 900,
      display: "flex",
      flexDirection: "column",
      padding: "64px 72px 52px",
      fontFamily: "Noto Sans SC",
      backgroundColor: "#0e1a1e",
      backgroundImage: "radial-gradient(circle at 95% 10%, rgba(44,226,232,0.22), rgba(14,26,30,0) 55%), radial-gradient(circle at 5% 95%, rgba(240,180,76,0.14), rgba(14,26,30,0) 48%)",
      color: INK_LIGHT,
    },
    [
      h("div", { display: "flex", alignItems: "center", justifyContent: "space-between" }, [
        h(
          "div",
          {
            display: "flex",
            padding: "8px 20px",
            borderRadius: 999,
            backgroundColor: "rgba(44,226,232,0.14)",
            color: ACCENT_TEAL,
            fontSize: 26,
            fontWeight: 700,
          },
          "今日 NBA 早报",
        ),
        h(
          "div",
          { display: "flex", fontSize: 26, color: INK_MUTED },
          data.gameCount > 0 ? `${data.dateBj} · 已完赛 ${data.gameCount} 场` : data.dateBj,
        ),
      ]),
      h(
        "div",
        { display: "flex", marginTop: 34, fontSize: 52, fontWeight: 700, lineHeight: 1.28, color: "#ffffff" },
        clamp(data.headline, 38),
      ),
      data.lead
        ? h("div", { display: "flex", marginTop: 18, fontSize: 28, color: ACCENT_AMBER, fontWeight: 700 }, `头版聚焦：${clamp(data.lead, 34)}`)
        : null,
      h("div", { display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", marginTop: 28 }, [
        ...data.bullets.slice(0, 4).map((bullet, idx) =>
          h(
            "div",
            {
              display: "flex",
              alignItems: "center",
              padding: "18px 24px",
              marginBottom: 14,
              borderRadius: 16,
              backgroundColor: SURFACE_DARK,
              border: "1px solid rgba(255,255,255,0.08)",
            },
            [
              h(
                "div",
                {
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 38,
                  height: 38,
                  borderRadius: 999,
                  backgroundColor: "rgba(44,226,232,0.16)",
                  color: ACCENT_TEAL,
                  fontSize: 22,
                  fontWeight: 700,
                  marginRight: 18,
                },
                String(idx + 1),
              ),
              h("div", { display: "flex", fontSize: 27, color: "#eef3f4" }, clamp(bullet, 34)),
            ],
          ),
        ),
      ]),
      footerBar("3 分钟读懂今日 NBA", true),
    ].filter(Boolean),
  );
}

function renderBreakingFlashCard(data: BreakingFlashCardData): Node {
  return h(
    "div",
    {
      width: 1080,
      height: 1080,
      display: "flex",
      flexDirection: "column",
      padding: "68px 72px 54px",
      fontFamily: "Noto Sans SC",
      backgroundColor: "#141013",
      backgroundImage: "radial-gradient(circle at 100% 0%, rgba(255,107,87,0.24), rgba(20,16,19,0) 56%), radial-gradient(circle at 0% 100%, rgba(44,226,232,0.12), rgba(20,16,19,0) 48%)",
      color: INK_LIGHT,
    },
    [
      h("div", { display: "flex", alignItems: "center", justifyContent: "space-between" }, [
        h(
          "div",
          {
            display: "flex",
            padding: "10px 22px",
            borderRadius: 999,
            backgroundColor: ACCENT_CORAL,
            color: "#ffffff",
            fontSize: 26,
            fontWeight: 700,
          },
          data.kicker,
        ),
        h("div", { display: "flex", fontSize: 24, color: INK_MUTED }, data.dateBj),
      ]),
      h(
        "div",
        { display: "flex", marginTop: 48, fontSize: 58, fontWeight: 700, lineHeight: 1.28, color: "#ffffff" },
        clamp(data.headline, 44),
      ),
      h(
        "div",
        {
          display: "flex",
          flex: 1,
          flexDirection: "column",
          justifyContent: "center",
          marginTop: 32,
          padding: "32px 36px",
          borderRadius: 24,
          backgroundColor: "rgba(255,255,255,0.05)",
          border: "1px solid rgba(255,255,255,0.10)",
        },
        [
          h("div", { display: "flex", fontSize: 32, lineHeight: 1.65, color: "#e6eded" }, clamp(data.summary, 140)),
          h(
            "div",
            { display: "flex", marginTop: 26, fontSize: 24, color: ACCENT_TEAL, fontWeight: 700 },
            `多方印证：${data.sourceCount} 家独立信源跟进`,
          ),
        ],
      ),
      footerBar("场边热点速递", true),
    ],
  );
}

function deltaDisplay(rank: number, prevRank: number | null): { text: string; color: string } {
  if (prevRank === null) return { text: "NEW", color: ACCENT_AMBER };
  const diff = prevRank - rank;
  if (diff > 0) return { text: `↑${diff}`, color: "#4de2a6" };
  if (diff < 0) return { text: `↓${Math.abs(diff)}`, color: ACCENT_CORAL };
  return { text: "—", color: INK_MUTED };
}

function renderPowerRankingsCard(data: PowerRankingsCardData): Node {
  return h(
    "div",
    {
      width: 1080,
      height: 1440,
      display: "flex",
      flexDirection: "column",
      padding: "56px 60px 46px",
      fontFamily: "Noto Sans SC",
      backgroundColor: BG_DARK,
      backgroundImage: "radial-gradient(circle at 100% 0%, rgba(240,180,76,0.18), rgba(12,20,24,0) 50%), radial-gradient(circle at 0% 100%, rgba(44,226,232,0.14), rgba(12,20,24,0) 48%)",
      color: INK_LIGHT,
    },
    [
      h("div", { display: "flex", alignItems: "center", justifyContent: "space-between" }, [
        h(
          "div",
          {
            display: "flex",
            padding: "8px 18px",
            borderRadius: 999,
            backgroundColor: "rgba(240,180,76,0.16)",
            color: ACCENT_AMBER,
            fontSize: 24,
            fontWeight: 700,
          },
          "NBA 周战力榜 TOP 10",
        ),
        h("div", { display: "flex", fontSize: 24, color: INK_MUTED }, data.weekKey),
      ]),
      h(
        "div",
        { display: "flex", marginTop: 22, fontSize: 42, fontWeight: 700, lineHeight: 1.28, color: "#ffffff" },
        clamp(data.headline, 36),
      ),
      h("div", { display: "flex", flexDirection: "column", flex: 1, marginTop: 26 }, [
        ...data.rows.slice(0, 10).map((row) => {
          const delta = deltaDisplay(row.rank, row.prevRank);
          const teamColor = safeColor(row.colorHex, ACCENT_TEAL);
          return h(
            "div",
            {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "16px 24px",
              marginBottom: 12,
              borderRadius: 16,
              backgroundColor: row.rank <= 3 ? "rgba(44,226,232,0.09)" : SURFACE_DARK,
              border: row.rank <= 3 ? "1px solid rgba(44,226,232,0.28)" : "1px solid rgba(255,255,255,0.08)",
            },
            [
              h("div", { display: "flex", alignItems: "center" }, [
                h(
                  "div",
                  {
                    display: "flex",
                    width: 48,
                    fontSize: 30,
                    fontWeight: 700,
                    color: row.rank <= 3 ? ACCENT_TEAL : "#ffffff",
                  },
                  `#${row.rank}`,
                ),
                h("div", { width: 14, height: 14, borderRadius: 999, backgroundColor: teamColor, marginRight: 16 }),
                h("div", { display: "flex", fontSize: 28, fontWeight: 700, color: "#ffffff", width: 220 }, row.teamName),
                h("div", { display: "flex", fontSize: 24, color: INK_MUTED, width: 120 }, row.record),
              ]),
              h("div", { display: "flex", alignItems: "center" }, [
                h(
                  "div",
                  {
                    display: "flex",
                    padding: "4px 14px",
                    borderRadius: 999,
                    backgroundColor: "rgba(255,255,255,0.06)",
                    fontSize: 22,
                    color: "#d4dfe2",
                    marginRight: 20,
                  },
                  clamp(row.tier, 10),
                ),
                h("div", { display: "flex", width: 72, justifyContent: "flex-end", fontSize: 24, fontWeight: 700, color: delta.color }, delta.text),
              ]),
            ],
          );
        }),
      ]),
      footerBar("本周实力梯队速览", true),
    ],
  );
}

export async function renderDistributionCardTree(spec: DistributionCardSpec): Promise<Node> {
  switch (spec.template) {
    case "postgame_scorecard":
      return renderPostgameScorecard(spec.data);
    case "daily_brief_cover":
      return renderDailyBriefCover(spec.data);
    case "breaking_flash_card":
      return renderBreakingFlashCard(spec.data);
    case "power_rankings_card":
      return renderPowerRankingsCard(spec.data);
  }
}

export async function ensureDistributionCardPng(spec: DistributionCardSpec): Promise<{ file: string; relPath: string; etag: string }> {
  const etag = cardCacheKey(spec);
  const loc = await ensurePngFile(etag, { width: spec.width, height: spec.height }, () => renderDistributionCardTree(spec));
  return { ...loc, etag };
}

export async function renderDistributionCardBuffer(spec: DistributionCardSpec): Promise<Buffer> {
  const etag = cardCacheKey(spec);
  return renderPng(etag, { width: spec.width, height: spec.height }, () => renderDistributionCardTree(spec));
}
