// Canonical 30-team and featured-star metadata aligned with industry/taxonomy.ts topic slugs.
import { beijingParts } from "@aihot/contracts/time";

export interface TeamMeta {
  teamId: string;
  abbr: string;
  aliases?: readonly string[];
  slug: string;
  nameZh: string;
  nameEn: string;
  conference: "East" | "West";
  division: string;
  colorHex: string;
  logoUrl: string;
  popular: boolean;
}

const espnLogo = (abbr: string) => `https://a.espncdn.com/i/teamlogos/nba/500/${abbr.toLowerCase()}.png`;

export const NBA_TEAMS: readonly TeamMeta[] = [
  // East - Atlantic
  { teamId: "2", abbr: "BOS", slug: "celtics", nameZh: "波士顿凯尔特人", nameEn: "Boston Celtics", conference: "East", division: "Atlantic", colorHex: "#007A33", logoUrl: espnLogo("bos"), popular: true },
  { teamId: "17", abbr: "BKN", slug: "nets", nameZh: "布鲁克林篮网", nameEn: "Brooklyn Nets", conference: "East", division: "Atlantic", colorHex: "#000000", logoUrl: espnLogo("bkn"), popular: false },
  { teamId: "18", abbr: "NYK", aliases: ["NY"], slug: "knicks", nameZh: "纽约尼克斯", nameEn: "New York Knicks", conference: "East", division: "Atlantic", colorHex: "#006BB6", logoUrl: espnLogo("ny"), popular: true },
  { teamId: "20", abbr: "PHI", slug: "sixers", nameZh: "费城76人", nameEn: "Philadelphia 76ers", conference: "East", division: "Atlantic", colorHex: "#006BB6", logoUrl: espnLogo("phi"), popular: true },
  { teamId: "28", abbr: "TOR", slug: "raptors", nameZh: "多伦多猛龙", nameEn: "Toronto Raptors", conference: "East", division: "Atlantic", colorHex: "#CE1141", logoUrl: espnLogo("tor"), popular: false },

  // East - Central
  { teamId: "4", abbr: "CHI", slug: "bulls", nameZh: "芝加哥公牛", nameEn: "Chicago Bulls", conference: "East", division: "Central", colorHex: "#CE1141", logoUrl: espnLogo("chi"), popular: false },
  { teamId: "5", abbr: "CLE", slug: "cavaliers", nameZh: "克利夫兰骑士", nameEn: "Cleveland Cavaliers", conference: "East", division: "Central", colorHex: "#860038", logoUrl: espnLogo("cle"), popular: true },
  { teamId: "8", abbr: "DET", slug: "pistons", nameZh: "底特律活塞", nameEn: "Detroit Pistons", conference: "East", division: "Central", colorHex: "#C8102E", logoUrl: espnLogo("det"), popular: false },
  { teamId: "11", abbr: "IND", slug: "pacers", nameZh: "印第安纳步行者", nameEn: "Indiana Pacers", conference: "East", division: "Central", colorHex: "#002D62", logoUrl: espnLogo("ind"), popular: false },
  { teamId: "15", abbr: "MIL", slug: "bucks", nameZh: "密尔沃基雄鹿", nameEn: "Milwaukee Bucks", conference: "East", division: "Central", colorHex: "#00471B", logoUrl: espnLogo("mil"), popular: true },

  // East - Southeast
  { teamId: "1", abbr: "ATL", slug: "hawks", nameZh: "亚特兰大老鹰", nameEn: "Atlanta Hawks", conference: "East", division: "Southeast", colorHex: "#E03A3E", logoUrl: espnLogo("atl"), popular: false },
  { teamId: "30", abbr: "CHA", slug: "hornets", nameZh: "夏洛特黄蜂", nameEn: "Charlotte Hornets", conference: "East", division: "Southeast", colorHex: "#1D1160", logoUrl: espnLogo("cha"), popular: false },
  { teamId: "14", abbr: "MIA", slug: "heat", nameZh: "迈阿密热火", nameEn: "Miami Heat", conference: "East", division: "Southeast", colorHex: "#98002E", logoUrl: espnLogo("mia"), popular: true },
  { teamId: "19", abbr: "ORL", slug: "magic", nameZh: "奥兰多魔术", nameEn: "Orlando Magic", conference: "East", division: "Southeast", colorHex: "#0077C0", logoUrl: espnLogo("orl"), popular: false },
  { teamId: "27", abbr: "WAS", aliases: ["WSH"], slug: "wizards", nameZh: "华盛顿奇才", nameEn: "Washington Wizards", conference: "East", division: "Southeast", colorHex: "#002B5C", logoUrl: espnLogo("wsh"), popular: false },

  // West - Northwest
  { teamId: "7", abbr: "DEN", slug: "nuggets", nameZh: "丹佛掘金", nameEn: "Denver Nuggets", conference: "West", division: "Northwest", colorHex: "#0E2240", logoUrl: espnLogo("den"), popular: true },
  { teamId: "16", abbr: "MIN", slug: "timberwolves", nameZh: "明尼苏达森林狼", nameEn: "Minnesota Timberwolves", conference: "West", division: "Northwest", colorHex: "#0C2340", logoUrl: espnLogo("min"), popular: true },
  { teamId: "25", abbr: "OKC", slug: "thunder", nameZh: "俄克拉荷马雷霆", nameEn: "Oklahoma City Thunder", conference: "West", division: "Northwest", colorHex: "#007AC1", logoUrl: espnLogo("okc"), popular: true },
  { teamId: "22", abbr: "POR", slug: "blazers", nameZh: "波特兰开拓者", nameEn: "Portland Trail Blazers", conference: "West", division: "Northwest", colorHex: "#E03A3E", logoUrl: espnLogo("por"), popular: false },
  { teamId: "26", abbr: "UTA", aliases: ["UTAH"], slug: "jazz", nameZh: "犹他爵士", nameEn: "Utah Jazz", conference: "West", division: "Northwest", colorHex: "#002B5C", logoUrl: espnLogo("utah"), popular: false },

  // West - Pacific
  { teamId: "9", abbr: "GSW", aliases: ["GS"], slug: "warriors", nameZh: "金州勇士", nameEn: "Golden State Warriors", conference: "West", division: "Pacific", colorHex: "#1D428A", logoUrl: espnLogo("gs"), popular: true },
  { teamId: "12", abbr: "LAC", slug: "clippers", nameZh: "洛杉矶快船", nameEn: "LA Clippers", conference: "West", division: "Pacific", colorHex: "#C8102E", logoUrl: espnLogo("lac"), popular: true },
  { teamId: "13", abbr: "LAL", slug: "lakers", nameZh: "洛杉矶湖人", nameEn: "Los Angeles Lakers", conference: "West", division: "Pacific", colorHex: "#552583", logoUrl: espnLogo("lal"), popular: true },
  { teamId: "21", abbr: "PHX", slug: "suns", nameZh: "菲尼克斯太阳", nameEn: "Phoenix Suns", conference: "West", division: "Pacific", colorHex: "#1D1160", logoUrl: espnLogo("phx"), popular: true },
  { teamId: "23", abbr: "SAC", slug: "kings", nameZh: "萨克拉门托国王", nameEn: "Sacramento Kings", conference: "West", division: "Pacific", colorHex: "#5A2D81", logoUrl: espnLogo("sac"), popular: false },

  // West - Southwest
  { teamId: "6", abbr: "DAL", slug: "mavericks", nameZh: "达拉斯独行侠", nameEn: "Dallas Mavericks", conference: "West", division: "Southwest", colorHex: "#00538C", logoUrl: espnLogo("dal"), popular: true },
  { teamId: "10", abbr: "HOU", slug: "rockets", nameZh: "休斯顿火箭", nameEn: "Houston Rockets", conference: "West", division: "Southwest", colorHex: "#CE1141", logoUrl: espnLogo("hou"), popular: true },
  { teamId: "29", abbr: "MEM", slug: "grizzlies", nameZh: "孟菲斯灰熊", nameEn: "Memphis Grizzlies", conference: "West", division: "Southwest", colorHex: "#5D76A9", logoUrl: espnLogo("mem"), popular: false },
  { teamId: "3", abbr: "NOP", aliases: ["NO"], slug: "pelicans", nameZh: "新奥尔良鹈鹕", nameEn: "New Orleans Pelicans", conference: "West", division: "Southwest", colorHex: "#0C2340", logoUrl: espnLogo("no"), popular: false },
  { teamId: "24", abbr: "SAS", aliases: ["SA"], slug: "spurs", nameZh: "圣安东尼奥马刺", nameEn: "San Antonio Spurs", conference: "West", division: "Southwest", colorHex: "#000000", logoUrl: espnLogo("sa"), popular: true },
];

