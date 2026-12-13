import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Zap, ArrowRight, Trophy, Clock, TrendingUp, Star, ShoppingBag,
  Wheat, PawPrint, Sparkles,
} from 'lucide-react';

import seedsData from '../data/seeds.json';
import itemsData from '../data/items.json';
import mutationData from '../data/mutation_atlas.json';
import landsData from '../data/lands_atlas.json';
import costumeData from '../data/costume_atlas.json';
import ranchData from '../data/ranch_atlas.json';
import ranchCalcData from '../data/ranch_calc.json';
import collectionData from '../data/collection_atlas.json';

import {
  CropImage, plantAllPhasesMap, plantLastPhaseMap, formatSec,
  LAND_BUFFS, MAX_LANDS, clampLands, compareSeedNewest, NO_FERT_PLANT_SPEED, NORMAL_FERT_PLANT_SPEED, calcBestLands,
  RemoteImage, goldenAtlasImageUrls, publicUrl, expPerHarvest,
} from './shared';
import {
  Card, Chip, FitImage, Icon, RowCard, SectionHeader, SegmentedTabs, Tile, AnimatedNumber,
} from './ui';
import { ATLAS_TABS } from '../nav';
import { DATA_VERSION } from '../dataVersion';
import { ATLAS_TILE_IMAGES, FEATURE_IMAGES } from '../homeImages';

// 牧场「可养动物」= 牧场配置里的窝/棚主体（60001-60016、70001-70012）；
// 65001+/75001+ 是「巨大化幼崽」道具条目，只进图鉴不算可养种类。
const husbandryAnimals = ((((ranchData as any)?.animals) || []) as Array<{ id: number }>)
  .filter((a) => a.id < 65000 || (a.id >= 70001 && a.id < 75000));
const husbandryCount = husbandryAnimals.length || 28;

// 占位/无意义条目：与 ItemsTab 保持一致，否则首页总数会和道具页对不上
const HIDDEN_ITEM_IDS = new Set([2101, 2102, 2103]);

type NavHandler = (target: string) => void;

interface Props {
  onNavigate: NavHandler;
}

function longestPhase(seedId: number): number {
  const phases = plantAllPhasesMap[seedId];
  if (!phases || phases.length < 2) return 0;
  const nonMature = phases.slice(0, -1);
  return Math.max(...nonMature);
}

interface QuickCalcResult {
  name: string;
  seedId: number;
  expPerHour: number;
  goldPerHour: number;
  level: number;
  seasons: number;
  growTimeStr: string;
  gainPercent: number;
}

function runQuickCalc(level: number, totalLands: number): QuickCalcResult | null {
  // 土地总数只可能是 1–24（农场就 24 块地），超出会虚增种植耗时口径，结果全错
  totalLands = clampLands(totalLands);
  if (level < 1 || totalLands < 1) return null;
  const seedsList = Array.isArray(seedsData) ? seedsData : (seedsData.rows || []);
  const best = calcBestLands(level, totalLands);
  const { normal, red, black, gold, purple } = best;
  if (normal + red + black + gold + purple === 0) return null;

  const plantSecFert = totalLands / NORMAL_FERT_PLANT_SPEED;
  const landCounts = [
    { count: normal, buff: LAND_BUFFS.normal },
    { count: red, buff: LAND_BUFFS.red },
    { count: black, buff: LAND_BUFFS.black },
    { count: gold, buff: LAND_BUFFS.gold },
    { count: purple, buff: LAND_BUFFS.purple },
  ];

  let bestRow: any = null;
  let bestExp = -1;
  for (const s of seedsList) {
    // 首页速算只推「常驻可买」作物：活动限定/无购买入口的特殊种子跳过，
    // 否则修好经验曲线后榜单会被活动种子占据（口径与计算器「屏蔽特殊作物」一致）。
    if ((s as any).isSpecial) continue;
    if (s.requiredLevel > level) continue;
    const seedId = s.seedId;
    const growTimeSec = s.growTimeSec;
    const seasons = s.seasons || 1;
    const lastPhaseSec = plantLastPhaseMap[seedId] || 0;
    const reduceSecFirst = longestPhase(seedId);
    const reduceSecSecond = seasons >= 2 ? longestPhase(seedId) : 0;
    const totalGrowTimeFert = Math.max(1, growTimeSec - reduceSecFirst) + (seasons - 1) * Math.max(1, lastPhaseSec - reduceSecSecond);
    const totalExp = expPerHarvest(s, level) * seasons;
    let expPerHourFert = 0;
    for (const { count, buff } of landCounts) {
      if (count <= 0) continue;
      const landGrowTimeFert = totalGrowTimeFert * buff.time;
      const cycleFert = landGrowTimeFert + plantSecFert;
      expPerHourFert += (count * totalExp * buff.exp / cycleFert) * 3600;
    }
    // 数值相同时取发布更新的种子（老内测种子不当代表）
    const better = !bestRow
      || expPerHourFert > bestExp + 1e-9
      || (Math.abs(expPerHourFert - bestExp) <= 1e-9 && compareSeedNewest(bestRow, s) > 0);
    if (better) {
      bestExp = expPerHourFert;
      const landGrowTimeSec = growTimeSec + (seasons - 1) * lastPhaseSec;
      let expPerHourNoFert = 0;
      for (const { count, buff } of landCounts) {
        if (count <= 0) continue;
        const t = landGrowTimeSec * buff.time;
        expPerHourNoFert += (count * totalExp * buff.exp / (t + plantSecFert)) * 3600;
      }
      bestRow = { ...s, expPerHourFert, expPerHourNoFert, growTimeFert: totalGrowTimeFert, seasons };
    }
  }
  if (!bestRow) return null;
  const gainPercent = bestRow.expPerHourNoFert > 0 ? ((bestRow.expPerHourFert - bestRow.expPerHourNoFert) / bestRow.expPerHourNoFert) * 100 : 0;
  return {
    name: bestRow.name,
    seedId: bestRow.seedId,
    expPerHour: bestRow.expPerHourFert,
    goldPerHour: bestRow.goldPerHourFert || 0,
    level: bestRow.requiredLevel,
    seasons: bestRow.seasons,
    growTimeStr: bestRow.seasons > 1 ? `${formatSec(bestRow.growTimeFert)} (共${bestRow.seasons}季)` : formatSec(bestRow.growTimeFert),
    gainPercent,
  };
}

