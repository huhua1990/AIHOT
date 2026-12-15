// NBA 行业分类体系：类别、标签词表、球队与球星名录，以及防止张冠李戴的身份词典。
// 模型按这里的词表打标签，主题页（topics.json）按标签或实体归类，筛选栏按类别分组。
// 类别的 key 会出现在网址里（/all?category=…），上线后不要再改；标签和名录可按赛季增减。

/**
 * 网页上的类别（筛选栏、卡片角标、RSS 分类订阅）。
 */
export const CATEGORIES = [
  { key: "game", tagColor: "indigo", label: "赛事", feedLabel: "NBA 赛事", section: "赛事战报", guide: "NBA 比赛战报、逆转大戏、关键判罚报告（L2M）、单场数据里程碑，以及围绕具体比赛的战术与数据复盘。" },
  { key: "trade", tagColor: "orange", label: "交易", feedLabel: "交易签约", section: "交易与签约", guide: "NBA 球员交易、续约、自由市场签约、买断、裁员、双向或十天合同、选秀权运作，以及名记曝出的实质谈判进展。" },
  { key: "injury", tagColor: "violet", label: "伤病", feedLabel: "伤病阵容", section: "伤病与阵容", guide: "球员伤病诊断、手术、复出时间表、缺阵/出战状态更新、轮休管理，以及主帅调整首发或轮换阵容的消息。" },
  { key: "league", tagColor: "turquoise", label: "联盟", feedLabel: "联盟动态", section: "联盟动态", guide: "NBA 官方规则与政策、禁赛或罚款处罚、劳资协议与薪资帽变动、管理层与教练组任免、赛程与重大奖项评选。" },
  { key: "buzz", tagColor: "green", label: "热议", feedLabel: "球迷热议", section: "球迷热议与金句", guide: "全网球迷热议的比赛争议、裁判尺度讨论、赛后发布会有梗金句、球员或名宿有信息量的观点交锋与出圈名场面。", commentary: true },
  { key: "gossip", tagColor: "purple", label: "吃瓜", feedLabel: "场外吃瓜", section: "场外花边", guide: "球星场外动态、社媒互呛或取关风波、更衣室矛盾与内幕、球鞋与商业跨界动作、场边名流趣闻。", commentary: true },
] as const satisfies ReadonlyArray<{ key: string; tagColor: string; label: string; feedLabel?: string; section: string; guide: string; commentary?: true }>;

/**
 * 最受关注的重点运作类别（交易签约）：日报报头的计数与同事实官方分类对齐按此规则执行。
 */
export const RELEASE: { category: string; tag: string; unit: string; alignFrom?: string } | null = {
  category: "trade",
  tag: "交易签约",
  unit: "笔重磅运作",
  alignFrom: "league",
};

/** 周报月报的总述可以直接写、不必在报道里找到出处的行业通用词（小写）。站名会自动算进去。 */
export const PLAIN_TERMS: readonly string[] = [
  "nba", "mvp", "dpoy", "fmvp", "cba", "all-star", "play-in", "g-league", "l2m", "gm", "ts", "2+1",
];

/**
 * 内容理解一步给每篇资料判的“内容类型”（需与 prompts/content-understanding.md 及 selection-score.md 保持同步）。
 */
export const ITEM_TYPES = [
  "game_recap",
  "trade_signing",
  "injury_lineup",
  "league_news",
  "fan_buzz",
  "offcourt_gossip",
  "tactics_data",
] as const;

// ── 标签词表 ────────────────────────────────────────────────────────────────────────────

/** 每篇资料的第一个标签必须是这些“分类标签”之一。 */
export const CATEGORY_TAGS = [
  "赛事战报",
  "交易签约",
  "伤病阵容",
  "联盟动态",
  "球迷热议",
  "场外吃瓜",
  "数据里程碑",
  "战术复盘",
  "争议判罚",
  "赛后金句",
  "非NBA/泛体育",
  "其他",
] as const;

