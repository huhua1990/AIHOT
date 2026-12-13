export type LeaderboardKey =
  | "overall"
  | "coding"
  | "reasoning"
  | "professional"
  | "knowledge"
  | "open-weights"
  | "domestic"
  | "value"
  | "prices";

export type LeaderboardCategoryKey = "overall" | "coding" | "reasoning" | "professional" | "knowledge";

export interface LeaderboardBoardMeta {
  key: LeaderboardKey;
  name: string;
  nameEn: string;
  pageTitle: string;
  pageTitleEn: string;
  upstreamMdPath: string;
  upstreamWebPath: string;
  description: string;
  descriptionEn: string;
}

export const LEADERBOARD_BOARDS: readonly LeaderboardBoardMeta[] = [
  {
    key: "overall",
    name: "综合",
    nameEn: "Overall",
    pageTitle: "大模型排行榜",
    pageTitleEn: "AI Model Leaderboard",
    upstreamMdPath: "/leaderboard.md",
    upstreamWebPath: "/leaderboard",
    description: "只用第三方评测机构自己实测的成绩，厂商自报分数不计；各领域折算后按权重加总：编程 38%、科研 19%、专业办公 19%、知识问答 14%、真人盲选 10%。分差不到 3 分时，换一组评测可能换位。",
    descriptionEn: "Third-party benchmark rankings only (coding 38%, reasoning 19%, office 19%, knowledge 14%, blind arena 10%). Differences under 3 points may shift across eval sets.",
  },
  {
    key: "coding",
    name: "编程",
    nameEn: "Coding",
    pageTitle: "编程大模型排行榜",
    pageTitleEn: "Coding Model Leaderboard",
    upstreamMdPath: "/leaderboard/category/coding.md",
    upstreamWebPath: "/leaderboard/category/coding",
    description: "覆盖终端工程、应用开发、漏洞修补、改真实仓库、科学计算与程序迁移重建，看模型能不能把软件做出来。分类榜只看这一领域，仅列出该领域测得够多的模型。",
    descriptionEn: "Software engineering, terminal tasks, bug fixing, repository edits, and application development evaluations.",
  },
  {
    key: "reasoning",
    name: "科研",
    nameEn: "Reasoning",
    pageTitle: "科研大模型排行榜",
    pageTitleEn: "Reasoning Model Leaderboard",
    upstreamMdPath: "/leaderboard/category/reasoning.md",
    upstreamWebPath: "/leaderboard/category/reasoning",
    description: "数学竞赛、科学推理与复杂多步逻辑推导能力实测排名，仅列出该领域测得够多的模型。",
    descriptionEn: "Mathematics, scientific reasoning, and complex multi-step analytical evaluations.",
  },
  {
    key: "professional",
    name: "专业办公",
    nameEn: "Office",
    pageTitle: "专业办公大模型排行榜",
    pageTitleEn: "Office Model Leaderboard",
    upstreamMdPath: "/leaderboard/category/professional.md",
    upstreamWebPath: "/leaderboard/category/professional",
    description: "长文档分析、专业写作、结构化表格与办公自动化实测排名，仅列出该领域测得够多的模型。",
    descriptionEn: "Long-document analysis, professional writing, and structured office workflow evaluations.",
  },
  {
    key: "knowledge",
    name: "知识问答",
    nameEn: "Knowledge",
    pageTitle: "知识问答大模型排行榜",
    pageTitleEn: "Knowledge Model Leaderboard",
    upstreamMdPath: "/leaderboard/category/knowledge.md",
    upstreamWebPath: "/leaderboard/category/knowledge",
    description: "跨学科知识广度、事实准确性与综合问答实测排名，仅列出该领域测得够多的模型。",
    descriptionEn: "Cross-domain knowledge breadth and factual accuracy evaluations.",
  },
  {
    key: "open-weights",
    name: "开源权重",
    nameEn: "Open Weights",
    pageTitle: "开源大模型榜",
    pageTitleEn: "Open-Weight Leaderboard",
    upstreamMdPath: "/leaderboard/open-weights.md",
    upstreamWebPath: "/leaderboard/open-weights",
    description: "已核验公开官方权重的模型实测排名（保留原榜 AIHOT 评分与名次）。",
    descriptionEn: "Verified open-weight models keeping their original overall score and rank.",
  },
  {
    key: "domestic",
    name: "国产模型",
    nameEn: "Domestic",
    pageTitle: "国产大模型榜",
    pageTitleEn: "Domestic Model Leaderboard",
    upstreamMdPath: "/leaderboard/domestic.md",
    upstreamWebPath: "/leaderboard/domestic",
    description: "按开发方归属筛选的国产大模型实测排名（保留原榜评分与名次）。",
    descriptionEn: "Models from Chinese developers, keeping their original score and rank.",
  },
  {
    key: "value",
    name: "性价比",
    nameEn: "Value",
    pageTitle: "大模型性价比榜",
    pageTitleEn: "Model Value Frontier",
    upstreamMdPath: "/leaderboard/value.md",
    upstreamWebPath: "/leaderboard/value",
    description: "基于一般用量（缓存命中 : 输入 : 输出 = 7 : 2 : 1）折算 API 成本与实测评分的性价比斩杀线对比。",
    descriptionEn: "Blended API cost efficiency vs. benchmark score frontier comparison.",
  },
  {
    key: "prices",
    name: "价格",
    nameEn: "Prices",
    pageTitle: "大模型 API 价格对比",
    pageTitleEn: "Model API Pricing",
    upstreamMdPath: "/leaderboard/prices.md",
    upstreamWebPath: "/leaderboard/prices",
    description: "汇总厂商官方 API 每百万 Token 输入、输出与缓存命中价，及一般用量折算价。",
    descriptionEn: "Official vendor API pricing per 1M tokens (input, output, cached, and blended cost).",
  },
] as const;

