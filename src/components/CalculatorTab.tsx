import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Trophy, Zap, Coins, Clock, TrendingUp, EyeOff } from 'lucide-react';
import seedsData from '../data/seeds.json';
import fruitPricesData from '../data/fruit_prices.json';
import { CropImage, plantAllPhasesMap, plantSeason2SecMap, plantSeason2PhasesMap, formatSec, LAND_BUFFS, MAX_LANDS, clampLands, compareSeedNewest, LATEST_SEED_IDS, NO_FERT_PLANT_SPEED, NORMAL_FERT_PLANT_SPEED, calcBestLands, EmptyState, ToggleCard, Portal, expPerHarvest, fruitPerHarvest } from './shared';
import { SegmentedTabs } from './ui';

// 果实商人收购单价（金币），来自 scripts/patch_seed_revenue.mjs。
// seeds.json 的 price 是「买种子的成本」，不能当收获所得用。
const FRUIT_PRICES: Record<string, number> = (fruitPricesData as any).prices || {};

function longestPhase(seedId: number): number {
  const phases = plantAllPhasesMap[seedId];
  if (!phases || phases.length < 2) return 0;
  const nonMature = phases.slice(0, -1);
  return Math.max(...nonMature);
}

const RANK_COLORS = [
  { bg: 'var(--sun-bg)', fg: 'var(--sun-deep)', medal: '🥇' },
  { bg: 'var(--bg-2)', fg: 'var(--ink-soft)', medal: '🥈' },
  { bg: 'var(--orange-bg)', fg: 'var(--orange-deep)', medal: '🥉' },
];

// 开关卡的图标：与 emoji 一一对应，换成线性图标保持全站一致
const TOGGLE_ICONS: Record<string, any> = {
  idealMode: Sparkles,
  hideSpecial: EyeOff,
  countSeedCost: Coins,
};

const FERT_LABEL: Record<string, string> = { none: '不施肥', normal: '常规施肥', smart: '智能施肥' };