/** 可选的主题标签。 */
export const TOPIC_TAGS = [
  "季后赛/附加赛",
  "常规赛",
  "交易流言",
  "伤病恢复",
  "裁判争议",
  "MVP竞争",
  "新秀/选秀",
  "球鞋/商业",
  "更衣室/社媒",
  "教练/管理层",
  "全明星/奖项",
  "历史纪录",
] as const;

/** 可选的实体标签（热门球队与顶流球星）。 */
export const ENTITY_TAGS = [
  "湖人", "勇士", "凯尔特人", "掘金", "雷霆", "独行侠", "太阳", "雄鹿", "快船", "火箭", "马刺", "尼克斯",
  "詹姆斯", "库里", "杜兰特", "约基奇", "东契奇", "文班亚马", "亚历山大", "字母哥",
] as const;

/** 模型常写的近义词，统一成词表里的写法。 */
export const TAG_SYNONYMS: Readonly<Record<string, string>> = {
  战报: "赛事战报",
  比赛战报: "赛事战报",
  赛果: "赛事战报",
  交易: "交易签约",
  签约: "交易签约",
  续约: "交易签约",
  买断: "交易签约",
  流言: "交易流言",
  伤病: "伤病阵容",
  伤情: "伤病阵容",
  轮换: "伤病阵容",
  首发: "伤病阵容",
  复出: "伤病恢复",
  联盟: "联盟动态",
  罚款: "联盟动态",
  禁赛: "联盟动态",
  热议: "球迷热议",
  讨论: "球迷热议",
  花边: "场外吃瓜",
  吃瓜: "场外吃瓜",
  八卦: "场外吃瓜",
  金句: "赛后金句",
  采访: "赛后金句",
  裁判: "裁判争议",
  判罚: "争议判罚",
  里程碑: "数据里程碑",
  纪录: "历史纪录",
  战术: "战术复盘",
  选秀: "新秀/选秀",
  新秀: "新秀/选秀",
  全明星: "全明星/奖项",
  奖项: "全明星/奖项",
  更衣室: "更衣室/社媒",
  社媒: "更衣室/社媒",
  商业: "球鞋/商业",
  球鞋: "球鞋/商业",
  非NBA: "非NBA/泛体育",
  泛体育: "非NBA/泛体育",
};

/** 网页前端展示的标签名：把内部斜杠写法换成自然短词，null 表示不对读者展示。 */
export const TAG_DISPLAY: Readonly<Record<string, string | null>> = {
  "季后赛/附加赛": "季后赛与附加赛",
  "新秀/选秀": "新秀与选秀",
  "球鞋/商业": "球鞋与商业",
  "更衣室/社媒": "更衣室与社媒",
  "教练/管理层": "教练与管理层",
  "全明星/奖项": "全明星与奖项",
  "非NBA/泛体育": null,
};

// ── 球队与球星主体名录 ───────────────────────────────────────────────────────────────────

