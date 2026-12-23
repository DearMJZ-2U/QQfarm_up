import React from 'react';
import { createPortal } from 'react-dom';
import { Leaf, ArrowRight } from 'lucide-react';
import seedMapping from '../data/seed_mapping.json';
import plantData from '../data/Plant.json';
import itemsData from '../data/items.json';
import releaseBatches from '../data/release_batches.json';
import costumeData from '../data/costume_atlas.json';
import landsData from '../data/lands_atlas.json';
import mutationData from '../data/mutation_atlas.json';

const BASE = (import.meta as any).env?.BASE_URL || '/';
const CLEAN_BASE = BASE.endsWith('/') ? BASE : BASE + '/';

// ── 种子映射 ──────────────────────────────────────────────

const seedImageMap: Record<number, string> = {};
const seedNameImageMap: Record<string, string> = {};
const seedCropNumber: Record<number, number> = {};
const seedNameMap: Record<number, string> = {};
for (const m of seedMapping) {
  const sid = Number(m.seedId);
  if (sid > 0 && m.fileName) seedImageMap[sid] = m.fileName;
  if (m.name && m.fileName && m.name !== '未知') seedNameImageMap[m.name] = m.fileName;
  if (sid > 0 && m.cropNumber) seedCropNumber[sid] = m.cropNumber;
  if (sid > 0 && m.name && m.name !== '未知') seedNameMap[sid] = m.name;
}

// 黄金作物 seedId → cropId 映射（修复 29xxx 教程种子的 cropNum 问题）
const goldCropNumMap: Record<number, number> = (() => {
  const map: Record<number, number> = {};
  const ga = (mutationData as any).goldenAtlas;
  if (ga) {
    for (const key of ['goldenFruit', 'costumeFruit', 'eventFruit'] as const) {
      for (const item of ga[key] || []) {
        if (item.seedId && item.cropId) {
          map[item.seedId] = item.cropId;
        }
      }
    }
  }
  return map;
})();

function getCropNum(seedId: number): number {
  return goldCropNumMap[seedId] || seedCropNumber[seedId] || (seedId % 10000);
}

function getSeedName(seedId: number): string {
  return seedNameMap[seedId] || '';
}

// ── 种子「新旧」排序 ───────────────────────────────────
// items.json 种子分类的 releaseOrder 是发布日期（YYYYMMDD），0 = 最早那批（没有日期）。
// 排行榜「同值合并」选代表行、清单排序都按这个走：新的在前，避免一屏全是内测/已下架的老种子。
const SEED_RELEASE_ORDER: Record<number, number> = (() => {
  const out: Record<number, number> = {};
  const cat = ((itemsData as any).categories || []).find((c: any) => c.name === '种子');
  for (const it of cat?.items || []) out[Number(it.id)] = Number(it.releaseOrder) || 0;
  return out;
})();

/** 发布期数：YYYYMMDD；0 表示无发布记录（最早） */
export function seedReleaseOrder(seedId: number): number {
  return SEED_RELEASE_ORDER[Number(seedId)] || 0;
}

/**
 * 「更新的种子优先」比较器（返回值 >0 表示 a 该排后面）：
 *   1) 有发布日期的新的在前
 *   2) 同期发布时，常驻（可在商店买）排在活动限定前，避免过期活动种子占位
 *   3) 最后 seedId 大的在前（新 id 一般是后加的）
 */
export function compareSeedNewest(a: any, b: any): number {
  const oa = seedReleaseOrder(a.seedId), ob = seedReleaseOrder(b.seedId);
  if (oa !== ob) return ob - oa;
  const ea = a.specialReason === '活动限定' ? 1 : 0;
  const eb = b.specialReason === '活动限定' ? 1 : 0;
  if (ea !== eb) return ea - eb;
  return Number(b.seedId) - Number(a.seedId);
}

/** 最新一批发布（release_batches.latest）的种子 id，用于榜单打「新」标 */
export const LATEST_SEED_IDS: Set<number> = new Set(
  (((releaseBatches as any).batches || [])
    .find((b: any) => b.date === (releaseBatches as any).latest)?.seedIds || []).map(Number)
);

// ── 通用多级图片组件 ────────────────────────────────────

function MultiImage({ urls, alt, size, className = '', rounded = false, pixel = false, boxSize = false, eager = false }: {
  urls: string[];
  alt: string;
  size?: number;
  className?: string;
  rounded?: boolean;
  pixel?: boolean;
  boxSize?: boolean;
  eager?: boolean;
}) {
  const [idx, setIdx] = React.useState(0);
  const hasSize = (className === '' || boxSize) && size != null;
  const sizeStyle = hasSize ? { width: size, height: size } : undefined;
  if (idx >= urls.length) {
    return (
      <div className={`inline-flex items-center justify-center shrink-0 ${rounded ? 'rounded-lg' : 'rounded-full'} ${className}`}
        style={hasSize ? { background: 'var(--bg-2)', width: size, height: size } : { background: 'var(--bg-2)' }}>
        <Leaf size={(size ?? 32) * 0.5} style={{ color: 'var(--leaf)', opacity: 0.5 }} />
      </div>
    );
  }
  return (
    <img src={urls[idx]} alt={alt}
      className={`object-contain shrink-0 ${rounded ? 'rounded-lg' : ''} ${pixel ? 'pixel-art' : ''} ${className}`}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      style={sizeStyle}
      onError={() => setIdx(idx + 1)}
    />
  );
}

