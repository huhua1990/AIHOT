export type ResetProductKey = "codex" | "antigravity" | "claude" | "grok-bot";

export interface ResetProductMeta {
  key: ResetProductKey;
  /** Web page path without leading slash, e.g. "codex-reset". */
  pagePath: `${ResetProductKey}-reset`;
  /** Public v1 API slug, e.g. "codex-resets". */
  apiSlug: `${ResetProductKey}-resets`;
  /** MCP tool suffix, e.g. "get_codex_resets". */
  mcpTool: string;
  name: string;
  nameEn: string;
  /** Short badge/subtitle in Chinese. */
  subtitle: string;
  subtitleEn: string;
  /** SEO title prefix (passed to pageMeta without site suffix). */
  seoTitle: string;
  seoTitleEn: string;
  seoDescription: string;
  seoDescriptionEn: string;
  /** Source accounts watched upstream. */
  sourcesLabel: string;
  sourcesLabelEn: string;
  /** Habitual confirmation window description for the rules accordion. */
  habitNote: string;
  habitNoteEn: string;
}

export const RESET_PRODUCTS: readonly ResetProductMeta[] = [
  {
    key: "codex",
    pagePath: "codex-reset",
    apiSlug: "codex-resets",
    mcpTool: "get_codex_resets",
    name: "Codex",
    nameEn: "Codex",
    subtitle: "盯着 OpenAI 的 Tibo 和 Andrew 公布的 Codex 额度重置和重置卡发放：什么时候生效、谁能用上、原话怎么说",
    subtitleEn: "Tracking public X posts from OpenAI's Tibo and Andrew on Codex quota resets and reset cards: effective time, eligibility, and original wording.",
    seoTitle: "Codex 额度重置监控（Tibo 重置）：今天重置了吗、几点生效",
    seoTitleEn: "Codex Quota Reset Monitor: Today's Reset Status & Schedule",
    seoDescription: "跟踪 OpenAI 的 Tibo 和 Andrew 公布的 Codex 额度重置与重置卡发放，自动换算北京时间并提供历史月历与双语原帖。",
    seoDescriptionEn: "Tracks Codex quota resets and reset card drops announced by OpenAI's Tibo and Andrew, converted to Beijing Time (GMT+8) with a monthly history calendar.",
    sourcesLabel: "Tibo (@thsottiaux) 与 Andrew (@ajambrosino)",
    sourcesLabelEn: "Tibo (@thsottiaux) and Andrew (@ajambrosino)",
    habitNote: "没写明具体时间时，参考历史确认贴常见发布时段（太平洋时间 16:30–21:30，对应北京时间次日 08:30–13:30，夏令时顺延或提前 1 小时）给出推算窗口。",
    habitNoteEn: "When no exact time is given, an estimated window is inferred from historical confirmations (typically 16:30–21:30 PT / 08:30–13:30 GMT+8 the next day).",
  },
  {
    key: "antigravity",
    pagePath: "antigravity-reset",
    apiSlug: "antigravity-resets",
    mcpTool: "get_antigravity_resets",
    name: "Antigravity",
    nameEn: "Antigravity",
    subtitle: "跟踪 Antigravity 官方与团队成员发布的额度重置通知：什么时候生效、适用范围、原话怎么说",
    subtitleEn: "Tracking official Antigravity quota reset announcements: effective time, scope, and original wording.",
    seoTitle: "Antigravity 额度重置监控：今天重置了吗、几点生效",
    seoTitleEn: "Antigravity Quota Reset Monitor: Today's Reset Status & Schedule",
    seoDescription: "跟踪 Antigravity 额度重置公告与历史记录，换算北京时间并提供月历查询与原帖对照。",
    seoDescriptionEn: "Tracks Antigravity quota reset announcements and history, converted to Beijing Time (GMT+8) with a monthly calendar.",
    sourcesLabel: "Antigravity 官方与团队账号",
    sourcesLabelEn: "Official Antigravity and team accounts",
    habitNote: "当原帖未给出明确生效时刻时，参考过往重置确认帖的常见时段给出推算窗口，并在确认帖发布后自动更新为已核实。",
    habitNoteEn: "When no exact time is stated, an estimated window is derived from past confirmations and updated once confirmed.",
  },
  {
    key: "claude",
    pagePath: "claude-reset",
    apiSlug: "claude-resets",
    mcpTool: "get_claude_resets",
    name: "Claude",
    nameEn: "Claude",
    subtitle: "跟踪 Claude / Anthropic 团队成员公布的额度重置与补偿额度发放：什么时候生效、适用范围、原话怎么说",
    subtitleEn: "Tracking Claude / Anthropic quota resets and bonus credit drops: effective time, eligibility, and original wording.",
    seoTitle: "Claude 额度重置监控：今天重置了吗、几点生效",
    seoTitleEn: "Claude Quota Reset Monitor: Today's Reset Status & Schedule",
    seoDescription: "跟踪 Claude 额度重置与补偿额度发放公告，换算北京时间并提供月历查询与双语原帖。",
    seoDescriptionEn: "Tracks Claude quota resets and credit drops, converted to Beijing Time (GMT+8) with a monthly calendar.",
    sourcesLabel: "Claude / Anthropic 相关公开账号",
    sourcesLabelEn: "Claude / Anthropic public team accounts",
    habitNote: "当公告未写明具体到账时刻时，参考历史确认发布时段给出推算范围，实际到账以官方后续确认或账号内额度为准。",
    habitNoteEn: "When no exact time is specified, an estimated window is inferred from historical releases until confirmed.",
  },
  {
    key: "grok-bot",
    pagePath: "grok-bot-reset",
    apiSlug: "grok-bot-resets",
    mcpTool: "get_grok_bot_resets",
    name: "Grok Bot",
    nameEn: "Grok Bot",
    subtitle: "跟踪 Grok Bot 公开公布的额度重置与用量恢复通知：什么时候生效、适用范围、原话怎么说",
    subtitleEn: "Tracking public Grok Bot quota reset and limit refresh notices: effective time, scope, and original wording.",
    seoTitle: "Grok Bot 额度重置监控：今天重置了吗、几点生效",
    seoTitleEn: "Grok Bot Quota Reset Monitor: Today's Reset Status & Schedule",
    seoDescription: "跟踪 Grok Bot 额度重置通知与历史记录，换算北京时间并提供月历查询与原帖对照。",
    seoDescriptionEn: "Tracks Grok Bot quota reset notices and history, converted to Beijing Time (GMT+8) with a monthly calendar.",
    sourcesLabel: "Grok Bot 相关公开账号",
    sourcesLabelEn: "Grok Bot public team accounts",
    habitNote: "仅依据公开可核实的原帖记录重置与恢复通知，不预测尚未宣布的下一次重置。",
    habitNoteEn: "Records only publicly verifiable announcements; unannounced future resets are never predicted.",
  },
] as const;

