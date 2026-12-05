import seedMapping from './data/seed_mapping.json';
import releaseBatches from './data/release_batches.json';
import costumeAtlas from './data/costume_atlas.json';
import collectionAtlas from './data/collection_atlas.json';
import landsAtlas from './data/lands_atlas.json';
import mutationAtlas from './data/mutation_atlas.json';
import ranchAtlas from './data/ranch_atlas.json';
import itemsData from './data/items.json';

/**
 * 首页配图（本期内容 + 图鉴磁贴）。
 *
 * 原则：**能从数据推出来就推，推不出来才用兜底图**。
 * 这样同步新数据后，首页会自动跟着变成最新内容，不需要手改代码；
 * 万一某次数据里缺字段，也只是退回兜底图，不会白屏（Tile 还有加载失败的降级）。
 *
 * 想固定某一张，在 PINNED 里写一行即可，优先级最高。
 */

export interface HomeImage {
  /** 相对 public/ 的路径 */
  src: string;
}

/** 手动固定（留空 = 完全由数据决定） */
const PINNED: Record<string, HomeImage> = {
  // crops: { src: 'seed_images_named/20441_红豆_Crop_441_Seed.png' },
};

function pick(id: string, resolved: HomeImage | undefined, fallback: HomeImage): HomeImage {
  return PINNED[id] ?? resolved ?? fallback;
}

/* ── 1. 作物：最新发布批次里第一件有种子图的作物 ── */
// 首页一律用 **Seed 图（种子/单品图标）**，不用成熟阶段图（_6.png）。
// 种子图是一套统一样式的图标：居中、留白一致、不带土壤，和装扮/藏品/展台的磁贴放在一起才成比例；
// 成熟图是整株带土的大构图，塞进方形磁贴会顶到边、跟别的小图标明显不搭。
// seed_mapping.fileName 本身恒为 `_Seed.png`（extract 里保证），这里直接用，别再替换后缀。
function resolveCrop(): HomeImage | undefined {
  const latest = (releaseBatches as any).latest;
  const batch = ((releaseBatches as any).batches || []).find((b: any) => b.date === latest);
  const ids: number[] = (batch?.seedIds || []).map(Number);

  for (const id of ids) {
    const m = (seedMapping as any[]).find((x) => Number(x.seedId) === id);
    if (!m?.fileName) continue;
    return { src: `seed_images_named/${m.fileName}` };
  }
  return undefined;
}

/* ── 2. 装扮：小屋分类里 itemId 最大的那件（= 最新出的活动小屋） ── */
function resolveCostume(): HomeImage | undefined {
  const cats = (costumeAtlas as any).categories || [];
  const cat = cats.find((c: any) => c.name === '小屋') ?? cats[0];
  if (!cat?.items?.length) return undefined;
  const top = [...cat.items].sort((a: any, b: any) => b.itemId - a.itemId)[0];
  // 提取产物里，装扮物品的图标统一命名为 `17_{itemId}_{名称}.png`
  // （17 是导出时的固定分类前缀，不是 items.json 的分类 id）
  return { src: `item_images/17_${top.itemId}_${top.name}.png` };
}

/* ── 3. 藏品：最新系列里品级最高、且最新的一件 ── */
function resolveCollection(): HomeImage | undefined {
  const series = (collectionAtlas as any).series || [];
  if (!series.length) return undefined;
  const newest = [...series].sort((a: any, b: any) => b.seriesId - a.seriesId)[0];
  const items = (newest.items || []).filter((i: any) => i.localFile);
  if (!items.length) return undefined;
  const maxRarity = Math.max(...items.map((i: any) => Number(i.rarity) || 1));
  const best = [...items]
    .filter((i: any) => (Number(i.rarity) || 1) === maxRarity)
    .sort((a: any, b: any) => b.itemId - a.itemId)[0];
  return { src: `item_images/${best.localFile}` };
}

/* ── 4. 展台：默认展台 ── */
function resolvePedestal(): HomeImage | undefined {
  const list = (collectionAtlas as any).pedestals || [];
  const p = list.find((x: any) => x.localFile);
  return p ? { src: `item_images/${p.localFile}` } : undefined;
}

/* ── 5. 土地：最高一级土地（land_valid{N}.png，N = 土地类型数） ── */
function resolveLand(): HomeImage | undefined {
  const n = ((landsAtlas as any).landTypes || []).length;
  return n > 0 ? { src: `land_images/land_valid${n}.png` } : undefined;
}

/* ── 6. 变异：最新的、且有独立图标的变异类型 ── */
function resolveMutation(): HomeImage | undefined {
  const types = [...((mutationAtlas as any).mutationTypes || [])]
    .sort((a: any, b: any) => (b.releaseOrder || 0) - (a.releaseOrder || 0));
  const baseOf = (t: any) => (t.icon || '').split('/').pop()?.replace(/\.[^/.]+$/, '');

  // 统计每个图标文件被几个变异共用：共用的说明数据有问题（例如「藏品」误用了 naicha）
  const counts = new Map<string, number>();
  for (const t of types) {
    const b = baseOf(t);
    if (b) counts.set(b, (counts.get(b) || 0) + 1);
  }
  for (const t of types) {
    const b = baseOf(t);
    if (b && counts.get(b) === 1) return { src: `item_images/mutant_${b}.png` };
  }
  return undefined;
}

/* ── 7. 本期内容：蜜薯（按名字在道具表里找） ── */
function resolveShudi(): HomeImage | undefined {
  for (const cat of (itemsData as any).categories || []) {
    for (const it of cat.items || []) {
      if (it.name === '蜜薯' && it.localFile) return { src: `item_images/${it.localFile}` };
    }
  }
  return undefined;
}

/* ── 8. 本期内容：牧场（解锁等级最高的可养动物，取成熟形态图） ── */
function resolveRanch(): HomeImage | undefined {
  const animals = ((ranchAtlas as any).animals || []).filter(
    (a: any) => a.id < 65000 || (a.id >= 70001 && a.id < 75000),
  );
  if (!animals.length) return undefined;
  const top = [...animals].sort((a: any, b: any) => (b.unlockLevel || 0) - (a.unlockLevel || 0))[0];
  const stages: string[] = top.stages || [];
  if (!stages.length) return undefined;
  return { src: stages[stages.length - 1] };
}

/* ══════════════ 导出 ══════════════ */

/** 图鉴磁贴配图（key 与 ATLAS_TABS 的 id 对应） */
export const ATLAS_TILE_IMAGES: Record<string, HomeImage> = {
  // crops 的兜底也用 Seed 图（哈哈南瓜的 Seed 档是完整南瓜，视觉上等于成品，不至于空图）
  crops: pick('crops', resolveCrop(), { src: 'seed_images_named/20416_哈哈南瓜_Crop_416_Seed.png' }),
  costume: pick('costume', resolveCostume(), { src: 'item_images/17_201011_桂月华庭小屋.png' }),
  collection: pick('collection', resolveCollection(), { src: 'item_images/35_740004_樱舞春歌.png' }),
  pedestal: pick('pedestal', resolvePedestal(), { src: 'item_images/34_610100_默认.png' }),
  lands: pick('lands', resolveLand(), { src: 'land_images/land_valid5.png' }),
  mutation: pick('mutation', resolveMutation(), { src: 'item_images/mutant_butterfly.png' }),
};

/** 本期内容两张卡 */
export const FEATURE_IMAGES = {
  shudi: pick('shudi', resolveShudi(), { src: 'item_images/19_1032_蜜薯.png' }),
  ranch: pick('ranch', resolveRanch(), { src: 'ranch_images/60012_4.png' }),
};
