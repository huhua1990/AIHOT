# 全流程配置手册

这份文档按**从环境初始化到上线运营**的完整流程，整理本项目（含 AIHOT 核心引擎与新增的 `modules/leaderboard`、`modules/reset-monitor` 模块）的所有可调整配置项、默认值、作用域及生效方式，方便后续人工按阶段查阅和修改。

---

## 总览：配置分层与生效方式

项目的配置分布在 **5 个层次**，调整后需要的生效动作不同：

| 配置层次 | 位置 | 主要管什么 | 改完如何生效 |
|---|---|---|---|
| **1. 环境变量** | `.env`（模板见 [`.env.example`](../.env.example)）或 `AIHOT_CREDENTIALS_DIR` | 数据库、域名、密钥、代理、模型地址与密钥、安全阀开关、模块上游地址 | **重启对应进程**（`api` / `worker` / `web`）或 `docker compose up -d` |
| **2. 站点配置** | [`site/`](../site/)（`site.ts`、`models.ts`、`modules/`、`brand/`、`pages/`、`public/`、`changelog.json`） | 站名文案、出刊时间、导航隐藏、每步模型预设、模块启停 | **重建前端 + 重启三进程**（`npm run build -w @aihot/web` / `docker compose up -d --build`） |
| **3. 行业知识包** | [`industry/`](../industry/)（`taxonomy.ts`、`topics.json`、`selection.ts`、`sources.json`、`prompts/`、`wording.ts`） | 分类标签、主题、入选门槛、示范信源、精选/写作/归组提示词 | 改代码/提示词需**重启 `worker` / `api`**；改分类/主题需**重建前端**；`sources.json` 仅在启动 seed 时补齐新增源 |
| **4. 扩展模块** | [`modules/leaderboard/`](../modules/leaderboard/)、[`modules/reset-monitor/`](../modules/reset-monitor/) | 模型榜与重置监控的榜单列表、产品列表、同步周期、数据迁移 | 改视图需**重建前端**；改同步/API 需**重启 `worker` / `api`**；新增 `.sql` 需执行 `npm run db:migrate` |
| **5. 后台运行时配置** | `/admin` 网页后台（存数据库 `settings` / `budgets` / `notify_targets` / `sources`） | 信源启停与频率、每步模型覆盖、付费服务限流熔断、通知目标开关、二维码、内容人工纠错 | **免重启实时生效**（模型切换与部分缓存最多 1 分钟延迟） |

> **安全边界提示**：不要把 `.env`、真实密钥或 `.data/` 提交到 Git；生产环境（`NODE_ENV=production`）启动时会通过 [`assertProductionSecrets`](../packages/backend/src/config.ts) 强制校验密钥并拒绝 `DEV_AUTH_*` 与 `ALLOW_PRIVATE_NETWORK_FETCH=true`。

---

## 阶段 1：运行环境与数据库基础配置

### 1.1 运行时基线
- **Node.js**：必须使用 **Node.js `>= 24.22.1`**（项目根目录 [`.nvmrc`](../.nvmrc) 为 `24.23.0`）。注意不要用 Node 22 启动，否则 `--test-global-setup` 等特性和脚本会不兼容。
- **PostgreSQL**：PostgreSQL 17；测试账户需有 `CREATEDB` 权限（并行测试会动态建 `*_test` 副本库）。

### 1.2 数据库与进程通信环境变量（`.env`）

