// 精选的门槛。评分标准本身写在 prompts/selection-score.md；这里只决定“多少分算入选”。
// 每篇资料由评分模型独立打两次分（0–100），两次之和 ≥ 2 × 门槛才成为精选候选；
// 改了门槛或评分提示词，用 scripts/eval-selection.ts 在你自己标注的样本上重跑一遍，再决定上线（见 docs/selection.md）。

export const SELECTION = {
  /**
   * 信源分级 → 入选门槛（平均分）。分级在后台“信源”里给每个源设置：
   *   T1 官方一手（NBA 官方公告）· T1_5 权威体育媒体与一线线人 · T2 聚合媒体、专栏与社区
   * 分级 EXCLUDE_MP 以及这里没有列出的分级，不参与精选评分（只进“全部动态”）。
   */
  thresholds: { T1: 54, T1_5: 58, T2: 62 } as Record<string, number>,
  /**
   * 信源类别 → 门槛下限。对偏日常播报或球队公关类的源抬高门槛，避免常规流水账刷屏。
   */
  classes: {
    team_pr: { label: "球队活动与周边", threshold: 64 },
    stats_feed: { label: "常规数据播报", threshold: 66 },
  } as Record<string, { label: string; threshold: number }>,
  /**
   * 没入选、但平均分高于这个数的资料，也用精选的写法（内容理解：标题、摘要、推荐理由）来写，
   * 其余用更便宜的“标题摘要翻译”。
   */
  understandFloor: 50,
  /**
   * 浏览“全部动态”（网页列表、接口和 RSS 的全部模式）只出平均分不低于这个数的资料，没评上分的照常出；
   * 搜索仍覆盖全部。
   */
  browseFloor: 40,
} as const;