export const RESET_PRODUCT_MAP: Readonly<Record<ResetProductKey, ResetProductMeta>> = {
  codex: RESET_PRODUCTS[0],
  antigravity: RESET_PRODUCTS[1],
  claude: RESET_PRODUCTS[2],
  "grok-bot": RESET_PRODUCTS[3],
};

export function productByPagePath(slug: string): ResetProductMeta | null {
  const clean = slug.replace(/^\/+|\/+$/g, "");
  return RESET_PRODUCTS.find((p) => p.pagePath === clean) ?? null;
}

export function productByApiSlug(slug: string): ResetProductMeta | null {
  const clean = slug.replace(/^\/+|\/+$/g, "");
  return RESET_PRODUCTS.find((p) => p.apiSlug === clean) ?? null;
}

export interface UpstreamContextPost {
  id: string;
  author: string;
  relation: string;
  text: string;
  originalText: string;
  url: string;
}

export interface UpstreamResetPost {
  id: string;
  author: string;
  publishedAt: string;
  stage: string;
  text: string;
  originalText: string;
  fullText?: string | null;
  fullOriginalText?: string | null;
  context?: UpstreamContextPost[];
  url: string;
}

export interface UpstreamPresentation {
  status: string;
  scopeKnown?: boolean;
  scopeLabel?: string | null;
  kindExplicit?: boolean;
  timeInferred?: boolean;
  audienceZh?: string | null;
  productsZh?: string | null;
}