| 变量名 | 默认值 / 示例 | 作用域 | 说明与调整建议 |
|---|---|---|---|
| `DATABASE_URL` | `postgres://aihot:aihot@127.0.0.1:5432/aihot` | `api` / `worker` / 脚本 | 本机直接运行必填；Docker Compose 中由 `docker-compose.yml` 自动注入 `postgres://aihot:${POSTGRES_PASSWORD}@db:5432/aihot` |
| `POSTGRES_PASSWORD` | 空（必填） | `db` / Compose | Docker 部署时 PostgreSQL 密码，建议随机生成（`init-env.ts` 会自动生成） |
| `DATABASE_POOL_MAX` | `10` | `api` / `worker` | 数据库连接池上限，高并发时可适当上调 |
| `API_BASE_URL` | `http://127.0.0.1:3001` | `web` | SSR 服务端请求后端 API 的内网地址；Docker Compose 中固定为 `http://api:3001` |
| `API_PORT` / `API_HOST` | `3001` / `127.0.0.1` | `api` | 本机默认只监听回环地址；Docker Compose 中 `API_HOST` 为 `0.0.0.0` |
| `WEB_PORT` / `WEB_HOST` | `3000` / `127.0.0.1` | `web` | 前端服务监听端口与地址（Docker 下由 `PORT` 映射宿主机端口） |
| `AIHOT_DATA_DIR` | 仓库 `.data/`（Docker 下 `/data`） | `api` / `worker` | 存放图片代理缓存、上传二维码、反馈截图与本地备份 |
| `LOG_LEVEL` | `info` | `api` / `worker` | 日志级别（`debug` / `info` / `warn` / `error`） |

### 1.3 常用初始化与启动命令

```bash
# 确保 Node 24 在 PATH 中
export PATH="$HOME/.nvm/versions/node/v24.23.0/bin:$PATH"

# 1. 初始化/更新数据库表结构（含引擎 database/migrations 与所有模块 migrations）
npm run db:migrate

# 2. 导入首次示范信源（只新增、不覆盖已有信源）
node --env-file-if-exists=.env scripts/seed.ts

# 3. 本机三进程分别启动
npm run dev:api
npm run dev:web
npm run dev:worker
```

---

## 阶段 2：站点地址、管理密码与安全阀

### 2.1 身份与密钥（`.env` 必填）

| 变量名 | 说明与要求 |
|---|---|
| `SITE_URL` | 网站对外访问根地址（如 `http://localhost:3000` 或 `https://news.example.com`）。RSS、分享图、MCP、Canonical、`sitemap.xml` 全部读取它 |
| `ADMIN_PASSWORD` | `/admin` 后台登录密码，至少 12 位 |
| `SESSION_SECRET` | 后台会话签名密钥（建议 `openssl rand -hex 32`） |
| `IMG_PROXY_SIGN_SECRET` | `/api/img-proxy` 图片代理签名密钥（建议 `openssl rand -hex 32`）；未设或错误会导致所有代理图片拒签 |
| `DEV_AUTH_ROLE` / `DEV_AUTH_DISPLAY_NAME` | 仅本地开发调试用（如 `admin` / `Dev Admin`），免登录进 `/admin`。**生产环境必须删除或注释** |

### 2.2 安全阀开关（严格字面值校验）
所有 `*_ENABLED` 开关**只有值严格等于小写 `true` 时才打开**（`1`、`yes`、`TRUE` 或不写均视作 `false`）：

| 变量名 | 默认值 | 控制范围 |
|---|---|---|
| `COLLECT_ENABLED` | `false` | 所有信源定期采集、X 改名跟踪、信源图标刷新、以及 `reset-monitor.sync` 和 `leaderboard.sync` 定时同步 |
| `MODEL_CALLS_ENABLED` | `false` | 所有大模型调用（预筛、评分、理解、摘要、改词、结构化、归组、翻译、周月报、反馈筛选） |
| `FEISHU_CONTENT_PUSH_ENABLED` | `false` | 精选内容推送到飞书群 |
| `DINGTALK_CONTENT_PUSH_ENABLED` | `false` | 精选内容推送到钉钉群 |
| `FEISHU_INTERNAL_ENABLED` | `false` | 内部飞书运维告警、读者反馈转发与 Webhook Hub 分发 |
| `INDEXNOW_SUBMIT_ENABLED` | `false` | 每小时向 IndexNow（Bing 等）提交新增/变更 URL |
| `BAIDU_PUSH_ENABLED` | `false` | 每小时向百度普通收录推送新增 URL |

---

## 阶段 3：网络出口、代理与反向代理配置

### 3.1 抓取出口与 SSRF 防护（`.env`）
引擎所有对外抓取出站请求都经过 [`guardedFetch`](../packages/backend/src/lib/http-fetch.ts) 的公网地址校验：