export default function HomeTab({ onNavigate }: Props) {
  const [level, setLevel] = React.useState<number>(70);
  const [lands, setLands] = React.useState<number>(24);
  const [calcMode, setCalcMode] = React.useState<'farm' | 'ranch'>('farm');
  const [ranchLevel, setRanchLevel] = React.useState<number>(9);

  const result = useMemo(() => runQuickCalc(level, lands), [level, lands]);

  const ranchQuick = useMemo(() => {
    const lv = Math.max(1, Math.min(65, Number(ranchLevel) || 1));
    const list = ranchCalcData.animals.filter((a: any) => a.unlockLevel <= lv);
    const cubPrices = list.map((a: any) => a.cub.price).filter((p: number) => typeof p === 'number');
    return {
      lv,
      count: list.length,
      minCub: cubPrices.length ? Math.min(...cubPrices) : 0,
      buildings: Object.keys(ranchCalcData.buildings).length,
    };
  }, [ranchLevel]);

  const stats = useMemo(() => {
    const seedCat = itemsData.categories.find((c: any) => c.id === '05');
    const goldFruits = (mutationData.goldenAtlas?.goldenFruit?.length || 0)
      + (mutationData.goldenAtlas?.costumeFruit?.length || 0)
      + (mutationData.goldenAtlas?.eventFruit?.length || 0);
    const costumeCount = (costumeData as any).categories?.reduce((s: number, c: any) => s + c.items.length, 0) || 0;
    return {
      seeds: seedCat?.items.length || 0,
      goldFruits,
      mutations: mutationData.mutationTypes?.length || 0,
      lands: (landsData as any).plots?.length || 0,
      costumes: costumeCount,
      collectionItems: (collectionData as any).summary?.itemCount || 0,
      pedestals: ((collectionData as any).pedestals?.length || 0)
        + ((collectionData as any).orphanPedestals?.length || 0)
        + ((collectionData as any).retiredPedestals?.length || 0),
      itemTotal: itemsData.categories.reduce(
        (s: number, c: any) => s + (c.items || []).filter((it: any) => !HIDDEN_ITEM_IDS.has(it.id)).length,
        0,
      ),
      itemCats: itemsData.categories.length,
    };
  }, []);

  const topGold = useMemo(() => {
    const arr = (mutationData.goldenAtlas?.goldenFruit || []) as any[];
    return [...arr].sort((a, b) => (b.points || 0) - (a.points || 0)).slice(0, 3);
  }, []);

  const atlasTiles = useMemo(() => {
    const countOf: Record<string, number | undefined> = {
      crops: stats.seeds,
      costume: stats.costumes,
      lands: stats.lands,
      collection: stats.collectionItems,
      pedestal: stats.pedestals,
      mutation: stats.mutations + stats.goldFruits,
    };
    const targetOf: Record<string, string> = {
      crops: 'atlas',
      costume: 'atlas_costume',
      lands: 'atlas_lands',
      collection: 'atlas_collection',
      pedestal: 'atlas_pedestal',
      mutation: 'atlas_mutation',
    };
    return ATLAS_TABS
      .filter((t) => targetOf[t.id])
      .map((t) => ({ ...t, count: countOf[t.id], target: targetOf[t.id] }));
  }, [stats]);

  return (
    <div className="space-y-6">

      {/* 品牌色概览条：标题 + 数据版本 + 四个关键数字（替代原来的四张统计卡） */}
      <section
        className="relative overflow-hidden rounded-[16px] text-[var(--on-primary)] px-4 py-4 sm:px-5"
        style={{
          background:
            'radial-gradient(120% 140% at 100% 0%, color-mix(in srgb, var(--primary-hover) 70%, #fff 30%) 0%, var(--primary) 55%, var(--primary-hover) 100%)',
        }}
      >
        <Icon as={Wheat} size="lg" className="absolute -right-3 -top-4 opacity-[0.14]" style={{ width: 112, height: 112 }} />
        <div className="relative">
          <div className="flex items-baseline justify-between gap-3">
            <h1 className="text-[18px] font-bold tracking-[-0.02em]">收益速算</h1>
            {DATA_VERSION && <span className="text-[11px] opacity-90">数据截至 {DATA_VERSION}</span>}
          </div>
          <div className="grid grid-cols-4 gap-1 mt-3 max-w-[520px] stagger">
            {[
              ['作物', stats.seeds],
              ['超变', stats.goldFruits],
              ['变异', stats.mutations],
              ['地块', stats.lands],
            ].map(([label, value]) => (
              <div key={label as string}>
                <div className="font-mono tabular-nums text-[19px] font-bold leading-none">
                  <AnimatedNumber value={value as number} />
                </div>
                <div className="text-[11px] opacity-90 mt-1">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 本期内容 */}
      <section>
        <SectionHeader title="本期内容" icon={Sparkles} />
        <div className="grid gap-2">
          <RowCard onClick={() => onNavigate('more_ranch')} chevron tone="success">
            <div className="flex items-center gap-3">
              <span className="w-12 h-12 shrink-0 rounded-[10px] grid place-items-center bg-[var(--surface)] border border-[var(--border)] overflow-hidden">
                <FitImage src={publicUrl(FEATURE_IMAGES.ranch.src)} alt="牧场全览" fill={0.92} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-semibold truncate">牧场全览图</span>
                  <Chip tone="neutral" size="xs">{husbandryCount} 种</Chip>
                </div>
                <div className="text-[11px] text-[var(--text-tertiary)] truncate">
                  幼崽到整只 · 收益排行 · 建筑成本
                </div>
              </div>
            </div>
          </RowCard>
        </div>
      </section>

      {/* 主内容：桌面左右分栏 */}
      <div className="space-y-6 lg:grid lg:grid-cols-12 lg:gap-6 lg:space-y-0">

        <div className="space-y-6 lg:col-span-8">

          {/* 速算卡 */}
          <Card padding="lg">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-7 h-7 rounded-[6px] grid place-items-center bg-[var(--primary-subtle)] text-[var(--primary)]">
                <Icon as={Zap} size="sm" />
              </span>
              <h2 className="text-[15px] font-bold">收益计算</h2>
              <span className="ml-auto text-[11px] text-[var(--text-tertiary)]">点结果卡进入完整计算</span>
            </div>

            <SegmentedTabs
              items={[
                { id: 'farm', label: '农场', icon: Wheat, accent: 'brand' as const },
                { id: 'ranch', label: '牧场', icon: PawPrint, accent: 'earth' as const },
              ]}
              value={calcMode}
              onChange={(v) => setCalcMode(v as 'farm' | 'ranch')}
              full
            />

            <div className="mt-3 grid grid-cols-2 gap-2">
              {calcMode === 'farm' ? (
                <>
                  <label className="block">
                    <span className="block text-[12px] font-medium text-[var(--text-tertiary)] mb-1">账号等级</span>
                    <input
                      type="number"
                      value={level}
                      min={1}
                      max={280}
                      onChange={(e) => setLevel(Number(e.target.value) || 1)}
                      className="h-10 w-full rounded-[8px] px-2.5 text-center bg-[var(--surface)] border border-[var(--border)] font-mono text-[15px] font-semibold tabular-nums outline-none transition-[border-color,box-shadow] duration-150 focus:border-[var(--primary)] focus:ring-[3px] focus:ring-[var(--primary-subtle)]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[12px] font-medium text-[var(--text-tertiary)] mb-1">
                      土地总数
                      <span className="ml-1 text-[10px] font-normal text-[var(--ink-mute)]">最多 {MAX_LANDS}</span>
                    </span>
                    <input
                      type="number"
                      value={lands}
                      min={1}
                      max={MAX_LANDS}
                      step={1}
                      onChange={(e) => setLands(clampLands(Number(e.target.value) || 0))}
                      onBlur={() => setLands(v => (v >= 1 ? clampLands(v) : MAX_LANDS))}
                      className="h-10 w-full rounded-[8px] px-2.5 text-center bg-[var(--surface)] border border-[var(--border)] font-mono text-[15px] font-semibold tabular-nums outline-none transition-[border-color,box-shadow] duration-150 focus:border-[var(--primary)] focus:ring-[3px] focus:ring-[var(--primary-subtle)]"
                    />
                  </label>
                </>
              ) : (
                <>
                  <label className="block">
                    <span className="block text-[12px] font-medium text-[var(--text-tertiary)] mb-1">牧场等级</span>
                    <input
                      type="number"
                      value={ranchLevel}
                      min={1}
                      max={65}
                      onChange={(e) => setRanchLevel(Number(e.target.value) || 1)}
                      className="h-10 w-full rounded-[8px] px-2.5 text-center bg-[var(--surface)] border border-[var(--border)] font-mono text-[15px] font-semibold tabular-nums outline-none transition-[border-color,box-shadow] duration-150 focus:border-[var(--primary)] focus:ring-[3px] focus:ring-[var(--primary-subtle)]"
                    />
                  </label>
                  <div className="flex flex-col justify-end">
                    <span className="block text-[12px] font-medium text-[var(--text-tertiary)] mb-1">牧场满级</span>
                    <div className="h-10 flex items-center justify-center rounded-[8px] bg-[var(--bg-subtle)] font-mono text-[15px] font-semibold text-[var(--text-tertiary)]">65</div>
                  </div>
                </>
              )}
            </div>

            {/* 结果：推荐作物变化时整卡换入，数字从旧值滚到新值 */}
            <AnimatePresence mode="wait" initial={false}>
              {calcMode === 'farm' ? (
                result ? (
                  <motion.button
                    key={`farm-${result.seedId}`}
                    type="button"
                    initial={{ opacity: 0, y: 8, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.985 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    onClick={() => onNavigate('calc_farm')}
                    aria-label={`查看 ${result.name} 的完整计算`}
                    className="mt-3 w-full p-3 rounded-[12px] text-left transition-[filter,transform] duration-150 hover:brightness-[0.98] active:scale-[0.99] group"
                    style={{ background: 'linear-gradient(135deg, var(--success-bg) 0%, var(--data-gold-bg) 100%)' }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-16 shrink-0 rounded-[8px] grid place-items-center bg-[var(--surface)]">
                        <CropImage seedId={result.seedId} name={result.name} size={56} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-[11px] font-medium text-[var(--text-tertiary)]">最佳推荐</div>
                        <div className="text-[16px] font-bold truncate leading-tight">{result.name}</div>
                        <div className="flex items-baseline gap-1 mt-0.5">
                          <span className="font-mono tabular-nums text-[20px] font-bold text-[var(--primary)]">
                            <AnimatedNumber value={Math.round(result.expPerHour)} />
                          </span>
                          <span className="text-[11px] text-[var(--text-tertiary)]">经验/小时</span>
                        </div>
                      </div>
                      <div className="hidden sm:flex flex-col items-end gap-1 text-[11px] text-[var(--text-tertiary)]">
                        <span className="inline-flex items-center gap-1">
                          <Icon as={Trophy} size="xs" /> Lv{result.level}
                          {result.seasons > 1 ? ` · ${result.seasons}季` : ''}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Icon as={Clock} size="xs" /> {result.growTimeStr}
                        </span>
                        {result.gainPercent > 0 && (
                          <span className="inline-flex items-center gap-1 text-[var(--success-fg)]">
                            <Icon as={TrendingUp} size="xs" /> +{result.gainPercent.toFixed(0)}%
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 pt-2 border-t border-[var(--success-border)] flex items-center justify-end gap-1 text-[12px] font-semibold text-[var(--success-fg)]">
                      查看完整计算
                      <Icon as={ArrowRight} size="xs" className="transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </motion.button>
                ) : (
                  <motion.div
                    key="farm-empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="mt-3 p-4 text-center text-[12px] text-[var(--text-tertiary)] rounded-[10px] bg-[var(--bg-subtle)]"
                  >
                    请输入有效的等级和土地数
                  </motion.div>
                )
              ) : (
                <motion.button
                  key="ranch"
                  type="button"
                  initial={{ opacity: 0, y: 8, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.985 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => onNavigate('calc_ranch')}
                  aria-label="查看牧场完整计算"
                  className="mt-3 w-full p-3 rounded-[12px] text-left transition-[filter,transform] duration-150 hover:brightness-[0.98] active:scale-[0.99] group"
                  style={{ background: 'linear-gradient(135deg, var(--success-bg) 0%, var(--data-gold-bg) 100%)' }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-16 shrink-0 rounded-[8px] grid place-items-center bg-[var(--surface)]">
                      <RemoteImage urls={[publicUrl('ranch_images/60012_4.png')]} name="牧场" size={56} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-medium text-[var(--text-tertiary)]">Lv{ranchQuick.lv} 可养动物</div>
                      <div className="flex items-baseline gap-1">
                        <span className="font-mono tabular-nums text-[20px] font-bold text-[var(--data-earth)]">
                          <AnimatedNumber value={ranchQuick.count} />
                        </span>
                        <span className="text-[11px] text-[var(--text-tertiary)]">种</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-tertiary)] mt-0.5 truncate">
                        {ranchQuick.buildings} 类建筑 · 幼崽最低 {ranchQuick.minCub} 券
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 pt-2 border-t border-[var(--success-border)] flex items-center justify-end gap-1 text-[12px] font-semibold text-[var(--success-fg)]">
                    查看完整计算
                    <Icon as={ArrowRight} size="xs" className="transition-transform group-hover:translate-x-0.5" />
                  </div>
                </motion.button>
              )}
            </AnimatePresence>
          </Card>

          {/* 图鉴入口 */}
          <section>
            <SectionHeader
              title="图鉴"
              icon={Wheat}
              count={`${stats.seeds + stats.goldFruits + stats.lands + stats.collectionItems + stats.pedestals} 项`}
              action={{ label: '全部', onClick: () => onNavigate('atlas') }}
            />
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 stagger">
              {atlasTiles.map((t) => (
                <Tile
                  key={t.id}
                  label={t.label}
                  icon={t.icon}
                  image={ATLAS_TILE_IMAGES[t.id] ? publicUrl(ATLAS_TILE_IMAGES[t.id].src) : undefined}
                  count={t.count}
                  onClick={() => onNavigate(t.target)}
                />
              ))}
            </div>
          </section>
        </div>

        {/* 右侧栏 */}
        <div className="space-y-6 lg:col-span-4">

          {/* 黄金 Top3 */}
          <section>
            <SectionHeader
              title="黄金果实 Top 3"
              icon={Star}
              action={{ label: '全部', onClick: () => onNavigate('atlas_mutation') }}
            />
            <div className="space-y-2 stagger">
              {topGold.map((g, i) => {
                const urls = goldenAtlasImageUrls(g.name);
                return (
                  <RowCard key={g.name} onClick={() => onNavigate('atlas_mutation')}>
                    <div className="flex items-center gap-3">
                      <span
                        className={[
                          'w-5 h-5 shrink-0 grid place-items-center rounded-full font-mono text-[11px] font-bold',
                          i === 0
                            ? 'bg-[var(--data-gold-bg)] text-[var(--data-gold)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-tertiary)]',
                        ].join(' ')}
                      >
                        {i + 1}
                      </span>
                      <span className="w-10 h-10 shrink-0 rounded-[8px] grid place-items-center bg-[var(--data-gold-bg)]">
                        {urls.length > 0 ? (
                          <RemoteImage urls={urls} name={g.name} size={32} rounded />
                        ) : (
                          <CropImage seedId={g.seedId} name={g.name.replace(/^黄金·/, '')} size={32} />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-semibold truncate">{g.name}</div>
                        <div className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums">
                          经验 {g.exp} · 果实 {g.fruit}
                        </div>
                      </div>
                      <Chip tone="gold" size="xs">+{g.points}</Chip>
                    </div>
                  </RowCard>
                );
              })}
            </div>
          </section>

          {/* 道具入口 */}
          <RowCard onClick={() => onNavigate('items_seed')} chevron>
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 shrink-0 rounded-[8px] grid place-items-center bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <Icon as={ShoppingBag} size="md" />
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-semibold">商店道具</div>
                <div className="text-[11px] text-[var(--text-tertiary)]">
                  {stats.itemCats} 个分类 · {stats.itemTotal} 件
                </div>
              </div>
            </div>
          </RowCard>
        </div>
      </div>
    </div>
  );
}