export const ENTITIES: Record<string, { name: string; displayTag: string | null; aliases: string[]; orgNames?: string[]; otherNames?: string[]; ownerOnly?: true }> = {
  // NBA 官方（用于官方信源归属，不作为单独主题页）
  "nba-league": { name: "NBA 官方", displayTag: null, ownerOnly: true, aliases: ["NBA", "NBA官方", "NBA联盟"], orgNames: ["NBA", "NBA官方", "NBA Communications"] },

  // 30 支 NBA 球队（id 与 Phase 2 nba_teams.id 对齐）
  lakers: { name: "洛杉矶湖人", displayTag: "湖人", aliases: ["湖人", "Lakers", "Los Angeles Lakers", "LAL"], orgNames: ["Los Angeles Lakers", "Lakers", "洛杉矶湖人", "湖人"] },
  warriors: { name: "金州勇士", displayTag: "勇士", aliases: ["勇士", "Warriors", "Golden State Warriors", "GSW"], orgNames: ["Golden State Warriors", "Warriors", "金州勇士", "勇士"] },
  celtics: { name: "波士顿凯尔特人", displayTag: "凯尔特人", aliases: ["凯尔特人", "绿军", "Celtics", "Boston Celtics", "BOS"], orgNames: ["Boston Celtics", "Celtics", "波士顿凯尔特人", "凯尔特人"] },
  nuggets: { name: "丹佛掘金", displayTag: "掘金", aliases: ["掘金", "Nuggets", "Denver Nuggets", "DEN"], orgNames: ["Denver Nuggets", "Nuggets", "丹佛掘金", "掘金"] },
  thunder: { name: "俄克拉荷马雷霆", displayTag: "雷霆", aliases: ["雷霆", "Thunder", "Oklahoma City Thunder", "OKC"], orgNames: ["Oklahoma City Thunder", "Thunder", "俄克拉荷马雷霆", "雷霆"] },
  mavericks: { name: "达拉斯独行侠", displayTag: "独行侠", aliases: ["独行侠", "小牛", "Mavericks", "Mavs", "Dallas Mavericks", "DAL"], orgNames: ["Dallas Mavericks", "Mavericks", "达拉斯独行侠", "独行侠"] },
  suns: { name: "菲尼克斯太阳", displayTag: "太阳", aliases: ["太阳", "Phoenix Suns", "Suns", "PHX"], orgNames: ["Phoenix Suns", "菲尼克斯太阳", "太阳"] },
  bucks: { name: "密尔沃基雄鹿", displayTag: "雄鹿", aliases: ["雄鹿", "Milwaukee Bucks", "Bucks", "MIL"], orgNames: ["Milwaukee Bucks", "密尔沃基雄鹿", "雄鹿"] },
  clippers: { name: "洛杉矶快船", displayTag: "快船", aliases: ["快船", "Clippers", "LA Clippers", "Los Angeles Clippers", "LAC"], orgNames: ["LA Clippers", "Clippers", "洛杉矶快船", "快船"] },
  rockets: { name: "休斯顿火箭", displayTag: "火箭", aliases: ["火箭", "Rockets", "Houston Rockets", "HOU"], orgNames: ["Houston Rockets", "Rockets", "休斯顿火箭", "火箭"] },
  spurs: { name: "圣安东尼奥马刺", displayTag: "马刺", aliases: ["马刺", "San Antonio Spurs", "Spurs", "SAS"], orgNames: ["San Antonio Spurs", "圣安东尼奥马刺", "马刺"] },
  knicks: { name: "纽约尼克斯", displayTag: "尼克斯", aliases: ["尼克斯", "Knicks", "New York Knicks", "NYK"], orgNames: ["New York Knicks", "Knicks", "纽约尼克斯", "尼克斯"] },
  heat: { name: "迈阿密热火", displayTag: null, aliases: ["热火", "Heat", "Miami Heat", "MIA"], orgNames: ["Miami Heat", "迈阿密热火", "热火"] },
  sixers: { name: "费城76人", displayTag: null, aliases: ["76人", "Sixers", "76ers", "Philadelphia 76ers", "PHI"], orgNames: ["Philadelphia 76ers", "76ers", "费城76人", "76人"] },
  cavaliers: { name: "克利夫兰骑士", displayTag: null, aliases: ["骑士", "Cavaliers", "Cavs", "Cleveland Cavaliers", "CLE"], orgNames: ["Cleveland Cavaliers", "Cavaliers", "克利夫兰骑士", "骑士"] },
  timberwolves: { name: "明尼苏达森林狼", displayTag: null, aliases: ["森林狼", "Timberwolves", "Wolves", "Minnesota Timberwolves", "MIN"], orgNames: ["Minnesota Timberwolves", "Timberwolves", "明尼苏达森林狼", "森林狼"] },
  grizzlies: { name: "孟菲斯灰熊", displayTag: null, aliases: ["灰熊", "Grizzlies", "Memphis Grizzlies", "MEM"], orgNames: ["Memphis Grizzlies", "Grizzlies", "孟菲斯灰熊", "灰熊"] },
  kings: { name: "萨克拉门托国王", displayTag: null, aliases: ["国王", "Sacramento Kings", "SAC"], orgNames: ["Sacramento Kings", "萨克拉门托国王", "国王"] },
  pacers: { name: "印第安纳步行者", displayTag: null, aliases: ["步行者", "Pacers", "Indiana Pacers", "IND"], orgNames: ["Indiana Pacers", "Pacers", "印第安纳步行者", "步行者"] },
  magic: { name: "奥兰多魔术", displayTag: null, aliases: ["魔术", "Orlando Magic", "ORL"], orgNames: ["Orlando Magic", "奥兰多魔术", "魔术"] },
  hawks: { name: "亚特兰大老鹰", displayTag: null, aliases: ["老鹰", "Atlanta Hawks", "ATL"], orgNames: ["Atlanta Hawks", "亚特兰大老鹰", "老鹰"] },
  bulls: { name: "芝加哥公牛", displayTag: null, aliases: ["公牛", "Chicago Bulls", "CHI"], orgNames: ["Chicago Bulls", "芝加哥公牛", "公牛"] },
  nets: { name: "布鲁克林篮网", displayTag: null, aliases: ["篮网", "Brooklyn Nets", "BKN"], orgNames: ["Brooklyn Nets", "布鲁克林篮网", "篮网"] },
  raptors: { name: "多伦多猛龙", displayTag: null, aliases: ["猛龙", "Raptors", "Toronto Raptors", "TOR"], orgNames: ["Toronto Raptors", "Raptors", "多伦多猛龙", "猛龙"] },
  pistons: { name: "底特律活塞", displayTag: null, aliases: ["活塞", "Pistons", "Detroit Pistons", "DET"], orgNames: ["Detroit Pistons", "Pistons", "底特律活塞", "活塞"] },
  hornets: { name: "夏洛特黄蜂", displayTag: null, aliases: ["黄蜂", "Hornets", "Charlotte Hornets", "CHA"], orgNames: ["Charlotte Hornets", "Hornets", "夏洛特黄蜂", "黄蜂"] },
  wizards: { name: "华盛顿奇才", displayTag: null, aliases: ["奇才", "Wizards", "Washington Wizards", "WAS"], orgNames: ["Washington Wizards", "Wizards", "华盛顿奇才", "奇才"] },
  pelicans: { name: "新奥尔良鹈鹕", displayTag: null, aliases: ["鹈鹕", "Pelicans", "New Orleans Pelicans", "NOP"], orgNames: ["New Orleans Pelicans", "Pelicans", "新奥尔良鹈鹕", "鹈鹕"] },
  jazz: { name: "犹他爵士", displayTag: null, aliases: ["爵士", "Utah Jazz", "UTA"], orgNames: ["Utah Jazz", "犹他爵士", "爵士"] },
  blazers: { name: "波特兰开拓者", displayTag: null, aliases: ["开拓者", "Trail Blazers", "Blazers", "Portland Trail Blazers", "POR"], orgNames: ["Portland Trail Blazers", "Trail Blazers", "波特兰开拓者", "开拓者"] },

  // 核心顶流球星
  "lebron-james": { name: "勒布朗·詹姆斯", displayTag: "詹姆斯", aliases: ["詹姆斯", "老詹", "LeBron James", "LeBron"] },
  "stephen-curry": { name: "斯蒂芬·库里", displayTag: "库里", aliases: ["库里", "萌神", "Stephen Curry", "Steph Curry"] },
  "kevin-durant": { name: "凯文·杜兰特", displayTag: "杜兰特", aliases: ["杜兰特", "阿杜", "Kevin Durant", "KD"] },
  "nikola-jokic": { name: "尼古拉·约基奇", displayTag: "约基奇", aliases: ["约基奇", "约老师", "Nikola Jokic", "Nikola Jokić"] },
  "luka-doncic": { name: "卢卡·东契奇", displayTag: "东契奇", aliases: ["东契奇", "卢卡", "Luka Doncic", "Luka Dončić"] },
  "victor-wembanyama": { name: "维克托·文班亚马", displayTag: "文班亚马", aliases: ["文班亚马", "文班", "Victor Wembanyama", "Wemby"] },
  "shai-gilgeous-alexander": { name: "谢伊·吉尔杰斯-亚历山大", displayTag: "亚历山大", aliases: ["亚历山大", "SGA", "Shai Gilgeous-Alexander"] },
  "giannis-antetokounmpo": { name: "扬尼斯·阿德托昆博", displayTag: "字母哥", aliases: ["字母哥", "阿德托昆博", "Giannis Antetokounmpo", "Giannis"] },
  "jayson-tatum": { name: "杰森·塔图姆", displayTag: null, aliases: ["塔图姆", "Jayson Tatum"] },
  "anthony-edwards": { name: "安东尼·爱德华兹", displayTag: null, aliases: ["爱德华兹", "华子", "Anthony Edwards", "Ant-Man"] },
  "anthony-davis": { name: "安东尼·戴维斯", displayTag: null, aliases: ["戴维斯", "浓眉", "Anthony Davis"] },
  "joel-embiid": { name: "乔尔·恩比德", displayTag: null, aliases: ["恩比德", "大帝", "Joel Embiid"] },
  "james-harden": { name: "詹姆斯·哈登", displayTag: null, aliases: ["哈登", "大胡子", "James Harden"] },
  "devin-booker": { name: "德文·布克", displayTag: null, aliases: ["布克", "Devin Booker"] },
  "jimmy-butler": { name: "吉米·巴特勒", displayTag: null, aliases: ["巴特勒", "Jimmy Butler"] },
  "ja-morant": { name: "贾·莫兰特", displayTag: null, aliases: ["莫兰特", "Ja Morant"] },
  "kyrie-irving": { name: "凯里·欧文", displayTag: null, aliases: ["欧文", "Kyrie Irving"] },
  "kawhi-leonard": { name: "科怀·伦纳德", displayTag: null, aliases: ["伦纳德", "小卡", "Kawhi Leonard"] },
};