| 变量名 | 默认值 / 示例 | 说明与调整场景 |
|---|---|---|
| `EGRESS_PROXY_URL` | 无（示例 `http://127.0.0.1:7890`） | 抓海外信源或 `aihot.news` 需要代理时配置 HTTP 代理地址。开启后 `.cn`/`.local` 仍直连，其余域名走 DoH 解析并经代理隧道访问 |
| `EGRESS_DNS_UPSTREAMS` | `https://cloudflare-dns.com/dns-query, https://dns.google/resolve` | 代理环境解析域名使用的 DoH 上游列表（逗号分隔按顺序重试） |
| `EGRESS_PIN_DNS` | `true` | 默认先解析并锁定公网 IP 再连接代理防 DNS 重绑定；若某些分流代理不支持按 IP 建隧道导致连接重置，可改为 `false` |
| `PRIVATE_FEED_HOSTS` | 无（示例 `rsshub`） | 自建在内网的 RSSHub 等订阅主机名（逗号分隔，仅放行列表地址本身，直连不走代理） |
| `ALLOW_PRIVATE_NETWORK_FETCH` | `false` | **仅限本地开发**：当本机 Clash/Surge 等 TUN 模式返回 Fake-IP（`198.18.x.x`）且未配 `EGRESS_PROXY_URL` 时设为 `true` 放行。**生产环境禁止开启** |

> **实操提示**：若你的机器开启了系统代理/TUN Fake-IP，且想接近线上环境，建议优先配置 `EGRESS_PROXY_URL`（并按需设 `EGRESS_PIN_DNS=false`）；本地纯开发调试时可用 `ALLOW_PRIVATE_NETWORK_FETCH=true`。另外，可在 [`site/site.ts`](../site/site.ts) 的 `DEPLOYMENT.directFetchHosts` 填入经确认必须直连不走代理的域名。

### 3.2 图片代理与反向代理配置

| 变量名 | 默认值 | 说明 |
|---|---|---|
| `IMGPROXY_UPSTREAM_MB_PER_MINUTE` | 无（读 `site.ts` `DEPLOYMENT.imageUpstreamBudget`） | 图片代理每分钟从原站拉图上限（MB），超限返回 `503` |
| `IMGPROXY_UPSTREAM_GB_PER_DAY` | 无（读 `site.ts` `DEPLOYMENT.imageUpstreamBudget`） | 图片代理每天从原站拉图上限（GB） |
| `TRUST_PROXY` | `false` | 前方有 Nginx / Caddy 反向代理时必须设为 `true`（读取 `X-Forwarded-For`）；直接裸露对外时保持 `false` |
| `MCP_ALLOWED_HOSTS` | 仅 `SITE_URL` 域名与本机地址 | 额外允许访问 `/api/mcp` 的 Host 域名（逗号分隔） |
| `PORT` / `SITE_DOMAIN` | `3000` / `localhost` | Docker Compose 专用；用 `--profile https` 时设 `PORT=127.0.0.1:3000` 与 `SITE_DOMAIN=你的域名` |

---

## 阶段 4：大模型与向量检索配置

### 4.1 默认模型配置（`.env`）
所有未单独指定的步骤默认使用 `default` 模型（通过 OpenAI 兼容 `/chat/completions` 接口调用）：

| 变量名 | 说明与示例 |
|---|---|
| `LLM_BASE_URL` | OpenAI 兼容接口根地址（注意需带 `/v1`，如 `https://api.deepseek.com/v1` 或中转站 `http://<host>:<port>/v1`） |
| `LLM_API_KEY` | 模型接口密钥 |
| `LLM_MODEL` | 模型 ID（如 `deepseek-flash`、`qwen3.8-flash`、`glm-5.3-flash`） |
| `LLM_EXTRA_JSON` | 附加到请求体的 JSON 参数（如 DeepSeek 关思考 `{"thinking":{"type":"disabled"}}`、千问 `{"enable_thinking":false}`） |
| `LLM_VISION` | 设为 `true` 时，内容理解步骤会将首图传给模型 |
| `LLM_JSON_MODE` | 默认支持 `response_format: json_object`；服务商不支持时设为 `false` |
| `LLM_REASONING_TOKENS` | 思考/推理模型预留的额外输出额度（如 `4000`），避免报 `finish_reason=length` |