export interface UpstreamWindow {
  precision?: string;
  from: string;
  through: string;
  basis?: string;
  label: string;
  reason?: string;
}

export interface UpstreamResetEvent {
  id: string;
  type: string;
  label: string;
  displayLabel: string;
  presentation?: UpstreamPresentation;
  estimate?: UpstreamWindow | null;
  status: string;
  title: string;
  scope: string;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
  occurredOn: string | null;
  confirmationBasis: string | null;
  schedule: UpstreamWindow | null;
  posts: UpstreamResetPost[];
  url: string;
}

export interface UpstreamResetActivity {
  id: string;
  author: string;
  publishedAt: string;
  eventIds: string[];
  kind: string;
  text: string;
  originalText: string;
  context?: UpstreamContextPost[];
  statusChanged: boolean;
  action: string | null;
  url: string;
}

export interface UpstreamMonitorInfo {
  status: string;
  lastAttemptAt: string | null;
  lastCollectedAt: string | null;
  lastVerifiedAt: string | null;
  heldWindowCount?: number;
  pendingCount?: number;
  reviewCount?: number;
}

export interface UpstreamResetPayload {
  schemaVersion: number;
  timezone: string;
  today: string;
  checkedAt: string;
  historyFrom: string;
  count: number;
  events: UpstreamResetEvent[];
  activities: UpstreamResetActivity[];
  monitor: UpstreamMonitorInfo;
  outage: unknown;
}

export type ResetSemanticKind = "quota_reset" | "reset_card" | "estimated";

export interface ResetPostView {
  id: string;
  author: string;
  publishedAt: string;
  stage: string;
  stageEn: string;
  textZh: string;
  textEn: string;
  fullTextZh: string | null;
  fullTextEn: string | null;
  context: Array<{
    id: string;
    author: string;
    relation: string;
    textZh: string;
    textEn: string;
    url: string;
  }>;
  url: string;
}

export interface ResetEventView {
  id: string;
  date: string;
  type: "direct_reset" | "reset_credit";
  semanticKind: ResetSemanticKind;
  confirmed: boolean;
  pending: boolean;
  labelZh: string;
  labelEn: string;
  badgeTextZh: string;
  badgeTextEn: string;
  titleZh: string;
  titleEn: string;
  scopeZh: string | null;
  scopeEn: string | null;
  scheduleLabelZh: string | null;
  scheduleLabelEn: string | null;
  reasonZh: string | null;
  reasonEn: string | null;
  confirmedAt: string | null;
  createdAt: string;
  primaryPost: ResetPostView | null;
  relatedPosts: ResetPostView[];
  url: string;
}

export interface CalendarBadgeView {
  kind: ResetSemanticKind;
  labelZh: string;
  labelEn: string;
}

export interface CalendarDayView {
  date: string;
  badges: CalendarBadgeView[];
}

export interface ResetActivityView {
  id: string;
  author: string;
  publishedAt: string;
  textZh: string;
  textEn: string;
  url: string;
}

export interface ResetMonitorStatusView {
  healthy: boolean;
  stale: boolean;
  lastAttemptAt: string | null;
  lastCollectedAt: string | null;
  lastVerifiedAt: string | null;
  localLastAttemptAt: string | null;
  localLastSuccessAt: string | null;
  consecutiveFailures: number;
}

export interface ResetPageResponse {
  empty: boolean;
  product: ResetProductMeta;
  today: string;
  checkedAt: string | null;
  pendingEvents: ResetEventView[];
  latestEvent: ResetEventView | null;
  stats90d: {
    quotaResetCount: number;
    resetCardCount: number;
    typicalIntervalDays: number | null;
    lastQuotaResetDate: string | null;
  };
  calendarDays: CalendarDayView[];
  mostRecentDate: string | null;
  latestActivity: ResetActivityView | null;
  monitor: ResetMonitorStatusView;
  outage: unknown;
}

export interface ResetDayResponse {
  empty: boolean;
  productKey: ResetProductKey;
  date: string;
  events: ResetEventView[];
  latestActivity: ResetActivityView | null;
}

export const RESET_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