export default function CalculatorTab() {
  const [level, setLevel] = useState<number | ''>(70);
  const [totalLands, setTotalLands] = useState<number | ''>(MAX_LANDS);
  const [redLands, setRedLands] = useState<number | ''>(0);
  const [blackLands, setBlackLands] = useState<number | ''>(0);
  const [goldLands, setGoldLands] = useState<number | ''>(0);
  const [purpleLands, setPurpleLands] = useState<number | ''>(0);
  // 2026-10-31：蓝晶土地（Lv125 起可升，产出 +400% / 经验 +30% / 变异 +125%）
  const [blueLands, setBlueLands] = useState<number | ''>(0);
  // 施肥方式三档：不施肥 / 常规施肥 / 智能施肥（智能 = 跳过长阶段，收益最高但耗肥）
  const [fertMode, setFertMode] = useState<'none' | 'normal' | 'smart'>('smart');
  const [idealMode, setIdealMode] = useState(false);
  const [hideSpecial, setHideSpecial] = useState(false);
  const [target, setTarget] = useState<'exp' | 'gold'>('exp');
  // 金币口径：扣掉买种子的成本 = 净收益；关掉 = 毛收益（种子为活动赠送/自留时适用）
  const [countSeedCost, setCountSeedCost] = useState(true);
  // 同数值合并：珍品/稀有一大批作物参数完全相同（同样的经验/产量/周期），
  // 不合并的话榜单前 20 会被 30 个一模一样的「孔雀草/萱草/紫薇…」占满。
  const [groupSame, setGroupSame] = useState(true);
  const [groupModal, setGroupModal] = useState<{ title: string; value: number; rows: any[] } | null>(null);

  // 土地总数只可能是 1–24（农场就 24 块地）。输入层已经 clamp，这里再兜一层，
  // 避免历史 state / 手动赋值绕过，导致产出按 12399 块地算。
  const totalLandsSafe = typeof totalLands === 'number' ? clampLands(totalLands) : 0;

  // 按当前等级自动配置土地（红 Lv28+/黑 Lv40+/金 Lv58+/紫 Lv90+）
  // 仅在非理想模式下生效；用户仍可手动调整
  React.useEffect(() => {
    if (idealMode) return;
    const lv = typeof level === 'number' ? level : 0;
    const tot = totalLandsSafe;
    if (tot <= 0) return;
    const best = calcBestLands(lv, tot);
    setRedLands(best.red);
    setBlackLands(best.black);
    setGoldLands(best.gold);
    setPurpleLands(best.purple);
    setBlueLands(best.blue);
  }, [level, totalLands, idealMode]);

  const calculatedRows = useMemo(() => {
    const currentLevel = typeof level === 'number' ? level : 1;
    const curTotal = totalLandsSafe;

    let actualNormal: number, actualRed: number, actualBlack: number, actualGold: number, actualPurple: number, actualBlue: number;
    if (idealMode) {
      const best = calcBestLands(currentLevel, curTotal);
      actualNormal = best.normal;
      actualRed = best.red;
      actualBlack = best.black;
      actualGold = best.gold;
      actualPurple = best.purple;
      actualBlue = best.blue;
    } else {
      const cbl = typeof blueLands === 'number' ? blueLands : 0;
      const cp = typeof purpleLands === 'number' ? purpleLands : 0;
      const cg = typeof goldLands === 'number' ? goldLands : 0;
      const cb = typeof blackLands === 'number' ? blackLands : 0;
      const cr = typeof redLands === 'number' ? redLands : 0;
      // 品质越高越先占位：蓝晶 > 紫晶 > 金 > 黑 > 红
      actualBlue = Math.min(cbl, curTotal);
      actualPurple = Math.min(cp, curTotal - actualBlue);
      actualGold = Math.min(cg, curTotal - actualBlue - actualPurple);
      actualBlack = Math.min(cb, curTotal - actualBlue - actualPurple - actualGold);
      actualRed = Math.min(cr, curTotal - actualBlue - actualPurple - actualGold - actualBlack);
      actualNormal = Math.max(0, curTotal - actualBlue - actualPurple - actualGold - actualBlack - actualRed);
    }

    const currentLands = actualNormal + actualRed + actualBlack + actualGold + actualPurple + actualBlue;
    if (currentLands === 0) return [];

    const plantSecNoFert = idealMode ? 0 : currentLands / NO_FERT_PLANT_SPEED;
    const plantSecFert = idealMode ? 0 : currentLands / NORMAL_FERT_PLANT_SPEED;
    // 三档施肥：不施肥（周期全量 + 种植慢）/ 常规施肥（每季减一个阶段）/ 智能施肥（减最长阶段）
    const fertilizing = fertMode !== 'none';
    const plantSec = fertilizing ? plantSecFert : plantSecNoFert;
    const seedsList = Array.isArray(seedsData) ? seedsData : (seedsData.rows || []);

    const landCounts = [
      { count: actualNormal, buff: LAND_BUFFS.normal },
      { count: actualRed, buff: LAND_BUFFS.red },
      { count: actualBlack, buff: LAND_BUFFS.black },
      { count: actualGold, buff: LAND_BUFFS.gold },
      { count: actualPurple, buff: LAND_BUFFS.purple },
      { count: actualBlue, buff: LAND_BUFFS.blue },
    ];

    const rows = [];
    for (const s of seedsList) {
      // 特殊作物（天工 / 活动限定）的 requiredLevel 是配置表里的占位值（200/201），
      // 实际不靠等级解锁，而是靠活动产出种子，因此不参与等级门槛过滤。
      // 常规作物仍按等级过滤：等级不够就不该出现在天梯榜里。
      const isSpecial = !!(s as any).isSpecial;
      if (!isSpecial && s.requiredLevel > currentLevel) continue;
      if (isSpecial && hideSpecial) continue;
      const seedId = s.seedId;
      const growTimeSec = s.growTimeSec;
      const seasons = s.seasons || 1;
      const hasSeasons = seasons >= 2;

      // 第一季 = 完整周期（growTimeSec = 全部非零阶段之和）。
      // 第二季只走 grow_phases 的最后两个非零阶段（配置依据见 shared.tsx）。
      const season2Sec = hasSeasons ? (plantSeason2SecMap[seedId] || 0) : 0;
      const season2Phases = plantSeason2PhasesMap[seedId] || [0];

      // 施肥口径：
      //   不施肥   → 不减任何阶段，种植/收获操作按「不施肥」速度
      //   常规施肥 → 每季减掉第一个阶段（第二季两段里减第一段）
      //   智能施肥 → 第一季减耗时最长的阶段；第二季只有两段，减较长的那段
      const reduceSecFirst = fertMode === 'none'
        ? 0
        : fertMode === 'smart' ? longestPhase(seedId) : (plantAllPhasesMap[seedId]?.[0] || 0);
      const reduceSecSecond = (hasSeasons && fertilizing && (typeof level === 'number' ? level >= 60 : true))
        ? (fertMode === 'smart' ? Math.max(...season2Phases) : (season2Phases[0] || 0))
        : 0;

      const totalGrowTimeSec = growTimeSec + (seasons - 1) * season2Sec;

      const totalGrowTimeFert = Math.max(1, growTimeSec - reduceSecFirst)
        + (seasons - 1) * Math.max(1, season2Sec - reduceSecSecond);
      const totalExp = expPerHarvest(s, currentLevel) * seasons;  // 每季经验相同；特殊种子按 exp_root 曲线还原
      // 金币：果实商人收购价 × 每季产量 × 季数；再按开关扣一次种子成本。
      const fruitPrice = FRUIT_PRICES[String((s as any).fruitId)] || 0;
      // 活动果实（奶茶季、红包等）不可售卖或非金币结算，其金币收益按 0 计，不能回退到种子价。
      // 产量同样随等级成长（fruit_root，红薯 Lv177 = 611 个而非配置里的 48）。
      const revenuePerSeason = fruitPrice * fruitPerHarvest(s, currentLevel);
      const totalGoldGross = revenuePerSeason * seasons;   // 毛收入（未扣成本）
      // 种子成本每块地每周期各扣一次，不能跟着土地的产出加成一起放大。
      const seedCost = countSeedCost ? s.price : 0;

      let expPerHourNoFert = 0, expPerHourFert = 0, goldPerHourNoFert = 0, goldPerHourFert = 0;
      for (const { count, buff } of landCounts) {
        if (count <= 0) continue;
        const landGrowTimeSec = totalGrowTimeSec * buff.time;
        const landGrowTimeFert = totalGrowTimeFert * buff.time;
        const cycleNoFert = landGrowTimeSec + plantSecNoFert;
        // 当前施肥方式下的周期（不施肥时与 cycleNoFert 相同）
        const cycleFert = landGrowTimeFert + plantSec;
        expPerHourNoFert += (count * totalExp * buff.exp / cycleNoFert) * 3600;
        expPerHourFert += (count * totalExp * buff.exp / cycleFert) * 3600;
        // 土地产出加成只作用于果实收入；种子成本按每块地原价扣一次。
        const goldOnLand = Math.max(0, totalGoldGross * buff.yield - seedCost);
        goldPerHourNoFert += (count * goldOnLand / cycleNoFert) * 3600;
        goldPerHourFert += (count * goldOnLand / cycleFert) * 3600;
      }
      const gainPercent = expPerHourNoFert > 0 ? ((expPerHourFert - expPerHourNoFert) / expPerHourNoFert) * 100 : 0;
      const totalGrowTimeStr = seasons > 1 ? `${formatSec(totalGrowTimeSec)} (共${seasons}季)` : s.growTimeStr;
      rows.push({ ...s, growTimeFert: totalGrowTimeFert, growTimeFertStr: seasons > 1 ? `${formatSec(totalGrowTimeFert)} (共${seasons}季)` : formatSec(totalGrowTimeFert), growTimeStr: totalGrowTimeStr, expPerHourNoFert, expPerHourFert, goldPerHourNoFert, goldPerHourFert, gainPercent });
    }
    return rows;
  }, [level, totalLands, redLands, blackLands, goldLands, purpleLands, blueLands, fertMode, idealMode, hideSpecial, countSeedCost]);

  const sortedFert = [...calculatedRows].sort((a, b) => {
    const d = target === 'exp' ? b.expPerHourFert - a.expPerHourFert : b.goldPerHourFert - a.goldPerHourFert;
    // 数值相同时让发布更新的种子排前面（老的内测/已下架种子不再占榜首）
    return d !== 0 ? d : compareSeedNewest(a, b);
  });
  const bestFert = sortedFert[0];

  // 按「每小时收益 + 周期 + 季数」把完全同数值的作物并成一组（组内保持排序）
  const rankRows = useMemo(() => {
    const field = target === 'exp' ? 'expPerHourFert' : 'goldPerHourFert';
    if (!groupSame) return sortedFert.map(r => ({ sig: `s${r.seedId}`, value: Number(r[field]) || 0, rows: [r] }));
    const out: Array<{ sig: string; value: number; rows: any[] }> = [];
    const bySig = new Map<string, { sig: string; value: number; rows: any[] }>();
    for (const r of sortedFert) {
      const sig = `${Math.round(r[field])}|${Math.round(r.growTimeFert)}|${r.seasons}`;
      let g = bySig.get(sig);
      if (!g) {
        g = { sig, value: Number(r[field]) || 0, rows: [] };
        bySig.set(sig, g);
        out.push(g);
      }
      g.rows.push(r);
    }
    // 组内按「发布新→旧」重排，rows[0] 就是榜单上显示的那个代表
    for (const g of out) g.rows.sort(compareSeedNewest);
    return out;
  }, [sortedFert, target, groupSame]);

  const getRemaining = (type: string) => {
    const total = totalLandsSafe;
    const used = (typeof redLands === 'number' ? redLands : 0) + (typeof blackLands === 'number' ? blackLands : 0) + (typeof goldLands === 'number' ? goldLands : 0) + (typeof purpleLands === 'number' ? purpleLands : 0) + (typeof blueLands === 'number' ? blueLands : 0);
    if (type === 'normal') return Math.max(0, total - used);
    const vals: Record<string, number | ''> = { red: redLands, black: blackLands, gold: goldLands, purple: purpleLands, blue: blueLands };
    return typeof vals[type] === 'number' ? vals[type] : 0;
  };

  const landInputs: Array<{
    key: 'normal' | 'red' | 'black' | 'gold' | 'purple' | 'blue';
    label: string;
    sub: string;
    accent: 'earth' | 'berry' | 'soil' | 'sun' | 'plum' | 'sky';
    color: 'leaf' | 'orange' | 'sun' | 'berry' | 'sky' | 'plum' | 'ink' | 'earth' | 'soil';
    readonly?: boolean;
  }> = [
    { key: 'normal', label: '普通地', sub: '无加成', accent: 'earth', color: 'earth', readonly: true },
    { key: 'red',    label: '红土地', sub: '产 +100%',              accent: 'berry', color: 'berry' },
    { key: 'black',  label: '黑土地', sub: '产 +200% · 速 -10%',    accent: 'soil',  color: 'soil' },
    { key: 'gold',   label: '金土地', sub: '产 +300% · 速 -20% · 经 +20%', accent: 'sun', color: 'sun' },
    { key: 'purple', label: '紫晶土地', sub: '产 +300% · 速 -20% · 经 +25%', accent: 'plum', color: 'plum' },
    // 2026-10-31 新增：蓝晶土地（enable_time 2026-11-02 10:00）
    { key: 'blue',   label: '蓝晶土地', sub: '产 +400% · 速 -20% · 经 +30%', accent: 'sky',  color: 'sky' },
  ];

  const toggles = [
    {
      id: 'idealMode',
      checked: idealMode,
      onChange: (v: boolean) => setIdealMode(v),
      disabled: false,
      emoji: '✨',
      label: '理想模式',
      hint: idealMode
        ? '忽略种植与施肥操作耗时，仅计算纯生长时间'
        : '计算包含种植和施肥的操作耗时',
      color: 'sun' as const,
    },
    {
      id: 'hideSpecial',
      checked: hideSpecial,
      onChange: (v: boolean) => setHideSpecial(v),
      disabled: false,
      emoji: '🚫',
      label: '屏蔽特殊作物',
      hint: hideSpecial
        ? '已只统计常规作物——活动结束后看这个更贴合实际'
        : '隐藏活动限定/无购买入口的作物（含普通~天工全品级），只看常驻常规作物',
      color: 'berry' as const,
    },
    {
      id: 'countSeedCost',
      checked: countSeedCost,
      onChange: (v: boolean) => setCountSeedCost(v),
      disabled: false,
      emoji: '🪙',
      label: '计入种子成本',
      hint: countSeedCost
        ? '金币=果实收入−种子钱（净收益）'
        : '金币=果实收入（毛收益，适合活动送种子）',
      color: 'orange' as const,
    },
  ];

  return (
    <div className="space-y-6">
      {/* CONFIG — Level, Lands, Optimization target */}
      <motion.section
        initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.05 }}
        className="sticker-lg p-5 sm:p-6 space-y-5">

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Level */}
          <div>
            <label className="block text-[12px] font-medium text-[var(--text-tertiary)] mb-1">
              账号等级
            </label>
            <input type="number" value={level}
              onChange={e => setLevel(e.target.value === '' ? '' : Number(e.target.value))}
              className="input-pop text-center"
              min={1} max={280} />
          </div>

          {/* Total Lands */}
          <div>
            <label className="block text-[12px] font-medium text-[var(--text-tertiary)] mb-1">
              土地总数
              <span className="ml-1 text-[10px] font-normal text-[var(--ink-mute)]">最多 {MAX_LANDS}</span>
            </label>
            <input type="number" value={totalLands}
              onChange={e => {
                const raw = e.target.value;
                if (raw === '') { setTotalLands(''); return; }
                // 硬上限：农场只有 24 块地，超出直接夹回 24，不让虚高数字进计算
                setTotalLands(clampLands(Number(raw)));
              }}
              onBlur={() => { if (totalLands === '') setTotalLands(MAX_LANDS); }}
              className="input-pop text-center"
              min={1} max={MAX_LANDS} step={1} />
          </div>

          {/* Target */}
          <div className="col-span-2">
            <label className="block text-[12px] font-medium text-[var(--text-tertiary)] mb-1">
              优化目标
            </label>
            <SegmentedTabs
              items={[
                { id: 'exp', label: '经验', icon: Zap },
                { id: 'gold', label: '金币', icon: Coins },
              ]}
              value={target}
              onChange={(id) => setTarget(id as 'exp' | 'gold')}
              full
            />
          </div>
        </div>

        {/* 施肥方式：三档 */}
        <div>
          <label className="block text-[12px] font-medium text-[var(--text-tertiary)] mb-1">
            施肥方式
          </label>
          <SegmentedTabs
            items={[
              { id: 'none', label: '不施肥' },
              { id: 'normal', label: '常规施肥' },
              { id: 'smart', label: '智能施肥' },
            ]}
            value={fertMode}
            onChange={(id) => setFertMode(id as 'none' | 'normal' | 'smart')}
            full
          />
          <p className="text-[11px] text-[var(--ink-mute)] mt-1.5 leading-relaxed">
            {fertMode === 'none'
              ? '不施肥：周期全量，种植/收获操作按不施肥速度（最慢但零化肥）'
              : fertMode === 'normal'
                ? '常规施肥：每季减掉第一个生长阶段（双季作物的第二季同理）'
                : '智能施肥：第一季减耗时最长的阶段；第二季减两段里较长的那段（化肥消耗最大）'}
          </p>
        </div>

        {/* Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5">
          {toggles.map(t => (
            <ToggleCard
              key={t.id}
              checked={t.checked}
              onChange={t.onChange}
              disabled={t.disabled}
              icon={TOGGLE_ICONS[t.id]}
              label={t.label}
              hint={t.hint}
              color={t.color}
            />
          ))}
        </div>
      </motion.section>

      {/* LAND ALLOCATION */}
      <AnimatePresence mode="wait">
        {!idealMode && (
          <motion.section
            key="lands"
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}>
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="section-eyebrow">土地配置</div>
              <div className="text-[11px] font-mono text-[var(--ink-mute)] tnum">
                已分配 {(typeof redLands === 'number' ? redLands : 0) + (typeof blackLands === 'number' ? blackLands : 0) + (typeof goldLands === 'number' ? goldLands : 0) + (typeof purpleLands === 'number' ? purpleLands : 0) + (typeof blueLands === 'number' ? blueLands : 0)} / {totalLandsSafe}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5">
              {landInputs.map(li => {
                const value = li.key === 'red' ? redLands : li.key === 'black' ? blackLands : li.key === 'gold' ? goldLands : li.key === 'purple' ? purpleLands : li.key === 'blue' ? blueLands : 0;
                const tileBg = `var(--${li.color}-bg)`;
                // 黑土地用更深的描边强化「厚重感」，与普通地（earth）拉开层次
                const tileBorder = li.color === 'soil' ? 'var(--soil-deep)' : `var(--${li.color})`;
                return (
                  <div key={li.key} className="p-2 sm:p-3 rounded-xl sm:rounded-2xl"
                    style={{
                      background: tileBg,
                      border: `1.5px solid ${tileBorder}`,
                      opacity: li.readonly ? 0.85 : 1,
                    }}>
                    <div className="flex items-center justify-end mb-1.5 sm:mb-2">
                      <span className="chip" style={{ background: 'rgba(255,255,255,0.6)', color: 'var(--ink)' }}>
                        {li.readonly ? '剩余' : '配置'}
                      </span>
                    </div>
                    <div className="text-[11px] font-bold text-[var(--ink)] leading-none">{li.label}</div>
                    <div className="text-[11px] text-[var(--ink-soft)] mt-0.5 leading-tight h-6">{li.sub}</div>
                    {li.readonly ? (
                      <div className="font-mono tnum text-2xl sm:text-3xl font-bold text-[var(--ink)] mt-1">{getRemaining(li.key)}</div>
                    ) : (
                      <input type="number" placeholder="0"
                        value={value === 0 ? '' : value}
                        className="w-full bg-transparent font-mono tnum text-2xl sm:text-3xl font-bold text-[var(--ink)] outline-none placeholder:text-[var(--ink-mute)]/40 mt-1"
                        onChange={e => {
                          const val = e.target.value === '' ? '' : Number(e.target.value);
                          const curTotal = totalLandsSafe;
                          const others = { red: redLands, black: blackLands, gold: goldLands, purple: purpleLands, blue: blueLands };
                          const otherSum = Object.entries(others).filter(([k]) => k !== li.key).reduce((a: number, [_, v]) => a + (typeof v === 'number' ? v : 0), 0);
                          const max = Math.max(0, curTotal - otherSum);
                          const setter = li.key === 'red' ? setRedLands : li.key === 'black' ? setBlackLands : li.key === 'gold' ? setGoldLands : li.key === 'purple' ? setPurpleLands : setBlueLands;
                          if (typeof val === 'number') (setter as any)(Math.min(val, max)); else (setter as any)('');
                        }} />
                    )}
                  </div>
                );
              })}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* RESULTS */}
      {calculatedRows.length > 0 && bestFert && (
        <>
          {/* Winner Card — 与首页速算结果同构：白卡 + 大数字，不再用渐变底 */}
          <motion.section
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.05 }}
            className="sticker-lg p-4 sm:p-5">

            <div className="flex items-center gap-2 mb-3">
              <span className="w-6 h-6 rounded-[6px] grid place-items-center bg-[var(--data-gold-bg)] text-[var(--data-gold)]">
                <Trophy size={13} strokeWidth={1.5} />
              </span>
              <span className="text-[12px] font-semibold text-[var(--text-tertiary)]">
                最佳推荐 · {FERT_LABEL[fertMode]}
              </span>
            </div>

            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[10px] grid place-items-center bg-[var(--bg-subtle)] shrink-0">
                <CropImage seedId={bestFert.seedId} name={bestFert.name} size={56} className="sm:hidden" />
                <CropImage seedId={bestFert.seedId} name={bestFert.name} size={72} className="hidden sm:block" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="text-[11px] text-[var(--text-tertiary)] mb-0.5">
                  {(bestFert as any).isSpecial
                    ? `特殊作物 · ${bestFert.seasons > 1 ? `${bestFert.seasons} 季作物` : '单季作物'}`
                    : `Lv${bestFert.requiredLevel} · ${bestFert.seasons > 1 ? `${bestFert.seasons} 季作物` : '单季作物'}`}
                </div>
                <h2 className="text-[18px] sm:text-[22px] font-bold text-[var(--text)] truncate leading-tight">
                  {bestFert.name}
                </h2>
                <div className="font-mono tnum text-[22px] sm:text-[28px] font-bold text-[var(--primary)] mt-0.5 leading-tight">
                  {(target === 'exp' ? bestFert.expPerHourFert : bestFert.goldPerHourFert).toFixed(0)}
                  <span className="text-[12px] font-medium text-[var(--text-tertiary)] ml-1">/小时</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-[var(--border)]">
              <div>
                <div className="text-[11px] text-[var(--text-tertiary)] mb-0.5">每日</div>
                <div className="font-mono tnum text-[13px] sm:text-[15px] font-semibold text-[var(--text)]">
                  {Math.round((target === 'exp' ? bestFert.expPerHourFert : bestFert.goldPerHourFert) * 24).toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--text-tertiary)] mb-0.5">周期</div>
                <div className="font-mono text-[12px] sm:text-[13px] font-semibold text-[var(--text)] flex items-center gap-1 mt-0.5">
                  <Clock size={11} strokeWidth={1.5} className="text-[var(--text-tertiary)]" />
                  {bestFert.growTimeFertStr}
                </div>
              </div>
              {bestFert.gainPercent > 0 && (
                <div>
                  <div className="text-[11px] text-[var(--text-tertiary)] mb-0.5">提升</div>
                  <div className="font-mono tnum text-[13px] sm:text-[15px] font-semibold text-[var(--success-fg)] flex items-center gap-1">
                    <TrendingUp size={11} strokeWidth={1.5} />
                    +{bestFert.gainPercent.toFixed(0)}%
                  </div>
                </div>
              )}
            </div>
          </motion.section>

          {/* Leaderboard */}
          <motion.section
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.15 }}
            className="sticker-lg overflow-hidden">

            <div className="flex items-center justify-between gap-2 flex-wrap px-5 py-3.5"
              style={{ background: 'var(--bg-2)', borderBottom: '1.5px solid var(--line)' }}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base">🏆</span>
                <span className="font-display text-base font-bold text-[var(--ink)]">
                  {target === 'exp' ? '经验天梯榜' : '金币天梯榜'}
                </span>
                <span className="chip chip-ink">TOP 20</span>
                {target === 'gold' && (
                  <span className="chip" style={{ background: 'var(--sun-bg)', color: 'var(--sun-deep)' }}>
                    {countSeedCost ? '净收益' : '毛收益'}
                  </span>
                )}
                {hideSpecial && (
                  <span className="chip" style={{ background: 'var(--berry-bg)', color: 'var(--berry-deep)' }}>
                    已屏蔽特殊作物
                  </span>
                )}
              </div>
              <span className="flex items-center gap-2 ml-auto">
                <button type="button"
                  onClick={() => { setGroupSame(v => !v); setGroupModal(null); }}
                  className="text-[11px] px-2 py-0.5 rounded-full"
                  style={{
                    background: groupSame ? 'var(--leaf-bg)' : 'var(--surface)',
                    color: groupSame ? 'var(--leaf-deep)' : 'var(--ink-mute)',
                    border: `1px solid ${groupSame ? 'var(--leaf)' : 'var(--line)'}`,
                  }}>
                  {groupSame ? '同值合并' : '按种展开'}
                </button>
                <span className="text-[11px] font-mono text-[var(--ink-mute)] whitespace-nowrap">
                  共 {sortedFert.length} 种{groupSame ? ` · ${rankRows.length} 组` : ''}
                </span>
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="table-clean table-fixed">
                <colgroup>
                  <col className="w-11" />
                  <col />
                  <col className="w-14" />
                  <col className="w-24 hidden sm:table-column" />
                  <col className="w-24" />
                </colgroup>
                <thead>
                  <tr>
                    <th className="text-center">#</th>
                    <th>作物</th>
                    <th className="text-center">等级</th>
                    <th className="text-center hidden sm:table-cell">周期</th>
                    <th className="text-right">{target === 'exp' ? '经验/小时' : (countSeedCost ? '净金币/小时' : '金币/小时')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rankRows.slice(0, 20).map((g, i) => {
                    const row = g.rows[0];
                    const multi = g.rows.length > 1;
                    const rank = RANK_COLORS[i];
                    const lvOf = (r: any) => (r.isSpecial ? '活动' : `Lv${r.requiredLevel}`);
                    const lvText = multi
                      ? (row.isSpecial ? '活动' : (() => {
                          const lvs = g.rows.map((r: any) => Number(r.requiredLevel) || 0).filter((x: number) => x > 0);
                          return lvs.length ? `Lv${Math.min(...lvs)}~${Math.max(...lvs)}` : '活动';
                        })())
                      : lvOf(row);
                    return (
                      <tr key={g.sig} className={multi ? 'group cursor-pointer' : 'group'}
                        onClick={multi ? () => setGroupModal({ title: row.name, value: g.value, rows: g.rows }) : undefined}>
                          <td className="text-center">
                            {rank ? (
                              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs mx-auto"
                                style={{ background: rank.bg }}>
                                <span>{rank.medal}</span>
                              </div>
                            ) : (
                              <div className="w-7 h-7 rounded-full flex items-center justify-center font-mono font-bold text-xs text-[var(--ink-mute)] mx-auto"
                                style={{ background: 'var(--bg-2)' }}>
                                {i + 1}
                              </div>
                            )}
                          </td>
                          <td>
                            <div className="flex items-center gap-2 min-w-0">
                              <CropImage seedId={row.seedId} name={row.name} size={40} />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="font-bold text-sm text-[var(--ink)] leading-tight truncate flex-1 min-w-0"
                                    title={multi ? g.rows.map((r: any) => r.name).join(' / ') : row.name}>
                                    {row.name}
                                  </span>
                                  {multi && (
                                    <span className="flex-shrink-0 text-[10px] text-[var(--ink-mute)]">›</span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 min-w-0 overflow-hidden whitespace-nowrap">
                                  {LATEST_SEED_IDS.has(Number(row.seedId)) && (
                                    <span className="text-[11px] font-bold px-1.5 py-px rounded-full flex-shrink-0"
                                      title="本次更新（最新一批）新增的种子"
                                      style={{ background: 'var(--leaf-bg)', color: 'var(--leaf-deep)' }}>
                                      新
                                    </span>
                                  )}
                                  {(row as any).isSpecial && (
                                    <span className="text-[11px] font-bold px-1.5 py-px rounded-full"
                                      style={{ background: 'var(--berry-bg)', color: 'var(--berry-deep)' }}>
                                      特殊
                                    </span>
                                  )}
                                  {row.seasons > 1 && <div className="text-[11px] text-[var(--berry-deep)] font-bold">{row.seasons} 季</div>}
                                  {multi && (
                                    <span className="text-[10px] font-bold px-1 rounded-full flex-shrink-0"
                                      title={`另有 ${g.rows.length - 1} 种作物数值完全相同，点行展开`}
                                      style={{ background: 'var(--bg-2)', color: 'var(--ink-soft)' }}>
                                      +{g.rows.length - 1} 种
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="text-center">
                            <span className="font-mono tnum text-xs font-bold text-[var(--ink-soft)]">{lvText}</span>
                          </td>
                          <td className="text-center text-[11px] font-mono text-[var(--ink-mute)] hidden sm:table-cell whitespace-nowrap">
                            {row.growTimeFertStr}
                          </td>
                          <td className="text-right">
                            <span className="font-mono tnum text-sm font-bold whitespace-nowrap"
                              style={{ color: target === 'exp' ? 'var(--leaf-deep)' : 'var(--orange-deep)' }}>
                              {(target === 'exp' ? row.expPerHourFert : row.goldPerHourFert).toFixed(0)}
                            </span>
                          </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.section>
        </>
      )}

      {calculatedRows.length === 0 && (
        <EmptyState
          emoji="🌱"
          title="配置土地后开始计算"
          hint="设置等级、土地数与各类土地分配，结果会出现在这里"
        />
      )}

      {/* 同数值作物清单：点榜单里带 +N 的行打开 */}
      {groupModal && (
        <Portal>
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4"
          style={{ background: 'rgba(15,23,42,.55)' }}
          onClick={() => setGroupModal(null)}>
          <div className="sticker-lg w-full max-w-sm max-h-[80vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2 px-4 pt-3.5 pb-2.5 sticky top-0"
              style={{ background: 'var(--bg-paper)', borderBottom: '1.5px solid var(--line)' }}>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-[var(--ink)] truncate">
                  {groupModal.title} 等 {groupModal.rows.length} 种
                </div>
                <div className="text-[11px] text-[var(--ink-mute)] mt-0.5">
                  {target === 'exp' ? '经验' : '净金币'} {Math.round(groupModal.value).toLocaleString()}/小时 · 参数完全相同
                </div>
              </div>
              <button onClick={() => setGroupModal(null)}
                className="text-[11px] px-2 py-0.5 rounded-full flex-shrink-0"
                style={{ background: 'var(--bg-2)', color: 'var(--ink-soft)' }}>
                关闭
              </button>
            </div>
            <div className="p-3 grid grid-cols-2 gap-1.5">
              {groupModal.rows.map((r: any) => (
                <div key={r.seedId} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 min-w-0"
                  style={{ background: 'var(--bg-2)' }}>
                  <CropImage seedId={r.seedId} name={r.name} size={26} />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[var(--ink)] truncate">
                      {r.name}
                      {LATEST_SEED_IDS.has(Number(r.seedId)) && (
                        <span className="ml-1 text-[9px] font-bold px-1 rounded-full align-middle"
                          style={{ background: 'var(--leaf-bg)', color: 'var(--leaf-deep)' }}>新</span>
                      )}
                    </div>
                    <div className="text-[10px] text-[var(--ink-mute)]">
                      {r.isSpecial ? '活动' : `Lv${r.requiredLevel}`}{r.seasons > 1 ? ` · ${r.seasons} 季` : ''}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        </Portal>
      )}
    </div>
  );
}