### 4.2 分步骤模型与多服务商预设

1. **预设定义**：在 [`site/models.ts`](../site/models.ts) 的 `PRESETS` 中维护具名模型（如 `deepseek-flash`、`glm-5.3-flash-selection`、`qwen3.8-flash`、`mimo-v2.6-flash`），在 `DEFAULTS` 中指定各步骤默认预设。
2. **对应环境变量**：每个预设绑定自己的 `*_BASE_URL` 与 `*_API_KEY`（`DEEPSEEK_*`、`DASHSCOPE_*`、`ZHIPU_*`、`XIAOMI_MIMO_*`）。
3. **环境变量覆盖单步模型**：可在 `.env` 直接指定某一步使用上述预设名或 `default`：
   - `PREFILTER_MODEL`（预筛）
   - `SCORE_MODEL`（两次独立评分）
   - `UNDERSTAND_MODEL`（精选/高分内容理解）
   - `SUMMARIZE_MODEL`（其余文章标题摘要）
   - `WORDING_MODEL`（改用词，当 `industry/wording.ts` 非空时启用）
   - `STRUCTURE_MODEL`（分类、标签、主体抽取）
   - `GROUP_MODEL`（事件归组）
   - `GROUP_REVIEW_MODEL`（归组复核，建议换用另一家模型提高交叉校验质量）
   - `DIGEST_MODEL`（事件综述）
   - `REPORT_MODEL`（周报/月报导读与总述）
   - `TRANSLATE_MODEL`（正文、引用帖及英文版翻译）
   - `FEEDBACK_MODEL`（读者反馈有效性判断）
4. **后台动态切换**：在 `/admin/models` 可在线切换每一步模型（最多 1 分钟生效，免重启），优先级：**后台设置 > 环境变量 > `site/models.ts` `DEFAULTS` > `default`**。

### 4.3 向量召回配置（`.env` 选填）
用于事件归组阶段在近两周候选中快速召回相似事件；不配置也能运行（自动退化为文字重合度匹配）：

| 变量名 | 说明 |
|---|---|
| `EMBEDDING_BASE_URL` / `EMBEDDING_API_KEY` / `EMBEDDING_MODEL` | 任意 OpenAI 兼容 `/embeddings` 接口 |
| `DASHSCOPE_API_KEY` | 若未配置 `EMBEDDING_API_KEY` 但配了百炼 Key，会自动使用百炼 `text-embedding-v4`（1024 维） |
| `EMBEDDING_DIMS` | 向量维度（留空取接口返回，百炼默认 `1024`）；变更后会触发旧向量重算 |

### 4.4 模型调用排障注意事项
- **4xx 错误不自动重试**：若因 `LLM_BASE_URL` 或密钥配错导致文章落入 `processing_state = 'failed'`（如 404/401），修正 `.env` 并重启 Worker 后，需要在 `/admin/content` 批量重跑，或将受影响文章重置为 `new` 后重新入队。
- **单分钟/小时/日限流**：所有模型与付费采集调用都受数据库 `budgets` 表熔断限制，报 `Budget for llm exhausted (minute)` 时会自动等待下一个窗口恢复，可在 `/admin/settings` 调整上限。

---

## 阶段 5：信源采集与外部推送配置

### 5.1 示范信源与信源管理
- **初始信源**：[`industry/sources.json`](../industry/sources.json) 随 `scripts/seed.ts` 或容器 `setup` 导入。
- **日常增删改**：上线后在 `/admin/sources` 管理全部信源（支持 RSS、网页列表 `web_list`、JSON 接口 `json_list`、X 账号 `x_search`、微信公众号 `mp_account`、外部推送 `ingest`），可在线调整抓取频率、信源分级（`T1` / `T1_5` / `T2`）、信源用途（`uses`）与站内全文许可（`site_fulltext`）。
- **单次手动抓源脚本**：
  ```bash
  node --env-file-if-exists=.env scripts/collect.ts <source-id-1> <source-id-2>
  ```

### 5.2 采集相关密钥与推送入口（`.env` 选填）

