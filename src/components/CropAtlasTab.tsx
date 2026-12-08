import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, X, Sprout, Coins, Star, Package, Clock, Repeat } from 'lucide-react';
import seedsData from '../data/seeds.json';
import plantData from '../data/Plant.json';
import itemsData from '../data/items.json';
import fruitPricesData from '../data/fruit_prices.json';
import releaseBatches from '../data/release_batches.json';
import { CropImage, GrowthPhases, Portal, EmptyState, StatTile as StatTileBase, expPerHarvest, fruitPerHarvest, getExpLevel, saveExpLevel } from './shared';
import { SegmentedTabs } from './ui';

const seedsList = Array.isArray(seedsData) ? seedsData : (seedsData.rows || []);
const FRUIT_PRICES: Record<string, number> = (fruitPricesData as any).prices || {};

// ── 图鉴作物分组规则（用户约定，勿改顺序）──────────────────────
//   1 最新发布 → 2 天工(4) → 3 珍品(3) → 4 稀有(2) → 5 普通(1)
//   「最新发布」取 release_batches.json 里 latest 批次的种子集合；
//   每次游戏更新后跑 scripts/patch_release_batches.mjs 追加新批次即可自动置顶。
//   同一组内：发布由新到旧 → 等级升序 → seedId 兜底，保证顺序稳定。
const LATEST_IDS: Set<number> = new Set(
  ((releaseBatches as any).batches || [])
    .find((b: any) => b.date === (releaseBatches as any).latest)?.seedIds || []
);
const RELEASE_ORDER: Record<number, number> = {};
for (const it of ((itemsData as any).categories || []).find((c: any) => c.name === '种子')?.items || []) {
  RELEASE_ORDER[Number(it.id)] = Number(it.releaseOrder) || 0;
}
const GROUPS = [
  { label: '最新发布', hint: '本次更新新增', color: 'leaf' },
  { label: '天工', hint: '', color: 'sun' },
  { label: '珍品', hint: '', color: 'plum' },
  { label: '稀有', hint: '', color: 'sky' },
  { label: '普通', hint: '', color: 'earth' },
];
function groupOf(s: any): number {
  if (LATEST_IDS.has(Number(s.seedId))) return 0;
  return 5 - (Number(s.rarity) || 1); // 4→1, 3→2, 2→3, 1→4
}

function getPhases(seedId: number): { name: string; sec: number }[] {
  const pd = plantData.find((p: any) => Number(p.seed_id) === seedId);
  if (!pd?.grow_phases) return [];
  return pd.grow_phases.split(';').filter((x: string) => x.trim()).map((seg: string) => {
    const [name, s] = seg.split(':');
    return { name: name.trim(), sec: parseInt(s) || 0 };
  });
}

function fmtSec(sec: number) {
  if (sec < 60) return `${sec}秒`;
  const m = Math.floor(sec / 60);
  const r = sec % 60;
  if (m < 60) return r > 0 ? `${m}分${r}秒` : `${m}分钟`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return mm > 0 ? `${h}小时${mm}分` : `${h}小时`;
}