/**
 * 身份词典：摘要和标题里出现的球队或球星，必须在原文里也出现过，否则退回原标题、丢掉摘要。
 * 对 Heat/Magic/Jazz/Nets/Kings/Suns/Spurs/Bulls/Hawks/Bucks 这类易混淆英文单词要求完整队名或中文名，避免误伤正常英文文章。
 */
export const IDENTITY_LEXICON: ReadonlyArray<{ id: string; name: string; patterns: RegExp[] }> = [
  { id: "lakers", name: "湖人", patterns: [/湖人|Los Angeles Lakers|\bLakers\b|\bLAL\b|Los Angeles/i] },
  { id: "warriors", name: "勇士", patterns: [/勇士|Golden State Warriors|\bWarriors\b|Golden State|\bGSW\b/i] },
  { id: "celtics", name: "凯尔特人", patterns: [/凯尔特人|绿军|Boston Celtics|\bCeltics\b|\bBoston\b|\bBOS\b/i] },
  { id: "nuggets", name: "掘金", patterns: [/掘金|Denver Nuggets|\bNuggets\b|\bDenver\b|\bDEN\b/i] },
  { id: "thunder", name: "雷霆", patterns: [/雷霆|Oklahoma City|\bThunder\b|\bOKC\b/i] },
  { id: "mavericks", name: "独行侠", patterns: [/独行侠|Dallas Mavericks|\bMavericks\b|\bMavs\b|\bDallas\b|\bDAL\b/i] },
  { id: "suns", name: "太阳", patterns: [/太阳|Phoenix Suns|\bSuns\b|\bPhoenix\b|\bPHX\b/i] },
  { id: "bucks", name: "雄鹿", patterns: [/雄鹿|Milwaukee Bucks|\bBucks\b|\bMilwaukee\b|\bMIL\b/i] },
  { id: "clippers", name: "快船", patterns: [/快船|LA Clippers|Los Angeles Clippers|\bClippers\b|\bLAC\b/i] },
  { id: "rockets", name: "火箭", patterns: [/火箭|Houston Rockets|\bRockets\b|\bHouston\b|\bHOU\b/i] },
  { id: "spurs", name: "马刺", patterns: [/马刺|San Antonio Spurs|\bSpurs\b|San Antonio|\bSAS\b/i] },
  { id: "knicks", name: "尼克斯", patterns: [/尼克斯|New York Knicks|\bKnicks\b|New York|\bNYK\b/i] },
  { id: "heat", name: "热火", patterns: [/热火|Miami Heat|\bHeat\b|\bMiami\b|\bMIA\b/i] },
  { id: "sixers", name: "76人", patterns: [/76人|Philadelphia 76ers|\b76ers\b|\bSixers\b|\bPhiladelphia\b|\bPHI\b/i] },
  { id: "cavaliers", name: "骑士", patterns: [/骑士|Cleveland Cavaliers|\bCavaliers\b|\bCavs\b|\bCleveland\b|\bCLE\b/i] },
  { id: "timberwolves", name: "森林狼", patterns: [/森林狼|Minnesota Timberwolves|\bTimberwolves\b|\bWolves\b|\bMinnesota\b|\bMIN\b/i] },
  { id: "grizzlies", name: "灰熊", patterns: [/灰熊|Memphis Grizzlies|\bGrizzlies\b|\bMemphis\b|\bMEM\b/i] },
  { id: "kings", name: "国王", patterns: [/国王|Sacramento Kings|\bKings\b|\bSacramento\b|\bSAC\b/i] },
  { id: "pacers", name: "步行者", patterns: [/步行者|Indiana Pacers|\bPacers\b|\bIndiana\b|\bIND\b/i] },
  { id: "magic", name: "魔术", patterns: [/魔术|Orlando Magic|\bMagic\b|\bOrlando\b|\bORL\b/i] },
  { id: "hawks", name: "老鹰", patterns: [/老鹰|Atlanta Hawks|\bHawks\b|\bAtlanta\b|\bATL\b/i] },
  { id: "bulls", name: "公牛", patterns: [/公牛|Chicago Bulls|\bBulls\b|\bChicago\b|\bCHI\b/i] },
  { id: "nets", name: "篮网", patterns: [/篮网|Brooklyn Nets|\bNets\b|\bBrooklyn\b|\bBKN\b/i] },
  { id: "raptors", name: "猛龙", patterns: [/猛龙|Toronto Raptors|\bRaptors\b|\bToronto\b|\bTOR\b/i] },
  { id: "pistons", name: "活塞", patterns: [/活塞|Detroit Pistons|\bPistons\b|\bDetroit\b|\bDET\b/i] },
  { id: "hornets", name: "黄蜂", patterns: [/黄蜂|Charlotte Hornets|\bHornets\b|\bCharlotte\b|\bCHA\b/i] },
  { id: "wizards", name: "奇才", patterns: [/奇才|Washington Wizards|\bWizards\b|\bWashington\b|\bWAS\b/i] },
  { id: "pelicans", name: "鹈鹕", patterns: [/鹈鹕|New Orleans Pelicans|\bPelicans\b|New Orleans|\bNOP\b/i] },
  { id: "jazz", name: "爵士", patterns: [/爵士|Utah Jazz|\bJazz\b|\bUtah\b|\bUTA\b/i] },
  { id: "blazers", name: "开拓者", patterns: [/开拓者|Portland Trail Blazers|\bTrail Blazers\b|\bBlazers\b|\bPortland\b|\bPOR\b/i] },
  { id: "lebron-james", name: "詹姆斯", patterns: [/詹姆斯|老詹|\bLeBron\b/i] },
  { id: "stephen-curry", name: "库里", patterns: [/库里|\b(?:Stephen|Steph)?\s*Curry\b/i] },
  { id: "kevin-durant", name: "杜兰特", patterns: [/杜兰特|\bKevin Durant\b|\bDurant\b|\bKD\b/i] },
  { id: "nikola-jokic", name: "约基奇", patterns: [/约基奇|约老师|\bJokic\b|\bJokić\b/i] },
  { id: "luka-doncic", name: "东契奇", patterns: [/东契奇|\bDoncic\b|\bDončić\b|\bLuka\b/i] },
  { id: "victor-wembanyama", name: "文班亚马", patterns: [/文班|\bWembanyama\b|\bWemby\b/i] },
  { id: "shai-gilgeous-alexander", name: "亚历山大", patterns: [/亚历山大|\bGilgeous-Alexander\b|\bSGA\b/i] },
  { id: "giannis-antetokounmpo", name: "字母哥", patterns: [/字母哥|阿德托昆博|\bGiannis\b|\bAntetokounmpo\b/i] },
  { id: "anthony-davis", name: "戴维斯", patterns: [/戴维斯|浓眉|\bAnthony Davis\b|\bAD\b/i] },
];