| 变量名 | 用途 |
|---|---|
| `SOCIALDATA_API_KEY` | 采集 X（Twitter）账号的付费服务密钥（受预算熔断保护） |
| `DAJIALA_KEY` | 采集微信公众号的极致了（Dajiala）密钥（受预算熔断保护） |
| `JINA_API_KEY` | 常规网页正文提取失败时，使用 Jina Reader 渲染兜底（受预算熔断保护） |
| `GITHUB_TOKEN` | 访问 `api.github.com` JSON 信源时提高 API 速率上限（仅需公开只读权限） |
| `INGEST_TOKEN` | 开启 `POST /api/ingest/items` 外部脚本推文入口（至少 16 位；不填则关闭） |
| `INGEST_RATE_LIMIT` | 外部推送接口单客户端每分钟限流次数（默认 `10`，前方代理已限流时可设 `0`） |

---

## 阶段 6：本站扩展模块配置（模型榜 & 重置监控）

本仓库在 [`modules/`](../modules/) 下新增了两个独立模块，数据源直接同步自 `https://aihot.news` 的公开入口，**不依赖模型与 SocialData 密钥**。

### 6.1 环境变量与同步机制

| 模块 | 环境变量（`.env` 默认值） | 同步上游与周期 | 立即手动同步命令 |
|---|---|---|---|
| **模型榜**（`@aihot/leaderboard`） | `LEADERBOARD_UPSTREAM_URL`（默认 `https://aihot.news`） | Worker 每 **30 分钟**（`*/30 * * * *`）同步 9 份公开 `.md` 榜单（受 `COLLECT_ENABLED` 控制，支持 `ETag 304`） | `node --env-file-if-exists=.env modules/leaderboard/scripts/sync-now.ts` |
| **重置监控**（`@aihot/reset-monitor`） | `RESET_MONITOR_UPSTREAM_URL`（默认 `https://aihot.news`） | Worker 每 **10 分钟**（`*/10 * * * *`）同步 4 个产品 `/api/v1/*-resets`（受 `COLLECT_ENABLED` 控制，支持 `ETag 304`） | `node --env-file-if-exists=.env modules/reset-monitor/scripts/sync-now.ts` |

### 6.2 模块内可配置项
- **模型榜榜单清单**：[`modules/leaderboard/contracts.ts`](../modules/leaderboard/contracts.ts) 的 `LEADERBOARD_BOARDS`（含 `overall` 综合、`coding` 编程、`reasoning` 科研、`professional` 专业办公、`knowledge` 知识问答、`open-weights` 开源权重、`domestic` 国产模型、`value` 性价比、`prices` 价格）。
- **重置监控产品清单**：[`modules/reset-monitor/contracts.ts`](../modules/reset-monitor/contracts.ts) 的 `RESET_PRODUCTS`（含 `codex`、`antigravity`、`claude`、`grok-bot`）。
- **模块启停与接线清单**（需同步维护这 4 处）：
  1. [`site/package.json`](../site/package.json)：`dependencies` 中登记包名
  2. [`site/modules/index.ts`](../site/modules/index.ts)：页面路由与 `apiPaths`
  3. [`site/modules/server.ts`](../site/modules/server.ts)：后端 HTTP、定时任务、Agent/MCP、`sitemap`、`llms.txt`、告警
  4. [`site/modules/web.ts`](../site/modules/web.ts)：侧栏分组、手机端“我的”页入口、Agent 文档片段
  5. [`Dockerfile`](../Dockerfile)：在 `build` 阶段保留对应 `COPY modules/<name>/package.json`

---

## 阶段 7：站点身份与行业规则定制

### 7.1 站点文案与品牌（[`site/`](../site/)）

