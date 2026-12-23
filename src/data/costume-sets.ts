// 从现有 costume_atlas.json 派生"套装"维度分类。
// 不修改数据；纯函数：输入 categories[]，输出 { default, events, themes }。

const SUFFIXES = [
  '小屋', '木牌', '栅栏', '塔', '仓库', '街道',
  '狗屋', '围栏', '篱栏', '粮仓', '步道', '迎宾牌', '府邸',
];

function stripGoldPrefix(name: string): string {
  return name.startsWith('黄金·') ? name.slice(3) : name;
}

function parseBasePrefix(name: string): string {
  const n = stripGoldPrefix(name);
  for (const s of SUFFIXES) {
    if (n.endsWith(s) && n.length > s.length) return n.slice(0, -s.length);
  }
  return n;
}

// 手动把"视觉/主题上属于同一套"的前缀合并到目标套。
// 数据中前缀可能略有差异（如"金穗御景"与"金穗至尊"），按用户要求合并。
const SET_ALIASES: Record<string, string> = {
  '金穗御景': '金穗至尊',
  '哈哈南瓜塔': '哈哈南瓜',
  '月华宝荷': '枕水听荷',
  // 远山是 v90（川蜀纪行）新开的装扮大类，默认件与活动件合到同一套展示
  '默认远山': '远山',
  '四川远山': '远山', // v90~v95 的旧名
  '川蜀远山': '远山', // v96 起 ItemInfo 改名（四川远山 → 川蜀远山）
  // v98 雪乡围炉 8 件套：远山件名为「梦幻雪乡」，并进雪乡围炉套（8 件）；雪乡盆栽是套外单件，不并
  '梦幻雪乡': '雪乡围炉',
};

// 少数「默认件」因为所属大类是本次新开的，抽出来跟活动件并成一套排在前面，
// 而不是沉到最底下的「默认系列」里（否则玩家根本注意不到多了远山这个类目）。
const DEFAULT_PROMOTED = new Set(['默认远山']);

// 本次新开的装扮大类 —— 功能分类视图里置顶（无标记的按 SkinTypeCfg 原顺序）
export const NEW_CATEGORIES = new Set(['远山']);

function canonicalSetName(name: string): string {
  return SET_ALIASES[name] || name;
}

const NON_EVENT_KEYWORDS = new Set(['商店', '装扮']);

function parseEventName(desc: string): string | null {
  const m = desc.match(/【([^】]+)】/);
  if (!m) return null;
  if (NON_EVENT_KEYWORDS.has(m[1])) return null;
  return m[1];
}

// 活动归属：默认从 desc 的【活动名】取；
// 但当前装扮的 desc 恒等于 name（历史数据如此，全量改成活动名会把「套装分类」整体重构成按活动分组），
// 所以当期活动新上线的单件装扮用 groupAs='event' + event 显式标记，只影响这些条目。
function eventOf(item: CostumeItem): string | null {
  if (item.groupAs === 'event' && item.event) return item.event;
  return parseEventName(item.desc);
}

// 顶级 section 排序键：YYYY-MM(-DD)。仅在「发布序号」相同时作为次级依据。
const EVENT_DATES: Record<string, string> = {
  // v98 雪乡围炉（12-24 10:00 开）—— 当期活动新品置顶
  '雪乡围炉': '2026-12-24',
  // v90 上线的远山类目放在最前：7 件熊猫汤泉占满首屏，远山若按 release 排会沉到中段看不见
  '远山': '2026-12-04',
  '熊猫汤泉': '2026-12',
  '以薯换福': '2026-12',
  '荷风十里蝉初鸣': '2026-06',
  '夏野农家': '2026-05-30',
  '南瓜乐翻天': '2026-05',
};

// 顶级 section：活动套 or 主题套
export type TopSection =
  | { kind: 'event'; event: EventGroup }
  | { kind: 'theme'; set: CostumeSet };

// ── 发布顺序推断 ─────────────────────────────────────────────
// 装扮图标路径形如 extraRes/gui/texture/skinDetail/img_skin_house_9.png，
// 末尾数字是该部位的发布序号（越大越新，如 比熊乐园=8/9、哈哈南瓜=1）。
// 用它推断发布顺序，新装扮上线后会自动排到最前，无需手工维护日期表。
const RELEASE_RE = /img_skin_[a-z]+_(\d+)/i;

export function itemReleaseIndex(item: { img?: string }): number {
  const m = (item.img || '').match(RELEASE_RE);
  return m ? parseInt(m[1], 10) : 0;
}

function sectionReleaseIndex(items: Array<{ img?: string }>): number {
  return items.reduce((mx, it) => Math.max(mx, itemReleaseIndex(it)), 0);
}

