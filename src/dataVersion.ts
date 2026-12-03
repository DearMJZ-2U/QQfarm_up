import seeds from './data/seeds.json';
import items from './data/items.json';
import mutationAtlas from './data/mutation_atlas.json';
import collectionAtlas from './data/collection_atlas.json';
import landsAtlas from './data/lands_atlas.json';
import ranchAtlas from './data/ranch_atlas.json';
import costumeAtlas from './data/costume_atlas.json';
import ranchCalc from './data/ranch_calc.json';
import releaseBatches from './data/release_batches.json';

/**
 * 数据截至日期。
 *
 * 以前是在 App.tsx 里写死一个字符串，数据更新后忘了改就会一直显示旧日期。
 * 现在改为从各个数据文件的导出时间戳里取最新的一条，更新数据即自动跟随。
 *
 * 优先用 exportedAt / generatedAt；release_batches.latest 是「最新一批内容」的日期，
 * 也一并纳入比较。
 */
const STAMPS: Array<string | undefined> = [
  (seeds as any).exportedAt,
  (items as any).exportedAt,
  (mutationAtlas as any).exportedAt,
  (collectionAtlas as any).exportedAt,
  (landsAtlas as any).exportedAt,
  (ranchAtlas as any).exportedAt,
  (costumeAtlas as any).exportedAt,
  (ranchCalc as any).generatedAt,
  (releaseBatches as any).generatedAt,
];

function toMs(s: string | undefined): number {
  if (!s) return 0;
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : 0;
}

const latest = Math.max(...STAMPS.map(toMs));

/** 形如 2026-12-02；数据缺失时回退为空串，UI 会自动隐藏这一段 */
export const DATA_VERSION = latest > 0 ? new Date(latest).toISOString().slice(0, 10) : '';