/** 这些域名上的文章，发布方就是对应的官方主体。 */
export const PUBLISHER_DOMAINS: ReadonlyArray<{ entityId: string; domains: readonly string[] }> = [
  { entityId: "nba-league", domains: ["nba.com"] },
];

/** 原文里的这些写法也算提到了对应主体。 */
export const IDENTITY_CONTEXT_ALIASES: ReadonlyArray<{ entityId: string; pattern: RegExp }> = [
  { entityId: "nba-league", pattern: /@NBA\b/i },
];

/**
 * 行业事件聚簇词表（注入共享引擎 packages/backend/src/events/signature.ts）。
 */
export const GROUPING_PACK = {
  entities: [
    { id: "nba-league", pattern: /\bNBA\b|NBA官方|亚当·萧华|萧华|Adam\s+Silver/i },
    { id: "lakers", pattern: /湖人|Los Angeles Lakers|\bLakers\b|\bLAL\b/i },
    { id: "warriors", pattern: /勇士|Golden State Warriors|\bWarriors\b|\bGSW\b/i },
    { id: "celtics", pattern: /凯尔特人|绿军|Boston Celtics|\bCeltics\b/i },
    { id: "nuggets", pattern: /掘金|Denver Nuggets|\bNuggets\b/i },
    { id: "thunder", pattern: /雷霆|Oklahoma City Thunder|\bOKC\b/i },
    { id: "mavericks", pattern: /独行侠|Dallas Mavericks|\bMavericks\b|\bMavs\b/i },
    { id: "suns", pattern: /太阳|Phoenix Suns|\bPHX\b/i },
    { id: "bucks", pattern: /雄鹿|Milwaukee Bucks/i },
    { id: "clippers", pattern: /快船|LA Clippers|Los Angeles Clippers|\bClippers\b/i },
    { id: "rockets", pattern: /火箭|Houston Rockets|\bRockets\b/i },
    { id: "spurs", pattern: /马刺|San Antonio Spurs/i },
    { id: "knicks", pattern: /尼克斯|New York Knicks|\bKnicks\b/i },
    { id: "heat", pattern: /热火|Miami Heat/i },
    { id: "sixers", pattern: /76人|Philadelphia 76ers|\b76ers\b|\bSixers\b/i },
    { id: "cavaliers", pattern: /骑士|Cleveland Cavaliers|\bCavaliers\b|\bCavs\b/i },
    { id: "timberwolves", pattern: /森林狼|Minnesota Timberwolves|\bTimberwolves\b/i },
    { id: "grizzlies", pattern: /灰熊|Memphis Grizzlies|\bGrizzlies\b/i },
    { id: "kings", pattern: /国王|Sacramento Kings/i },
    { id: "pacers", pattern: /步行者|Indiana Pacers|\bPacers\b/i },
    { id: "magic", pattern: /魔术|Orlando Magic/i },
    { id: "hawks", pattern: /老鹰|Atlanta Hawks/i },
    { id: "bulls", pattern: /公牛|Chicago Bulls/i },
    { id: "nets", pattern: /篮网|Brooklyn Nets/i },
    { id: "raptors", pattern: /猛龙|Toronto Raptors|\bRaptors\b/i },
    { id: "pistons", pattern: /活塞|Detroit Pistons|\bPistons\b/i },
    { id: "hornets", pattern: /黄蜂|Charlotte Hornets|\bHornets\b/i },
    { id: "wizards", pattern: /奇才|Washington Wizards|\bWizards\b/i },
    { id: "pelicans", pattern: /鹈鹕|New Orleans Pelicans|\bPelicans\b/i },
    { id: "jazz", pattern: /爵士|Utah Jazz/i },
    { id: "blazers", pattern: /开拓者|Portland Trail Blazers|\bTrail Blazers\b|\bBlazers\b/i },
    { id: "lebron-james", pattern: /詹姆斯|老詹|\bLeBron\b/i },
    { id: "stephen-curry", pattern: /库里|\bCurry\b/i },
    { id: "kevin-durant", pattern: /杜兰特|\bDurant\b/i },
    { id: "nikola-jokic", pattern: /约基奇|约老师|\bJokic\b|\bJokić\b/i },
    { id: "luka-doncic", pattern: /东契奇|\bDoncic\b|\bDončić\b/i },
    { id: "victor-wembanyama", pattern: /文班|\bWembanyama\b|\bWemby\b/i },
    { id: "shai-gilgeous-alexander", pattern: /亚历山大|\bGilgeous-Alexander\b|\bSGA\b/i },
    { id: "giannis-antetokounmpo", pattern: /字母哥|阿德托昆博|\bGiannis\b|\bAntetokounmpo\b/i },
    { id: "jayson-tatum", pattern: /塔图姆|\bTatum\b/i },
    { id: "anthony-edwards", pattern: /爱德华兹|\bAnthony Edwards\b/i },
    { id: "anthony-davis", pattern: /浓眉|安东尼·戴维斯|\bAnthony Davis\b/i },
    { id: "joel-embiid", pattern: /恩比德|\bEmbiid\b/i },
    { id: "james-harden", pattern: /哈登|\bJames Harden\b/i },
    { id: "devin-booker", pattern: /布克|\bBooker\b/i },
    { id: "jimmy-butler", pattern: /巴特勒|\bJimmy Butler\b/i },
    { id: "ja-morant", pattern: /莫兰特|\bMorant\b/i },
    { id: "kyrie-irving", pattern: /欧文|\bKyrie\b/i },
    { id: "kawhi-leonard", pattern: /伦纳德|\bKawhi\b/i },
  ],
  productFamilies: [
    "all[- ]star",
    "play[- ]in",
    "nba[- ]cup",
    "trade[- ]deadline",
    "nba[- ]draft",
    "summer[- ]league",
    "l2m",
    "mvp",
    "dpoy",
    "fmvp",
  ],
  familyAliases: {},
  ambiguousBareFamilies: [],
  hostSurfaces: [
    /\b(all[- ]star|nba\s+cup|play[- ]in|summer\s+league|trade\s+deadline|nba\s+draft|l2m\s+report)\b/gi,
  ],
  benchmarks: [
    { id: "mvp-ladder", pattern: /\bmvp\s*ladder\b|MVP\s*榜|MVP\s*梯队/i },
    { id: "power-rankings", pattern: /\bpower\s*rankings?\b|战力榜/i },
    { id: "dpoy-ladder", pattern: /\bdpoy\s*ladder\b|最佳防守榜/i },
    { id: "rookie-ladder", pattern: /\brookie\s*ladder\b|新秀榜/i },
    { id: "all-star-voting", pattern: /\ball[- ]star\s*voting\b|全明星票选/i },
  ],
  researchOrgs: ["espn", "the athletic", "bleacher report", "hoopshype", "basketball-reference", "cleaning the glass", "spotrac"],
  rollingUrlPrefixes: [
    "https://www.nba.com/news/injury-report",
    "https://www.espn.com/nba/injuries",
    "https://www.nba.com/news/power-rankings",
  ],
} as const satisfies {
  readonly entities: ReadonlyArray<{ readonly id: string; readonly pattern: RegExp }>;
  readonly productFamilies: readonly string[];
  readonly familyAliases?: Readonly<Record<string, string>>;
  readonly ambiguousBareFamilies?: readonly string[];
  readonly hostSurfaces: readonly RegExp[];
  readonly benchmarks: ReadonlyArray<{ readonly id: string; readonly pattern: RegExp }>;
  readonly researchOrgs: readonly string[];
  readonly rollingUrlPrefixes: readonly string[];
};