export function buildOrderedSections(
  events: EventGroup[],
  themes: CostumeSet[]
): TopSection[] {
  const items: { release: number; date: string; section: TopSection }[] = [
    ...events.map(e => ({
      release: sectionReleaseIndex(e.sets.flatMap(s => s.items)),
      date: EVENT_DATES[e.name] || '0000-00',
      section: { kind: 'event', event: e } as TopSection,
    })),
    ...themes.map(s => ({
      release: sectionReleaseIndex(s.items),
      date: EVENT_DATES[s.name] || '0000-00',
      section: { kind: 'theme', set: s } as TopSection,
    })),
  ];
  // 主序：有明确活动日期的置顶（当期活动新品必须第一眼看到）；
  // 其次按日期降序；其余按发布序号降序（新装扮自动靠前）。
  return items
    .sort((a, b) => {
      const aDated = a.date !== '0000-00';
      const bDated = b.date !== '0000-00';
      if (aDated !== bDated) return aDated ? -1 : 1;
      if (aDated && bDated && b.date !== a.date) return b.date.localeCompare(a.date);
      if (b.release !== a.release) return b.release - a.release;
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return 0;
    })
    .map(x => x.section);
}

export interface CostumeItem {
  name: string;
  tag: string;
  desc: string;
  img: string;
  category: string;
  /** 道具 id（ItemInfo 里 type=18 的装扮道具） */
  itemId?: number;
  /** 所属活动（从道具描述【活动名】提取） */
  event?: string;
  /** 品质 1 普通 / 2 稀有 / 3 珍品 / 4 天工 */
  rarity?: number;
  /** 售价；limit 为活动商店的永久限购件数 */
  price?: { id: number; cur: string; n: number; limit?: number };
  /** 'event' = 该件在「套装分类」里按活动归组（当期活动单件新品） */
  groupAs?: 'event';
}

export interface CostumeSet {
  name: string;
  items: CostumeItem[];
}

export interface EventGroup {
  name: string;
  sets: CostumeSet[];
}

export interface GroupedCostumes {
  default: CostumeSet;
  events: EventGroup[];
  themes: CostumeSet[];
}

export function groupCostumesBySet(
  categories: Array<{ name: string; items: Array<Omit<CostumeItem, 'category'>> }>
): GroupedCostumes {
  const allItems: CostumeItem[] = categories.flatMap(c =>
    c.items.map(i => ({ ...i, category: c.name }))
  );

  const defaultItems: CostumeItem[] = [];
  const eventMap = new Map<string, Map<string, CostumeItem[]>>();
  const themeMap = new Map<string, CostumeItem[]>();

  // Pass 1: 先按 desc 中的【活动名】建立 event -> set 索引。
  // 这让 pass 2 中 desc 缺活动名、但 alias 后能合并到已有活动套的 item 自动归位。
  for (const item of allItems) {
    if (item.tag === '默认' && !DEFAULT_PROMOTED.has(item.name)) continue;
    const event = eventOf(item);
    if (!event) continue;
    const prefix = canonicalSetName(parseBasePrefix(item.name));
    if (!eventMap.has(event)) eventMap.set(event, new Map());
    const setMap = eventMap.get(event)!;
    if (!setMap.has(prefix)) setMap.set(prefix, []);
    setMap.get(prefix)!.push(item);
  }

  // Pass 2: 处理 tag=默认 和 desc 无【活动名】的。
  // 当 SET_ALIASES 把 prefix 改名后，先看改名结果是否已在 event 下；若否则入主题套。
  const findEventForSet = (setName: string): string | null => {
    for (const [evName, setMap] of eventMap) {
      if (setMap.has(setName)) return evName;
    }
    return null;
  };

  for (const item of allItems) {
    if (item.tag === '默认' && !DEFAULT_PROMOTED.has(item.name)) {
      defaultItems.push(item);
      continue;
    }
    if (eventOf(item)) continue;  // pass 1 已处理
    const prefix = canonicalSetName(parseBasePrefix(item.name));
    const ev = findEventForSet(prefix);
    if (ev) {
      eventMap.get(ev)!.get(prefix)!.push(item);
    } else {
      if (!themeMap.has(prefix)) themeMap.set(prefix, []);
      themeMap.get(prefix)!.push(item);
    }
  }

  const events: EventGroup[] = Array.from(eventMap.entries()).map(([name, setMap]) => ({
    name,
    sets: Array.from(setMap.entries()).map(([name, items]) => ({ name, items })),
  }));

  const themes: CostumeSet[] = Array.from(themeMap.entries())
    .map(([name, items]) => ({ name, items }))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh'));

  return {
    default: { name: '默认系列', items: defaultItems },
    events,
    themes,
  };
}