| 文件 / 目录 | 管什么 | 注意事项 |
|---|---|---|
| [`site/site.ts`](../site/site.ts) | `SITE`（站名、行业词 `subject`、描述、`mcpPrefix`、`crawlerName`、页脚/备案）、`EDITION_TIMES`（日报 `08:00` / 周报 `10:00` / 月报 `10:30`）、`NAV.hidden`（隐藏 `/hot` 或 `/topics`）、`ITEM_COPY`、`ABOUT`、`REPORTS`、`ALERTS`、`SOURCE_DEFAULTS`、`CARDS`、`DEPLOYMENT`、`PUBLIC_CATEGORIES`、`SEO_TITLES`、`ENGLISH` | `mcpPrefix`、`PUBLIC_CATEGORIES`、`ABOUT.termsAnchor` 上线后勿改；`EDITION_TIMES` 需写整点或半点（`:00` / `:30`）；英文版关闭时 `ENGLISH = null` |
| [`site/brand/`](../site/brand/) | `Logo.tsx` 与各类标准图标（`favicon.ico`、`icon.png` 等） | 禁止使用 AIHOT 名称与 Logo |
| [`site/pages/`](../site/pages/) | `terms.md`（使用规则）、`privacy.md`（隐私说明） | 上线前由站长确认并替换模板内容 |
| [`site/public/`](../site/public/) | 站点根目录静态文件（`robots.txt`、`security.txt` 等） | 支持时间/地址占位符替换 |
| [`site/changelog.json`](../site/changelog.json) | `/changelog` 更新日志与侧栏红点版本 | 新增条目后会向老读者点亮未读红点 |

### 7.2 行业分类、门槛与提示词（[`industry/`](../industry/)）

| 文件 / 目录 | 管什么 | 调整方法 |
|---|---|---|
| [`industry/selection.ts`](../industry/selection.ts) | 入选门槛：`thresholds`（`T1: 60`, `T1_5: 65`, `T2: 76`）、`classes`（`ecosystem: 70`, `leaderboard: 76`）、`understandFloor`（50）、`browseFloor`（40） | 调整前先用人工标注样本运行 `scripts/eval-selection.ts` 校准，见 [`docs/selection.md`](selection.md) |
| [`industry/taxonomy.ts`](../industry/taxonomy.ts) | `CATEGORIES`（分类与 URL `key`）、`ITEM_TYPES`（内容类型）、标签词表与同义词、`ENTITIES`（公司/机构实体）与防张冠李戴词典 | `CATEGORIES` 的 `key` 上线后不要改；改动分类或类型需同步更新提示词 |
| [`industry/topics.json`](../industry/topics.json) | `/topics` 主题页（`company` / `field` / `genre` 三类） | `slug` 上线后不要改 |
| [`industry/prompts/`](../industry/prompts/) | 全部 32 份 LLM 提示词（预筛、评分、理解、结构化、归组、综述、周月报、翻译） | 直接改 Markdown 文件，重启 `worker` 后对新任务生效 |
| [`industry/wording.ts`](../industry/wording.ts) | 禁用词/替换用词表 | 非空时激活 `wording` 改词步骤 |

---

## 阶段 8：推送通知、SEO 提交、备份与运维（`.env` 选填）

### 8.1 飞书、钉钉与自动化告警 Hub

| 分组 | 变量名 | 说明 |
|---|---|---|
| **飞书内容群** | `FEISHU_CONTENT_PUSH_ENABLED`、`FEISHU_PUSH_WEBHOOK_URL`、`FEISHU_PUSH_MIRROR_WEBHOOK_URL` | 只推 `T1` / `T1_5` 精选；需同时在 `/admin/settings` 开启对应目标 |
| **钉钉内容群** | `DINGTALK_CONTENT_PUSH_ENABLED`、`DINGTALK_PUSH_WEBHOOK_URL`、`DINGTALK_PUSH_SECRET` | 与飞书同一条推送流水线，同样需在 `/admin/settings` 启用 |
| **飞书运维与反馈** | `FEISHU_INTERNAL_ENABLED`、`FEISHU_APP_ID`、`FEISHU_APP_SECRET`、`FEISHU_INTERNAL_CHAT_ID`、`FEISHU_ALERT_CHAT_ID`、`FEISHU_ALERT_WEBHOOK_URL` | 内部告警、日报与读者反馈转发；配了 `FEISHU_ALERT_WEBHOOK_URL` 则纯文字告警优先走机器人 Webhook |
| **外部自动处理 Hub** | `WEBHOOK_HUB_URL`、`WEBHOOK_HUB_KEY` | 在 `FEISHU_INTERNAL_ENABLED=true` 时生效，先把告警 POST 到外部自动化系统处理 |