// ── 种子图片 ──────────────────────────────────────────────
// 统一展示 **Seed 图（种子 / 单品图标）**：居中、留白一致、不带土壤，
// 卡片网格里尺寸整齐；成熟阶段图（phase 6）是整株带土的大构图，只作兜底。
//
// ⚠️ 白名单只用来兜「Seed 图缺失/不可见」的例外，默认必须为空。
//    琉璃宝荷(21032)、哈哈南瓜(20416) 曾因 Seed 图几乎不可见进过这里，
//    现在 CDN 的 Seed 图都清晰可辨（哈哈南瓜的 Seed 档就是完整南瓜），均已移出。
//    要往这里加东西前，先打开 public/seed_images_named/<id>_..._Seed.png 看一眼。
const MATURE_FORCE_SEED_IDS = new Set<number>([]);

// 尺寸约定：
//   - 传 size={n}  → 固定 n×n 像素（CropImage 传 boxSize，尺寸恒生效）
//   - 不传 size    → 尺寸交给 className 的响应式类（如 "w-20 h-20 sm:w-32 sm:h-32"）
//     注意：不传时**不能**注入内联 width/height，否则会盖掉 Tailwind 响应式类，
//     导致图片被钉死在默认尺寸上（曾因此把图鉴/道具的图缩成 32px）
export function CropImage({ seedId, name, size, className = '' }: {
  seedId?: number; name: string; size?: number; className?: string;
}) {
  const sid = seedId || 0;
  const cn = sid ? getCropNum(sid) : 0;
  const sname = sid ? getSeedName(sid) : name;
  const fileName = (sid && seedImageMap[sid]) || seedNameImageMap[name];
  // 本地 phase 6 文件：把 Seed.png 换成 6.png
  const matureLocal = fileName ? fileName.replace(/_Seed\.png$/, '_6.png') : '';
  const forceMature = sid > 0 && MATURE_FORCE_SEED_IDS.has(sid);

  const urls: string[] = [];
  if (forceMature) {
    // 白名单作物：直接用成熟图
    if (matureLocal && matureLocal !== fileName) {
      urls.push(`${CLEAN_BASE}seed_images_named/${matureLocal}`);
    }
  } else {
    // 1) 本地 Seed 图（默认展示种子阶段）
    if (fileName) urls.push(`${CLEAN_BASE}seed_images_named/${fileName}`);
    // 2) 本地成熟图（少数天工/特殊作物 fallback）
    if (matureLocal && matureLocal !== fileName) {
      urls.push(`${CLEAN_BASE}seed_images_named/${matureLocal}`);
    }
  }

  return <MultiImage urls={urls} alt={sname || name} size={size} boxSize className={`drop-shadow-md ${className}`} />;
}

// ── 生长阶段图 ──────────────────────────────────────────

function resolvePhaseUrls(opts: { seedId?: number; cropNum?: number; phase: string; gold: boolean }): string[] {
  const { phase, gold } = opts;
  const cn = opts.cropNum ?? (opts.seedId ? getCropNum(opts.seedId) : undefined);
  const sname = opts.seedId ? sanitize(getSeedName(opts.seedId)) : '';
  const localPfx = `${CLEAN_BASE}seed_images_named/`;

  const urls: string[] = [];
  if (cn) {
    // 1) 黄金变体优先取 gold/ 目录（spine 重渲的高清图）
    if (gold) urls.push(`${localPfx}gold/Crop_${cn}_${phase}.png`);
    // 2) 通用命名 cropId 直取（天工作物/活动作物的高清渲染图）
    urls.push(`${localPfx}Crop_${cn}_${phase}.png`);
    // 3) 传统「{seedId}_{名称}_Crop_x_阶段」命名
    if (opts.seedId && sname) urls.push(`${localPfx}${opts.seedId}_${sname}_Crop_${cn}_${phase}.png`);
  }
  return urls;
}