const byId = new Map(NBA_TEAMS.map((t) => [t.teamId, t]));
const bySlug = new Map(NBA_TEAMS.map((t) => [t.slug, t]));
const byAbbr = new Map<string, TeamMeta>();
for (const team of NBA_TEAMS) {
  byAbbr.set(team.abbr, team);
  for (const alias of team.aliases ?? []) byAbbr.set(alias, team);
}

export function findTeamById(id: string | null | undefined): TeamMeta | null {
  return id ? (byId.get(id) ?? null) : null;
}

export function findTeamBySlug(slug: string | null | undefined): TeamMeta | null {
  return slug ? (bySlug.get(slug.toLowerCase()) ?? null) : null;
}

export function findTeamByAbbr(abbr: string | null | undefined): TeamMeta | null {
  return abbr ? (byAbbr.get(abbr.trim().toUpperCase()) ?? null) : null;
}

export function resolveTeamMeta(ref: { id?: string | null; abbr?: string | null }): TeamMeta | null {
  return findTeamById(ref.id) ?? findTeamByAbbr(ref.abbr);
}

/** Featured star slugs matching industry/taxonomy.ts ENTITIES, keyed by normalized English name. */
export const STAR_PLAYER_META: Readonly<Record<string, { slug: string; nameZh: string }>> = {
  "lebron james": { slug: "lebron-james", nameZh: "勒布朗·詹姆斯" },
  "stephen curry": { slug: "stephen-curry", nameZh: "斯蒂芬·库里" },
  "kevin durant": { slug: "kevin-durant", nameZh: "凯文·杜兰特" },
  "nikola jokic": { slug: "nikola-jokic", nameZh: "尼古拉·约基奇" },
  "luka doncic": { slug: "luka-doncic", nameZh: "卢卡·东契奇" },
  "victor wembanyama": { slug: "victor-wembanyama", nameZh: "维克托·文班亚马" },
  "shai gilgeous-alexander": { slug: "shai-gilgeous-alexander", nameZh: "谢伊·吉尔杰斯-亚历山大" },
  "giannis antetokounmpo": { slug: "giannis-antetokounmpo", nameZh: "扬尼斯·阿德托昆博" },
  "jayson tatum": { slug: "jayson-tatum", nameZh: "杰森·塔图姆" },
  "anthony edwards": { slug: "anthony-edwards", nameZh: "安东尼·爱德华兹" },
  "anthony davis": { slug: "anthony-davis", nameZh: "安东尼·戴维斯" },
  "joel embiid": { slug: "joel-embiid", nameZh: "乔尔·恩比德" },
  "james harden": { slug: "james-harden", nameZh: "詹姆斯·哈登" },
  "devin booker": { slug: "devin-booker", nameZh: "德文·布克" },
  "jimmy butler": { slug: "jimmy-butler", nameZh: "吉米·巴特勒" },
  "ja morant": { slug: "ja-morant", nameZh: "贾·莫兰特" },
  "kyrie irving": { slug: "kyrie-irving", nameZh: "凯里·欧文" },
  "kawhi leonard": { slug: "kawhi-leonard", nameZh: "科怀·伦纳德" },
};

export function normalizePlayerName(nameEn: string): string {
  return nameEn
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function starPlayerMetaForName(nameEn: string): { slug: string; nameZh: string } | null {
  return STAR_PLAYER_META[normalizePlayerName(nameEn)] ?? null;
}

export function currentNbaSeasonLabel(now = new Date()): string {
  const { year, month } = beijingParts(now);
  const startYear = month >= 9 ? year : year - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}