export default function CropAtlasTab() {
  const [search, setSearch] = React.useState('');
  const [seasonFilter, setSeasonFilter] = React.useState<'all' | '1' | '2'>('all');
  const [detail, setDetail] = React.useState<any>(null);
  // 特殊种子的经验随等级成长（exp_root=1.6），图鉴没有「当前等级」概念，
  // 用一个可保存的估算等级代替，默认 100 级。
  const [expLevel, setExpLevel] = React.useState<number>(() => (typeof window === 'undefined' ? 100 : getExpLevel()));
  const onExpLevelChange = (v: number) => {
    const n = Math.max(1, Math.min(300, Math.round(v) || 100));
    setExpLevel(n);
    saveExpLevel(n);
  };

  const filtered = seedsList
    .filter((s: any) => {
      if (search && !s.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (seasonFilter === '1' && s.seasons !== 1) return false;
      if (seasonFilter === '2' && s.seasons !== 2) return false;
      return true;
    })
    .sort((a: any, b: any) => {
      // 分组优先：最新发布 → 天工 → 珍品 → 稀有 → 普通
      const ga = groupOf(a), gb = groupOf(b);
      if (ga !== gb) return ga - gb;
      const oa = RELEASE_ORDER[Number(a.seedId)] || 0;
      const ob = RELEASE_ORDER[Number(b.seedId)] || 0;
      if (ob !== oa) return ob - oa;
      const la = a.requiredLevel || 0, lb = b.requiredLevel || 0;
      if (la !== lb) return la - lb;
      return Number(a.seedId) - Number(b.seedId);
    });

  const groupedRows = GROUPS.map((g, i) => ({ ...g, items: filtered.filter((s: any) => groupOf(s) === i) }))
    .filter(g => g.items.length > 0);

  return (
    <div className="space-y-4">
      {/* Hero */}
      <header className="page-header">
        <h2 className="page-header-title">
          全部 <span style={{ color: 'var(--leaf-deep)' }}>{seedsList.length}</span> 种作物
        </h2>
        <p className="page-header-subtitle">点开任意作物查看成长阶段与详细属性</p>
      </header>

      {/* Search + Filter */}
      <div className="sticker-pop p-3 space-y-2.5">
        <div className="flex items-center gap-2 px-2">
          <Search size={16} strokeWidth={2.5} className="text-[var(--ink-mute)] flex-shrink-0" />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="搜索作物名称…"
            className="input-line text-sm py-1" />
          {search && (
            <button onClick={() => setSearch('')}
              className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[var(--bg-2)]"
              aria-label="清空搜索">
              <X size={12} className="text-[var(--ink-mute)]" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <SegmentedTabs
            size="sm"
            items={[
              { id: 'all', label: '全部' },
              { id: '1', label: '单季' },
              { id: '2', label: '双季' },
            ]}
            value={seasonFilter}
            onChange={(id) => setSeasonFilter(id as 'all' | '1' | '2')}
          />
          <span className="ml-auto text-[11px] font-mono text-[var(--ink-mute)] tnum">显示 {filtered.length}</span>
        </div>
        <div className="flex items-center gap-2 px-2 text-[11px] text-[var(--ink-mute)]">
          <Star size={12} strokeWidth={2.5} className="text-[var(--plum)] flex-shrink-0" />
          <span className="flex-shrink-0">经验按</span>
          <input
            type="number" min={1} max={300} value={expLevel}
            onChange={e => onExpLevelChange(Number(e.target.value))}
            className="input-line w-16 text-center font-mono tnum py-0.5 text-[12px]"
            aria-label="经验估算等级" />
          <span className="flex-shrink-0">级估算</span>
          <span className="ml-auto text-[var(--ink-mute)]/80 hidden sm:inline">特殊种子经验随等级成长</span>
        </div>
      </div>

      {/* Grouped Grid：最新发布 → 天工 → 珍品 → 稀有 → 普通 */}
      {groupedRows.map((g, gi) => (
        <section key={g.label} className="space-y-2.5">
          <div className="flex items-center gap-2 px-1">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: `var(--${g.color})` }} />
            <span className="section-eyebrow">{g.label}</span>
            <span className="chip chip-ink">{g.items.length}</span>
            {g.hint && <span className="text-[11px] text-[var(--ink-mute)]">{g.hint}</span>}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {g.items.map((s: any, idx: number) => (
              <motion.div key={s.seedId}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.01, 0.3) }}
                onClick={() => setDetail(s)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDetail(s); } }}
                className="sticker sticker-press p-3 sm:p-4 cursor-pointer relative focus-visible:outline-2 focus-visible:outline-[var(--primary)]">
                <div className="flex items-center justify-between mb-2 sm:mb-3">
                  <span className="chip chip-leaf" style={{ fontSize: '0.6rem' }}>Lv{s.requiredLevel}</span>
                  <span className="flex items-center gap-1">
                    {gi === 0 && <span className="chip chip-berry" style={{ fontSize: '0.6rem' }}>新</span>}
                    {s.seasons === 2 && <span className="chip chip-berry" style={{ fontSize: '0.6rem' }}>双季</span>}
                  </span>
                </div>
                <div className="flex items-center justify-center my-2 sm:my-3 h-24 sm:h-32">
                  <CropImage seedId={s.seedId} name={s.name} className="w-20 h-20 sm:w-32 sm:h-32" />
                </div>
                <div className="text-center">
                  <div className="font-bold text-sm sm:text-base text-[var(--ink)] truncate">{s.name}</div>
                  <div className="text-[11px] sm:text-[11px] text-[var(--ink-mute)] mt-1 flex items-center justify-center gap-1.5">
                    <span className="flex items-center gap-0.5"><Star size={9} className="text-[var(--plum)]" />{expPerHarvest(s, expLevel)}</span>
                    <span className="text-[var(--line-strong)]">·</span>
                    <span className="flex items-center gap-0.5"><Coins size={9} className="text-[var(--sun-deep)]" />{s.price}</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </section>
      ))}

      {filtered.length === 0 && (
        <EmptyState emoji="🔍" title="没找到符合条件的作物" hint="试试别的关键词或切换过滤器" />
      )}

      {/* Detail Modal */}
      <AnimatePresence>
        {detail && (
          <Portal>
            <motion.div
              key="crop-modal"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={() => setDetail(null)}>
              <div className="absolute inset-0 bg-[var(--ink)]/40 backdrop-blur-sm" />
              <motion.div
                key="crop-modal-panel"
                initial={{ y: '100%', scale: 0.95 }}
                animate={{ y: 0, scale: 1 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 28, stiffness: 280 }}
                onClick={e => e.stopPropagation()}
                className="relative w-full sm:max-w-4xl lg:max-w-5xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl"
                style={{ background: 'var(--bg-paper)', border: '1.5px solid var(--line)', boxShadow: 'var(--shadow-sticker-lg)' }}>

              {/* Header */}
              <div className="sticky top-0 z-10 px-5 py-4 sm:px-6 sm:py-5 flex items-center justify-between"
                style={{ background: 'var(--bg-paper)', borderBottom: '1.5px solid var(--line)' }}>
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="w-20 h-20 sm:w-32 sm:h-32 rounded-2xl flex items-center justify-center"
                    style={{ background: 'var(--leaf-bg)' }}>
                    <CropImage seedId={detail.seedId} name={detail.name} className="w-16 h-16 sm:w-28 sm:h-28" />
                  </div>
                  <div>
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-[var(--ink)] leading-tight">{detail.name}</h3>
                    <div className="flex items-center gap-1.5 mt-1 sm:mt-1.5">
                      <span className="chip chip-leaf">Lv{detail.requiredLevel}</span>
                      {detail.seasons === 2 ? (
                        <span className="chip chip-berry">双季</span>
                      ) : (
                        <span className="chip chip-ink">单季</span>
                      )}
                    </div>
                  </div>
                </div>
                <button onClick={() => setDetail(null)}
                  className="w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ background: 'var(--bg-2)' }}
                  aria-label="关闭">
                  <X size={16} className="text-[var(--ink-soft)] sm:hidden" />
                  <X size={20} className="text-[var(--ink-soft)] hidden sm:block" />
                </button>
              </div>

              <div className="p-5 sm:p-6 space-y-5 sm:space-y-6">
                {/* Growth Phases Images */}
                <div>
                  <div className="section-eyebrow mb-2">成长阶段</div>
                  <div className="sticker-soft p-3 sm:p-4">
                    <GrowthPhases seedId={detail.seedId} />
                  </div>
                </div>

                {/* Stats Grid */}
                <div>
                  <div className="section-eyebrow mb-2">作物属性</div>
                  <div className="grid grid-cols-2 gap-2 sm:gap-3">
                    <StatTileBase label="购买价格" value={detail.price} color="sun" icon={<Coins size={12} strokeWidth={2.5} style={{ color: 'var(--sun-deep)' }} />} />
                    <StatTileBase label={`生长经验 · Lv${expLevel}`} value={expPerHarvest(detail, expLevel)} color="plum" icon={<Star size={12} strokeWidth={2.5} style={{ color: 'var(--plum-deep)' }} />} />
                    <StatTileBase label={`果实产量 · Lv${expLevel}`} value={`${fruitPerHarvest(detail, expLevel)} 个`} color="leaf" icon={<Package size={12} strokeWidth={2.5} style={{ color: 'var(--leaf-deep)' }} />} />
                    <StatTileBase label="收入/季" value={(() => {
                      const p = FRUIT_PRICES[String(detail.fruitId)] || 0;
                      const v = p * fruitPerHarvest(detail, expLevel);
                      if (!v) return '—';
                      if (v < 10000) return `${v}`;
                      // 与游戏一致：截断到 2 位有效数字（83,600 → 8.3万；138,720 → 13万）
                      const wan = v / 10000;
                      return `${wan >= 10 ? Math.floor(wan) : (Math.floor(wan * 10) / 10).toFixed(1)}万`;
                    })()} color="sun" icon={<Coins size={12} strokeWidth={2.5} style={{ color: 'var(--sun-deep)' }} />} />
                    <StatTileBase label="种植周期" value={detail.growTimeStr} color="sky" icon={<Clock size={12} strokeWidth={2.5} style={{ color: 'var(--sky-deep)' }} />} />
                    <StatTileBase label="季数" value={`${detail.seasons} 季`} color="orange" icon={<Repeat size={12} strokeWidth={2.5} style={{ color: 'var(--orange-deep)' }} />} />
                    <StatTileBase label="经验/小时" value={detail.growTimeSec > 0 ? Math.round(expPerHarvest(detail, expLevel) / (detail.growTimeSec / 3600)).toString() : '-'} color="berry" icon={<Sprout size={12} strokeWidth={2.5} style={{ color: 'var(--berry-deep)' }} />} />
                  </div>
                </div>

                {/* Detailed Phases */}
                {(() => {
                  const phases = getPhases(detail.seedId);
                  if (phases.length === 0) return null;
                  const totalSec = phases.reduce((a: number, b: any) => a + b.sec, 0);
                  return (
                    <div>
                      <div className="section-eyebrow mb-2">阶段详情</div>
                      <div className="sticker-soft p-3 sm:p-4">
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {phases.map((p, i) => {
                            const isMature = p.sec === 0;
                            return (
                              <span key={i}
                                className={`chip ${isMature ? 'chip-sun' : 'chip-leaf'}`}>
                                {p.name}{p.sec > 0 ? ` · ${fmtSec(p.sec)}` : ''}
                              </span>
                            );
                          })}
                        </div>
                        <div className="text-[11px] sm:text-[11px] font-mono text-[var(--ink-mute)] pt-2 border-t border-[var(--line)]">
                          总时长 <span className="font-bold text-[var(--ink)]">{fmtSec(totalSec)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </motion.div>
          </motion.div>
          </Portal>
        )}
      </AnimatePresence>
    </div>
  );
}