function sanitize(n: string): string { return n.replace(/[<>:"/\\|?*]/g, '_'); }

export function GrowthPhases({ seedId, cropNum, gold = false, timings }: {
  seedId?: number; cropNum?: number; gold?: boolean;
  /** 分阶段时长（来自 mutation_atlas 的 growPhases：阶段名 + 秒数）。有值时优先于 Plant.json */
  timings?: Array<{ name: string; sec: number }>;
}) {
  // 从 Plant.json 的 grow_phases 动态解析阶段名和阶段数（不同作物阶段数不同）
  // 7 段作物（如含羞草：种子/发芽/小叶子/大叶子/花蕾/盛开/成熟）图片只有 _2~_6，最后阶段复用 _6
  let phases: { name: string; sec: number }[] = [];
  if (timings && timings.length > 0) {
    // 超变图鉴的果实（黄金/装扮/活动）不在 Plant.json 里（seed_id 为 null），
    // 其阶段名与时长由提取脚本从 Plant 表按名称取出，随条目一并下发。
    phases = timings;
  } else if (!gold) {
    const pd = (plantData as any[]).find((p: any) => Number(p.seed_id) === seedId);
    if (pd?.grow_phases) {
      phases = pd.grow_phases.split(';').filter((x: string) => x.trim()).map((seg: string) => {
        const [name, s] = seg.split(':');
        return { name: name.trim(), sec: parseInt(s) || 0 };
      });
    }
  }
  const phaseNames = phases.length > 0
    ? phases.map((p, i) => ({
        label: p.name,
        phase: i === 0 ? 'Seed' : String(Math.min(i + 1, 6)),
        sec: p.sec,
      }))
    : [
        { label: '种子', phase: 'Seed', sec: 0 },
        { label: '阶段 2', phase: '2', sec: 0 },
        { label: '阶段 3', phase: '3', sec: 0 },
        { label: '阶段 4', phase: '4', sec: 0 },
        { label: '阶段 5', phase: '5', sec: 0 },
        { label: '成熟', phase: '6', sec: 0 },
      ];

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-2.5 overflow-x-auto sm:overflow-x-visible no-scrollbar pb-1">
      {phaseNames.map((p, i) => (
        <React.Fragment key={i}>
          <div className="flex-shrink-0 flex flex-col items-center gap-1.5 sm:gap-2">
            <div className="w-20 h-20 sm:w-24 sm:h-24 lg:w-28 lg:h-28 rounded-2xl flex items-center justify-center overflow-hidden"
              style={{
                background: gold ? 'var(--sun-bg)' : 'var(--leaf-bg)',
                border: `1.5px solid ${gold ? 'var(--sun-soft)' : 'var(--leaf-soft)'}`,
              }}>
              <MultiImage urls={resolvePhaseUrls({ seedId, cropNum, phase: p.phase, gold })} alt={p.label} size={64} className="sm:hidden" rounded />
              <MultiImage urls={resolvePhaseUrls({ seedId, cropNum, phase: p.phase, gold })} alt={p.label} size={80} className="hidden sm:block lg:hidden" rounded />
              <MultiImage urls={resolvePhaseUrls({ seedId, cropNum, phase: p.phase, gold })} alt={p.label} size={96} className="hidden lg:block" rounded />
            </div>
            <div className="text-[11px] sm:text-xs font-bold text-[var(--ink-mute)] tracking-tight">{p.label}</div>
            {p.sec > 0 && (
              <div className="text-[11px] sm:text-[11px] text-[var(--ink-mute)]/75 -mt-1 tnum">{formatSec(p.sec)}</div>
            )}
          </div>
          {i < phaseNames.length - 1 && (
            <span className="text-[var(--ink-mute)]/60 text-lg sm:text-xl lg:text-2xl flex-shrink-0 -mt-5 sm:-mt-6" aria-hidden>›</span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

// ── 通用装扮/道具/变异图片 ──────────────────────────────

export function RemoteImage({ urls, name, size = 40, className = '', rounded = false, pixel = false, eager = false }: {
  urls: string[];
  name: string;
  size?: number;
  className?: string;
  rounded?: boolean;
  pixel?: boolean;
  eager?: boolean;
}) {
  return <MultiImage urls={urls} alt={name} size={size} className={className} rounded={rounded} pixel={pixel} eager={eager} />;
}

export function itemImageUrls(_iconFile: string, localFile?: string): string[] {
  const urls: string[] = [];
  if (localFile) urls.push(`${CLEAN_BASE}item_images/${localFile}`);
  return urls;
}

export function costumeImageUrls(_imgPath: string, name: string): string[] {
  const urls: string[] = [];
  const safe = sanitize(name);
  urls.push(`${CLEAN_BASE}item_images/costume_${safe}.png`);
  return urls;
}

/** 解析 grow_phases 字符串（如 `种子:8640;发芽:8640;成熟:0;`）为 [{name, sec}]，供 GrowthPhases 的 timings 使用 */
export function parseGrowPhasesStr(s: string): Array<{ name: string; sec: number }> {
  if (!s) return [];
  return s.split(';').filter((x) => x.trim()).map((seg) => {
    const [n, sec] = seg.split(':');
    return { name: (n || '').trim(), sec: parseInt(sec) || 0 };
  });
}

// ── 超变图鉴图片查找 ──────────────────────────────────────

const itemByName: Record<string, { iconFile: string; localFile: string }> = {};
for (const cat of itemsData.categories) {
  for (const item of cat.items) {
    if (item.name) {
      itemByName[item.name] = { iconFile: item.iconFile, localFile: (item as any).localFile || '' };
    }
  }
}

const costumeImgByName: Record<string, string> = {};
for (const cat of costumeData.categories) {
  for (const item of cat.items) {
    if (item.name) {
      costumeImgByName[item.name] = item.img;
    }
  }
}

export function goldenAtlasImageUrls(name: string): string[] {
  const urls: string[] = [];
  // 优先使用 gold/ 目录的 250x250 成熟阶段图(仅对真有成长阶段图的作物)
  const ga = (mutationData as any).goldenAtlas;
  if (ga) {
    for (const key of ['goldenFruit', 'costumeFruit', 'eventFruit'] as const) {
      const arr = ga[key] || [];
      const found = arr.find((g: any) => g.name === name && g.cropId && g.phaseImages.length > 0);
      if (found) {
        // 黄金版资源在 gold/ 子目录。注意不能只按所属 tab 判断 ——
        // eventFruit/costumeFruit 里同样有「黄金·荷花」「黄金·哈哈南瓜塔」等黄金条目，
        // 旧逻辑只给 goldenFruit 加前缀，导致黄金·荷花取到普通版的 Crop_6109_Seed.png。
        const prefix = isGoldAssetEntry(found) ? 'gold/' : '';
        urls.push(`${CLEAN_BASE}seed_images_named/${prefix}Crop_${found.cropId}_Seed.png`);
        break;
      }
    }
  }
  // 兜底: items.json 里的本地文件(种子图 100x100)
  const item = itemByName[name];
  if (item) urls.push(...itemImageUrls(item.iconFile, item.localFile));
  // 兜底: 装扮图片
  const costumeImg = costumeImgByName[name];
  if (costumeImg !== undefined) urls.push(...costumeImageUrls(costumeImg, name));
  return urls;
}

// 判断 goldenAtlas 条目是否是黄金版（资源位于 gold/ 子目录）
function isGoldAssetEntry(entry: any): boolean {
  if (String(entry?.name || '').startsWith('黄金')) return true;
  const first = (entry?.phaseImages || [])[0] || '';
  return first.includes('/gold/');
}

export function atlasSeedImageUrl(name: string): string {
  const ga = (mutationData as any).goldenAtlas;
  if (ga) {
    for (const key of ['goldenFruit', 'costumeFruit', 'eventFruit'] as const) {
      const arr = ga[key] || [];
      const found = arr.find((g: any) => g.name === name && g.cropId && g.phaseImages.length > 0);
      if (found) {
        const prefix = isGoldAssetEntry(found) ? 'gold/' : '';
        return `${CLEAN_BASE}seed_images_named/${prefix}Crop_${found.cropId}_Seed.png`;
      }
    }
  }
  return '';
}

// ── 超变图鉴成长阶段 ──────────────────────────────────────

// 从 mutation_atlas.json 动态派生：黄金果实/装扮果实/活动果实的 name → seedId 映射
// 数据更新时自动同步，无需手改
export const goldSeedIds: Record<string, number> = (() => {
  const map: Record<string, number> = {};
  const ga = (mutationData as any).goldenAtlas;
  if (ga) {
    for (const key of ['goldenFruit', 'costumeFruit', 'eventFruit'] as const) {
      const arr = ga[key] || [];
      for (const item of arr) {
        if (item.name && item.seedId) {
          map[item.name] = item.seedId;
        }
      }
    }
  }
  return map;
})();

/**
 * 个别变异类型的图标在游戏数据里是错的，这里按名字兜底。
 * 「藏品」变异：mutation_atlas.json 里 icon 指向 naicha.png，与「奶茶」完全重复，
 * 官方资源包里也没有单独的藏品变异图标，改用藏品系列徽章（同为 132×132 圆形章，风格一致）。
 */
const MUTATION_ICON_OVERRIDE: Record<string, string> = {
  藏品: 'collect_series_1001.png',
};

export function mutationIconUrls(iconPath: string, name: string): string[] {
  const override = MUTATION_ICON_OVERRIDE[name];
  if (override) return [`${CLEAN_BASE}item_images/${override}`];
  const urls: string[] = [];
  const iconBasename = iconPath.split('/').pop()?.replace(/\.[^/.]+$/, '') || sanitize(name);
  urls.push(`${CLEAN_BASE}item_images/mutant_${iconBasename}.png`);
  return urls;
}

/** public/ 下的本地资源相对路径 → 带 base 前缀的可用 URL（支持子目录） */
export function publicUrl(rel: string): string {
  return CLEAN_BASE + rel.replace(/^\/+/, '');
}

// ── 阶段解析 ──────────────────────────────────────────────

export function parseGrowPhases(growPhases: string) {
  if (!growPhases) return [];
  return growPhases.split(';').map(x => x.trim()).filter(Boolean).map(seg => {
    const parts = seg.split(':');
    return parts.length >= 2 ? (Number(parts[1]) || 0) : 0;
  }).filter(sec => sec > 0);
}

export const plantPhaseMap: Record<number, number> = {};
export const plantLastPhaseMap: Record<number, number> = {};
export const plantAllPhasesMap: Record<number, number[]> = {};

/**
 * 双季作物的第二季只走 grow_phases 的最后两个非零阶段。
 *
 * 配置事实（基于 Plant.json 快照，98 个 seasons=2 作物 100% 成立）：
 *   两季作物的最后两段等长、且是所有阶段中最长的；单季作物各段等长。
 *   例 梨   : 4800/4800/4800/7200/7200 → 第一季 28800s(8h)，第二季 7200+7200=14400s(4h)
 *   例 鸡冠花: 17280 × 5（单季）        → 各段等长，无第二季
 * 第一季 = 全部非零阶段之和（seeds.json 的 growTimeSec）；第二季 = 最后两段之和。
 * 注意：最后一段「成熟:0」是终点标记，parseGrowPhases 已过滤，不属于生长时间。
 */
export const plantSeason2PhasesMap: Record<number, number[]> = {};
export const plantSeason2SecMap: Record<number, number> = {};

for (const p of plantData) {
  const seedId = Number(p.seed_id);
  if (seedId > 0 && !plantPhaseMap[seedId]) {
    const phases = parseGrowPhases(p.grow_phases);
    if (phases.length > 0) {
      plantPhaseMap[seedId] = phases[0];
      plantLastPhaseMap[seedId] = phases[phases.length - 1];
      plantAllPhasesMap[seedId] = phases;
      const season2 = phases.slice(-2);
      plantSeason2PhasesMap[seedId] = season2;
      plantSeason2SecMap[seedId] = season2.reduce((a, b) => a + b, 0);
    }
  }
}

export function formatSec(sec: number) {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s}秒`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m < 60) return r > 0 ? `${m}分${r}秒` : `${m}分钟`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return mm > 0 ? `${h}小时${mm}分` : `${h}小时`;
}

export const LAND_BUFFS = {
  normal: { time: 1.0, exp: 1.0, yield: 1.0 },
  red: { time: 1.0, exp: 1.0, yield: 2.0 },
  black: { time: 0.9, exp: 1.0, yield: 3.0 },
  gold: { time: 0.8, exp: 1.2, yield: 4.0 },
  purple: { time: 0.8, exp: 1.25, yield: 4.0 },
  // 2026-10-31：蓝晶土地 —— 产出 +400%（yield 5.0）、时间 -20%、经验 +30%
  blue:   { time: 0.8, exp: 1.3,  yield: 5.0 },
};

export const NO_FERT_PLANT_SPEED = 9;
export const NORMAL_FERT_PLANT_SPEED = 6;

/* ══════════════════════════════════════════════════════════════
   作物经验：Plant.exp 不等于「每次收获的经验」

   Plant 表里 exp_root 有两种取值：
     · 0    → exp 就是每次收获的固定经验（宋梅、夏枯草等常规作物）
     · 1.6  → exp 只是「经验系数 C」，实际经验随农场等级成长
   公式（2026-11-30 用 167 级鹭草实测 6495 反推并命中，误差 0.01%）：
     XP = ( A + floor( C/100 × (t/4)^1.6 ) ) × ( 1 + Σ加成 )
     A  = exp_alter = round(0.59C)
     t  = 等级≤100 ? 等级 : 100 + (等级-100)/2
   例：Lv177 → t=138.5 → 等级因子 290.42 → 实际经验 ≈ 3.49 × C

   之前计算器直接把 exp 当经验用，导致 89 个 exp_root=1.6 的活动/特殊种子
   在高等级少算 3.5 倍，经验天梯榜整体失真。
   ══════════════════════════════════════════════════════════════ */
export const EXP_ROOT_GROW = 1.6;

/** 有效等级 t：100 级后每 2 级 +1 */
export function expLevelT(level: number): number {
  const lv = Math.max(1, Number(level) || 1);
  return lv <= 100 ? lv : 100 + (lv - 100) / 2;
}

/** 等级因子 (t/4)^1.6，t 为有效等级（100 级后每 2 级 +1） */
export function expLevelFactor(level: number): number {
  return Math.pow(expLevelT(level) / 4, 1.6);
}

/** 单次收获经验（不含土地/图鉴等加成）；seed 需要 exp + expRoot(+expAlter) */
export function expPerHarvest(seed: any, level: number): number {
  const C = Number(seed?.exp) || 0;
  if (C <= 0) return 0;
  if (Number(seed?.expRoot) !== EXP_ROOT_GROW) return C;
  const alter = Number(seed?.expAlter);
  const A = alter > 0 ? alter : Math.round(0.59 * C);
  // exp_alter 在配置里可能是小数（如 4531.2），游戏飘字只显示整数 → 整体取整
  return Math.floor(A + (C / 100) * expLevelFactor(level) + 1e-9);
}

/* ══════════════════════════════════════════════════════════════
   产量：同一套曲线，指数换成 fruit_root
     产量 = fruit_alter + floor(count/100 × (t/4)^fruit_root)
   验证：红薯（count=48 / alter=36 / root=2）Lv169 → 36 + floor(0.48×1130.6) = 578，
        与游戏图鉴截图的「季产 578 个」完全一致；Lv177 → 611。
   fruit_root=0 的作物（宋梅/夏枯草/蓝铃花等常规作物）产量恒为配置值。
   ══════════════════════════════════════════════════════════════ */
export function fruitPerHarvest(seed: any, level: number): number {
  const count = Number(seed?.fruitCount) || 0;
  const root = Number(seed?.fruitRoot) || 0;
  if (count <= 0) return 0;
  if (root === 0) return count;
  const alter = Number(seed?.fruitAlter) || 0;
  return Math.floor(alter + (count / 100) * Math.pow(expLevelT(level) / 4, root) + 1e-9);
}

/** 图鉴/道具页用的「估算等级」——两处共用一份，默认 100 级 */
const EXP_LV_KEY = 'qqfarm_exp_level';
export function getExpLevel(): number {
  try {
    const v = Number(localStorage.getItem(EXP_LV_KEY));
    return Number.isFinite(v) && v >= 1 && v <= 300 ? v : 100;
  } catch { return 100; }
}
export function saveExpLevel(v: number) {
  try { localStorage.setItem(EXP_LV_KEY, String(v)); } catch { /* ignore */ }
}

// ── 土地总数硬上限 ─────────────────────────────────────────
// 农场一共只有 24 块地（Land.json 1-24），任何超过 24 的输入都没有配置依据，
// 会直接把产出/经验按倍率放大，算出来的数全是错的。所有入口统一用这个常量。
export const MAX_LANDS = 24;
export function clampLands(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.min(Math.max(Math.floor(v), 0), MAX_LANDS);
}

// ── 按等级算出该等级下应配置的土地数量 ─────────────────────
// 基于 lands_atlas.json 中每块地的实际升级等级表（plot 1-24）：
//   红 Lv28-57 · 黑 Lv40-69 · 金 Lv58-87 · 紫 Lv90-159
// 例如 Lv114 时，plot 1-8 的紫晶解锁在 90-111（已升级），
// plot 9 紫晶解锁 114（恰好刚解锁，默认不计入），plot 10+ 还需 Lv117+。
// 所以 Lv114 自动配：8 紫晶 + 16 金 = 24。
export function calcBestLands(level: number, total: number) {
  const upgrades = (landsData as any).upgrades as Array<{ plotId: number; upgrades: Array<{ type: string; level: number }> }>;
  const tierOrder: Array<{ key: 'blue' | 'purple' | 'gold' | 'black' | 'red'; type: string }> = [
    { key: 'blue',   type: '蓝晶土地' },
    { key: 'purple', type: '紫晶土地' },
    { key: 'gold',   type: '金土地' },
    { key: 'black',  type: '黑土地' },
    { key: 'red',    type: '红土地' },
  ];
  const counts = { normal: 0, red: 0, black: 0, gold: 0, purple: 0, blue: 0 };
  const max = Math.min(clampLands(total), MAX_LANDS);
  for (let i = 0; i < max; i++) {
    const plot = upgrades[i];
    if (!plot) { counts.normal++; continue; }
    let assigned = false;
    for (const t of tierOrder) {
      const u = plot.upgrades.find(x => x.type === t.type);
      // 严格 >：刚到解锁等级的那一级算"刚解锁但还未升级"
      if (u && level > u.level) {
        counts[t.key]++;
        assigned = true;
        break;
      }
    }
    if (!assigned) counts.normal++;
  }
  return counts;
}

// ── React Portal wrapper：把弹窗渲染到 document.body 避开 transform 影响 ──

export function Portal({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => { setMounted(true); }, []);
  if (!mounted) return null;
  return createPortal(children, document.body);
}

// ══════════════════════════════════════════════════════════════
// 设计系统共享组件 — 取代各页面里重复造轮子的实现
// ══════════════════════════════════════════════════════════════

// ── EmptyState — 统一空状态 ──────────────────────────────────

export function EmptyState({
  emoji = '🌾',
  title,
  hint,
}: {
  emoji?: string;
  title: string;
  hint?: string;
}) {
  return (
    <div className="empty-state">
      <div className="empty-state-emoji" aria-hidden>{emoji}</div>
      <div className="empty-state-title">{title}</div>
      {hint && <div className="empty-state-hint">{hint}</div>}
    </div>
  );
}

// ── PillTabGroup — 统一 tab / 过滤器 pill 组 ──────────────────
// 用法：
//   <PillTabGroup
//     items={[{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]}
//     value={tab} onChange={setTab}
//     accent="leaf"
//   />

export interface PillTabItem {
  id: string;
  label: string;
  emoji?: string;
  count?: number;
  disabled?: boolean;
}

export function PillTabGroup({
  items,
  value,
  onChange,
  accent,
  size = 'md',
}: {
  items: PillTabItem[];
  value: string;
  onChange: (id: string) => void;
  /** 选填：accent 决定 active pill 的高亮色。空 = 纯中性。 */
  accent?: 'leaf' | 'orange' | 'sun' | 'berry' | 'sky' | 'plum';
  size?: 'sm' | 'md';
}) {
  const style = accent ? ({ '--accent': `var(--${accent})`, '--accent-deep': `var(--${accent}-deep)` } as React.CSSProperties) : undefined;
  return (
    <div className="pill-tab-group" style={style}>
      {items.map(item => {
        const active = item.id === value;
        const cls = [
          'pill-tab',
          active ? 'pill-tab-active' : '',
          accent && active ? 'pill-tab-accent' : '',
        ].filter(Boolean).join(' ');
        const fontSize = size === 'sm' ? '0.7rem' : '0.75rem';
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => !item.disabled && onChange(item.id)}
            disabled={item.disabled}
            className={cls}
            style={{ fontSize }}
            aria-pressed={active}>
            {item.emoji && <span className="text-sm leading-none">{item.emoji}</span>}
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span className="font-mono tnum opacity-70" style={{ fontSize: '0.65rem' }}>{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── 品级（源初 / 天工 / 珍品 / 稀有 / 普通）─────────────────────────
// 道具图鉴里 05 种子 + 17 超变果实 的名字会按 rarity 上色 + hover 显示品级。
// 颜色优先用 items.json 里的 rarityColor，缺失时按 rarity 走默认映射。
// v98 新增 rarity 5：游戏 ItemTab 的 tabLabels = ["普通","稀有","珍品","天工","源初"]
// （QualityName Q5=源初），目前只有活动大奖（雪乡围炉套装/小屋/远山、祈愿券）用到。

export type GradeName = '源初' | '天工' | '珍品' | '稀有' | '普通';

const GRADE_COLOR_BY_RARITY: Record<number, string> = {
  5: 'cf5d5e',
  4: 'D1A21E',
  3: 'B09DED',
  2: 'A8C1F4',
  1: '6B5D4E',
};

const GRADE_NAME_BY_RARITY: Record<number, GradeName> = {
  5: '源初',
  4: '天工',
  3: '珍品',
  2: '稀有',
  1: '普通',
};

export function getGrade(rarity: number | string | undefined, rarityColor?: string): {
  name: GradeName;
  color: string;
} {
  const r = Number(rarity) || 1;
  // 普通品级用固定深色（游戏原始 rarityColor 太浅看不清），其他品级优先用 rarityColor
  const color = (r === 1)
    ? GRADE_COLOR_BY_RARITY[1]
    : ((rarityColor && String(rarityColor).trim()) || GRADE_COLOR_BY_RARITY[r] || '334155');
  const name = GRADE_NAME_BY_RARITY[r] || '普通';
  return { name, color };
}

// ── RowCard — 统一行卡片 ─────────────────────────────────────

export function RowCard({
  children,
  onClick,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  key?: React.Key;
} & React.AriaAttributes) {
  const cls = ['row-card', onClick ? 'row-card-press' : '', className].filter(Boolean).join(' ');
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {children}
      </button>
    );
  }
  return <div className={cls}>{children}</div>;
}

// ── StatTile — 统一小统计卡 ──────────────────────────────────

export function StatTile({
  label,
  value,
  hint,
  color,
  muted,
  icon,
  dense,
}: {
  label: string;
  value: string | number;
  hint?: string;
  /** 选填：语义色。会同时给底色 + 边框。 */
  color?: 'leaf' | 'orange' | 'sun' | 'berry' | 'sky' | 'plum' | 'ink';
  muted?: boolean;
  icon?: React.ReactNode;
  /** 三列窄卡里放「286.7亿」这种长数字时用：字号缩小且不换行 */
  dense?: boolean;
  key?: React.Key;
}) {
  const colorCls = color ? `stat-tile-${color}` : '';
  const cls = ['stat-tile', colorCls, muted ? 'stat-tile-muted' : ''].filter(Boolean).join(' ');
  return (
    <div className={cls}>
      <div className="flex items-center justify-between gap-2">
        <div className="stat-tile-label">{label}</div>
        {icon}
      </div>
      <div className={dense ? 'stat-tile-value stat-tile-value-dense' : 'stat-tile-value'}>{value}</div>
      {hint && <div className="stat-tile-hint">{hint}</div>}
    </div>
  );
}

// ── ToggleCard — 农场风开关（复选框 + emoji + 标题 + 提示） ────
// Calculator / CropAtlas 重复实现两次，现统一。

export function ToggleCard({
  checked,
  onChange,
  disabled,
  emoji,
  icon,
  label,
  hint,
  color,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  emoji?: string;
  /** 优先于 emoji：线性图标与全站一致 */
  icon?: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
  label: string;
  hint: string;
  color: 'leaf' | 'orange' | 'sun' | 'berry' | 'sky' | 'plum';
} & React.AriaAttributes) {
  return (
    <label
      className={`flex items-start gap-2 sm:gap-3 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl cursor-pointer transition-all border-1.5 ${
        disabled ? 'opacity-40 cursor-not-allowed' : 'hover:bg-[var(--bg-2)]'
      }`}
      style={{
        background: checked ? `var(--${color}-bg)` : 'var(--bg-2)',
        border: `1.5px solid ${checked ? `var(--${color})` : 'var(--line)'}`,
      }}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={e => onChange(e.target.checked)}
        className="farm-check mt-0.5"
        style={checked && !disabled ? { background: `var(--${color})`, borderColor: `var(--${color})` } : {}}
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5 sm:mb-1">
          {icon ? (
            <span className="leading-none text-[var(--ink-soft)]" aria-hidden>
              {React.createElement(icon, { size: 14, strokeWidth: 1.5 })}
            </span>
          ) : (
            <span className="text-sm sm:text-base leading-none">{emoji}</span>
          )}
          <span className="text-xs font-bold text-[var(--ink)]">{label}</span>
        </div>
        <div className="text-[11px] text-[var(--ink-mute)] leading-snug">{hint}</div>
      </div>
    </label>
  );
}

// ── LevelRangeInput — 等级范围输入（Lv a → Lv b + 快速跳转） ──
// LevelSearchTab 和 LandUpgradeCalcTab 都用。

export function LevelRangeInput({
  from,
  to,
  onFromChange,
  onToChange,
  presets,
  onPreset,
  fromPlaceholder = '当前',
  toPlaceholder = '目标',
  invalid,
}: {
  from: number | '';
  to: number | '';
  onFromChange: (v: number | '') => void;
  onToChange: (v: number | '') => void;
  presets: Array<{ label: string; from: number; to: number }>;
  onPreset: (p: { from: number; to: number }) => void;
  fromPlaceholder?: string;
  toPlaceholder?: string;
  invalid?: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <div className="text-[11px] font-bold text-[var(--ink-mute)] mb-1">{fromPlaceholder}</div>
          <input
            type="number"
            value={from}
            onChange={e => onFromChange(e.target.value === '' ? '' : Number(e.target.value))}
            className="input-pop text-center"
            min={1}
            max={280}
            style={invalid ? { borderColor: 'var(--berry)' } : {}}
          />
        </div>
        <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-5"
          style={{ background: 'var(--plum-bg)', color: 'var(--plum-deep)' }}>
          <ArrowRight size={14} strokeWidth={2.5} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[11px] font-bold text-[var(--ink-mute)] mb-1">{toPlaceholder}</div>
          <input
            type="number"
            value={to}
            onChange={e => onToChange(e.target.value === '' ? '' : Number(e.target.value))}
            className="input-pop text-center"
            min={1}
            max={280}
            style={invalid ? { borderColor: 'var(--berry)' } : {}}
          />
        </div>
      </div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1">
        {presets.map(p => (
          <button
            key={p.label}
            type="button"
            onClick={() => onPreset(p)}
            className="flex-shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors"
            style={{ background: 'var(--bg-2)', color: 'var(--ink-soft)' }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'var(--bg-2)')}>
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── CategoryNav — 共享分类导航 ──────────────────────────────
// Atlas tab 和 ItemsTab 都用：移动端横滚 pill，桌面端 sticky 侧栏。

export interface CategoryNavItem {
  id: string;
  label: string;
  emoji: string;
  count?: number;
  color: 'leaf' | 'orange' | 'sun' | 'berry' | 'sky' | 'plum';
}

export function CategoryNav({
  items,
  value,
  onChange,
}: {
  items: CategoryNavItem[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <>
      {/* 移动端：横滚 pill */}
      <div className="lg:hidden">
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 pb-1">
          {items.map(t => {
            const active = t.id === value;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChange(t.id)}
                className="flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2.5 rounded-full font-bold text-sm whitespace-nowrap transition-all"
                style={
                  active
                    ? { background: `var(--${t.color})`, color: 'white', boxShadow: `0 2px 0 var(--${t.color}-deep)` }
                    : { background: 'var(--bg-2)', color: 'var(--ink-soft)' }
                }
                aria-pressed={active}>
                <span className="text-base">{t.emoji}</span>
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span className="font-mono tnum opacity-80" style={{ fontSize: '0.65rem' }}>{t.count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 桌面端：sticky 侧栏 */}
      <div className="hidden lg:block space-y-1.5 sticky" style={{ top: 'calc(var(--header-h) + 1.5rem)' }}>
        <div className="section-eyebrow px-2 pb-2">分类</div>
        {items.map(t => {
          const active = t.id === value;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange(t.id)}
              className={`w-full text-left flex items-center gap-3 px-3 py-3 rounded-2xl transition-all ${!active && 'hover:bg-[var(--bg-2)]'}`}
              style={
                active
                  ? {
                      background: `var(--${t.color}-bg)`,
                      border: `1.5px solid var(--${t.color})`,
                      boxShadow: 'var(--shadow-pop)',
                    }
                  : { border: '1.5px solid transparent' }
              }
              aria-pressed={active}>
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                style={{ background: active ? 'rgba(255,255,255,0.7)' : `var(--${t.color}-bg)` }}>
                <span>{t.emoji}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold text-[var(--ink)] truncate">{t.label}</div>
                {t.count !== undefined && (
                  <div className="text-[11px] font-mono text-[var(--ink-mute)] tnum">{t.count}</div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </>
  );
}