export const LEADERBOARD_CATEGORY_BOARDS: readonly LeaderboardBoardMeta[] = LEADERBOARD_BOARDS.slice(0, 5);

export const LEADERBOARD_BOARD_MAP: Readonly<Record<LeaderboardKey, LeaderboardBoardMeta>> = {
  overall: LEADERBOARD_BOARDS[0],
  coding: LEADERBOARD_BOARDS[1],
  reasoning: LEADERBOARD_BOARDS[2],
  professional: LEADERBOARD_BOARDS[3],
  knowledge: LEADERBOARD_BOARDS[4],
  "open-weights": LEADERBOARD_BOARDS[5],
  domestic: LEADERBOARD_BOARDS[6],
  value: LEADERBOARD_BOARDS[7],
  prices: LEADERBOARD_BOARDS[8],
};

export function parseBoardKey(raw: string | null | undefined): LeaderboardKey {
  if (!raw) return "overall";
  return Object.hasOwn(LEADERBOARD_BOARD_MAP, raw) ? (raw as LeaderboardKey) : "overall";
}

export function isValidBoardKey(raw: string | null | undefined): raw is LeaderboardKey {
  return !!raw && Object.hasOwn(LEADERBOARD_BOARD_MAP, raw);
}

export function parseCategoryKey(raw: string | null | undefined): LeaderboardCategoryKey | null {
  if (!raw) return "overall";
  if (raw === "overall" || raw === "coding" || raw === "reasoning" || raw === "professional" || raw === "knowledge") {
    return raw;
  }
  return null;
}

export interface LeaderboardEntry {
  rank: number | null;
  model: string;
  modelUrl: string | null;
  provider: string;
  score: number | null;
  releaseDate: string | null;
  contextWindow: string | null;
  apiPrice: string | null;
  inputPrice: string | null;
  outputPrice: string | null;
  cachedPrice: string | null;
  blendedPrice: string | null;
  inputCny: number | null;
  outputCny: number | null;
  cachedCny: number | null;
  blendedCny: number | null;
  frontier: boolean;
  isDomestic: boolean;
  isOpenWeights: boolean;
  weightsUrl: string | null;
}

export interface LeaderboardUnrankedEntry {
  model: string;
  modelUrl: string | null;
  provider: string;
  score: number | null;
  status: string;
}

export interface LeaderboardSnapshotPayload {
  boardKey: LeaderboardKey;
  title: string;
  summary: string;
  updatedLabel: string | null;
  evalScale: string | null;
  exchangeRate: string | null;
  methodology: string | null;
  entries: LeaderboardEntry[];
  unranked: LeaderboardUnrankedEntry[];
}

export interface LeaderboardPageResponse {
  empty: boolean;
  board: LeaderboardBoardMeta;
  payload: LeaderboardSnapshotPayload | null;
  priceEntries: LeaderboardEntry[];
  valueEntries: LeaderboardEntry[];
  exchangeRate: string | null;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  consecutiveFailures: number;
}