### 8.2 SEO 收录、备份与发布标识

| 变量名 | 默认值 / 说明 |
|---|---|
| `INDEXNOW_SUBMIT_ENABLED` / `INDEXNOW_KEY` | 开启后每小时向 IndexNow 提交新页面；`INDEXNOW_KEY` 为 32 位十六进制字符 |
| `BAIDU_PUSH_ENABLED` / `BAIDU_PUSH_TOKEN` | 开启后每小时向百度推送新页面 |
| `DB_BACKUP_STORE_SECRET_ID` / `KEY` / `BUCKET` / `REGION` / `DOMAIN` | 每天 `04:10` 自动备份数据库到 S3 兼容对象存储（留空 `DOMAIN` 时默认拼腾讯云 COS 地址） |
| `ALERT_QUIET_MINUTES` | 多少分钟没有收录新文章就触发停止收录告警（不填读 `site/site.ts` `ALERTS.quietMinutes`，默认 `360`） |
| `AIHOT_RELEASE` / `AIHOT_ENVIRONMENT` | 展示在 `/admin/runs` 与 `/api/health` 的版本号与环境名（非 `production` 时告警会带前缀） |
| `AIHOT_CREDENTIALS_DIR` | 将密钥拆分为 `models.env`、`collectors.env`、`integrations.env`、`auth.env` 存放的目录；`.env` 中同名项优先 |

---

## 阶段 9：后台 `/admin` 运行时可调配置（免重启）

登录 `http://localhost:3000/admin`（密码见 `.env` 的 `ADMIN_PASSWORD`，本地配了 `DEV_AUTH_ROLE=admin` 可直接进入）后，以下操作**无需重启进程**：

1. **设置（`/admin/settings`）**：
   - 调整各付费服务（`llm`、`socialdata`、`dajiala`、`jina` 等）的**每分钟 / 每小时 / 每天请求上限**（设 `0` 即熔断暂停）。
   - 启用或停用**内容推送目的地**（启用时记录 `enabled_at`，不会补推历史旧内容）。
   - 上传或替换关于页微信 / 飞书二维码图片（最大 2MB）。
2. **模型与评测（`/admin/models`、`/admin/selectbench`）**：
   - 在线为任意单个步骤切换预设模型或切回 `default`。
   - 查看或回放 SelectBench 精选评测。
3. **信源（`/admin/sources`）**：
   - 新增/暂停信源、修改抓取周期与分级、点击“试抓”验证采集规则、为扩展模块分配 `uses`。
4. **内容与运行（`/admin/content`、`/admin/runs`）**：
   - 人工修正分类/标签/归属事件、撤回或重跑单篇文章、释放结果不明（`unknown`）的超时付费回执。

---

## 附录：常见调整与排障速查

1. **改了 `.env` 没生效怎么办？**
   - `api` / `worker` / `web` 启动时读取 `.env`，修改后必须重启对应进程（尤其注意本机终端是否切换到了 **Node 24**）。
2. **本机报 `Blocked private address` 无法抓取外网或上游？**
   - 原因通常是本机代理 TUN/Fake-IP 将域名解析成 `198.18.x.x`。本地开发设 `ALLOW_PRIVATE_NETWORK_FETCH=true` 或配置真实代理端口 `EGRESS_PROXY_URL`。
3. **之前模型地址配错导致文章全部 `failed`，改对后怎么恢复？**
   - 在 `/admin/content` 筛选失败文章批量重跑，或在 Node 24 下将其 `processing_state` 置回 `'new'` 并调用 `sweepUnprocessed()` 重新入队。
4. **模型榜或重置监控如何立刻拉取最新数据而不等定时任务？**
   ```bash
   export PATH="$HOME/.nvm/versions/node/v24.23.0/bin:$PATH"
   node --env-file-if-exists=.env modules/leaderboard/scripts/sync-now.ts
   node --env-file-if-exists=.env modules/reset-monitor/scripts/sync-now.ts
   ```
