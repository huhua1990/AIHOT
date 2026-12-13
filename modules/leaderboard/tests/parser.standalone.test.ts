import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLeaderboardMarkdown } from "../backend/parser.ts";

const OVERALL_MD = `# 大模型排行榜（2026年12月）：最新 AI 模型实测排名

2026年12月大模型排行榜，排在前面的是 Claude Fable 5.2、GPT-6.3 Astra。

- 网页版：https://aihot.news/leaderboard
- 更新：2026-12-13 14:16（北京时间）
- 评测：39 项评测、12 家机构

只用第三方评测机构自己实测的成绩，厂商自报分数不计。

## 排名（共 2 个模型）

| 名次 | 模型 | 厂商 | AIHOT 评分 | 上线日期 | 官方 API 价格（每百万 Token，输入 / 输出） |
| --- | --- | --- | --- | --- | --- |
| 1 | [Claude Fable 5.2](https://aihot.news/leaderboard/claude-fable-5-2) | Anthropic | 76.9 | 2026-11-09 | ¥53.44 / ¥267.22（$8 / $40） |
| 2 | [GPT-6.3 Astra](https://aihot.news/leaderboard/gpt-6-3-astra) | OpenAI | 76.2 | 2026-12-11 | ¥53.44 / ¥267.22（$8 / $40） |

## 暂未进入排名（评测数量还不够，共 1 个）

| 模型 | 厂商 | AIHOT 评分 | 原因 |
| --- | --- | --- | --- |
| [Muse Wonder Full](https://aihot.news/leaderboard/muse-wonder-full) | Meta | 69.6 | 本轮未收录官方 API 价格或公开权重 |
| [Qwen3.8 Flash Next](https://aihot.news/leaderboard/qwen-3-8-flash-next) | Alibaba | 61.9 | 评测数量还不够 |
`;

const VALUE_MD = `# 大模型性价比榜（2026年12月）：斩杀线与官方 API 价格对比

2026年12月大模型性价比与斩杀线：对比 61 个已核价模型。

- 网页版：https://aihot.news/leaderboard/value
- 更新：2026-12-13 14:16（北京时间）
- 汇率：1 美元 = 6.6806 元（欧洲央行 2026-12-11）

## 性价比与价格对比

| 原榜名次 | 模型 | 厂商 | 斩杀线 | 一般用量折算 | 输入 | 输出 | 缓存命中 | AIHOT 评分 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | [Claude Fable 5.2](https://aihot.news/leaderboard/claude-fable-5-2) | Anthropic | 斩杀线 | ¥38.35 | ¥53.44（$8） | ¥267.22（$40） | ¥1.34（$0.2） | 76.9 |
| 2 | [GPT-6.3 Astra](https://aihot.news/leaderboard/gpt-6-3-astra) | OpenAI | — | ¥39.28 | ¥53.44（$8） | ¥267.22（$40） | ¥2.67（$0.4） | 76.2 |
`;

const OPEN_WEIGHTS_MD = `# 开源大模型榜（2026年12月）

2026年12月开源大模型实测排名。

- 更新：2026-12-13 14:16（北京时间）

## 排名

| 原榜名次 | 模型 | 厂商 | AIHOT 评分 | 上线日期 | 上下文 | 官方 API 价格（输入 / 输出） | 开源权重 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 17 | [Kimi K3.1 Pro](https://aihot.news/leaderboard/kimi-k-3-1-pro) | Moonshot AI | 67.9 | 2026-10-23 | 104.9万 | ¥13 / ¥68 | [权重](https://huggingface.co/moonshotai/Kimi-K3.1-Pro) |
`;

const PRICES_MD = `# 大模型 API 价格对比（2026年12月）

官方价格。

- 更新：2026-12-13 14:16（北京时间）
- 汇率：1 美元 = 6.6806 元

## 价格

| 名次 | 模型 | 厂商 | 输入 | 输出 | 缓存命中 | 一般用量折算 | 上下文 | AIHOT 评分 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | [Claude Fable 5.2](https://aihot.news/leaderboard/claude-fable-5-2) | Anthropic | ¥53.44（$8） | ¥267.22（$40） | ¥1.34（$0.2） | ¥38.35 | 100万 | 76.9 |
`;

test("parseLeaderboardMarkdown parses overall, value, open-weights, and prices tables accurately", () => {
  const overall = parseLeaderboardMarkdown("overall", OVERALL_MD);
  assert.equal(overall.updatedLabel, "2026-12-13 14:16（北京时间）");
  assert.equal(overall.evalScale, "39 项评测、12 家机构");
  assert.equal(overall.entries.length, 2);
  assert.equal(overall.entries[0]?.rank, 1);
  assert.equal(overall.entries[0]?.model, "Claude Fable 5.2");
  assert.equal(overall.entries[0]?.inputCny, 53.44);
  assert.equal(overall.entries[0]?.outputCny, 267.22);
  assert.equal(overall.entries[0]?.score, 76.9);
  assert.equal(overall.unranked.length, 2);
  assert.equal(overall.unranked[0]?.model, "Muse Wonder Full");
  assert.equal(overall.unranked[1]?.model, "Qwen3.8 Flash Next");

  const value = parseLeaderboardMarkdown("value", VALUE_MD);
  assert.equal(value.exchangeRate, "1 美元 = 6.6806 元（欧洲央行 2026-12-11）");
  assert.equal(value.entries[0]?.frontier, true);
  assert.equal(value.entries[0]?.blendedPrice, "¥38.35");
  assert.equal(value.entries[0]?.blendedCny, 38.35);
  assert.equal(value.entries[1]?.frontier, false);

  const open = parseLeaderboardMarkdown("open-weights", OPEN_WEIGHTS_MD);
  assert.equal(open.entries[0]?.rank, 17);
  assert.equal(open.entries[0]?.contextWindow, "104.9万");
  assert.equal(open.entries[0]?.isOpenWeights, true);
  assert.equal(open.entries[0]?.weightsUrl, "https://huggingface.co/moonshotai/Kimi-K3.1-Pro");

  const prices = parseLeaderboardMarkdown("prices", PRICES_MD);
  assert.equal(prices.entries[0]?.cachedCny, 1.34);
  assert.equal(prices.entries[0]?.contextWindow, "100万");
});
