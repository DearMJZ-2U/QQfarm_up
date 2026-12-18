import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles, Trophy, Zap, Clock, Home, PawPrint } from 'lucide-react';
import rawCalc from '../data/ranch_calc.json';
import { RemoteImage, StatTile, EmptyState, publicUrl } from './shared';
import { SegmentedTabs, Collapsible } from './ui';

/* ────────────────────────────────────────────────────────────
 * 牧场收益计算器
 * 数据：src/data/ranch_calc.json（scripts/build_ranch_calc_data.mjs 生成）
 * 口径：
 *   周期 = 幼崽 + 成长 + 产出轮数 × 每轮时长（可被罐头压缩）
 *   收益 = 轮数 ×（主产物价 × 数量 + 副产物价 × 数量）×（1 + 建筑售价加成）
 *   经验 = 轮数 × 产出经验 + 收获经验（1 + 建筑经验加成）
 *   牧草 = 周期 / 每份牧草可喂养秒数；固定按「农场草种」折算，成本自动计入（≈0）
 *   净金券 = 收益 − 幼崽价 − 罐头成本（牧草走金币，不占金券）
 * ──────────────────────────────────────────────────────────── */

interface Sells { cid: number; price: number }
interface AnimalRow {
  id: number; name: string; type: '窝' | '棚'; unlockLevel: number;
  infantSec: number; growSec: number; matureSec: number; roundSec: number; dropSec: number;
  maxCount: number; grassSec: number; produceExp: number; harvestExp: number;
  main: { id: number; name: string; price: number; count: number };
  by: { id: number; name: string; price: number; count: number };
  cub: { id: number; name: string; price: number; currency: number };
  image: string | null;
}
interface FacilityRow { id: number; level: number; capacity: number | null; cost: { currency: number; count: number }; secs: number; reqLevel: number | null; next: number | null }
interface CityRow extends FacilityRow { open: number; quota: Record<string, number> }
interface FacilityTile {
  key: 'coop' | 'shed' | 'grass';
  name: string; emoji: string; node: FacilityRow; level: number; max: number;
  set: (v: number) => void; rows: FacilityRow[]; count: number;
  locked?: boolean; // 棚：牧场等级不够，整卡置灰
  note: string; bonusText: string; color: 'leaf' | 'orange' | 'sun';
}
interface ShineSeries { id: number; name: string; colors: string[]; suffix: string }
interface ShineAura { seriesId: number; name: string; attrId: number; attr: string; kind: 'gain' | 'reduce'; values: number[] }
interface ShineResearch {
  animalId: number; name: string; type: string; assetBase: string; homeLevel: number | null;
  pine: number; coupon: number; shineCubItem: number; shineCubName: string; shineCubSell: number;
  rareFactor: { exp: number; coin: number; cone: number };
}
interface ShineData {
  slotCount: number; dropIntervalSec: number; maxUncollected: number; proNormal: number; proShinyCub: number;
  series: ShineSeries[];
  auras: ShineAura[];
  lab: {
    facilityId: number; name: string; unlockLevel: number; unlockDesc: string; size: string;
    levels: Array<{ level: number; slots: number; reduceBp: number }>;
    params: { freeCount: number; buyLimit: number; buyPrice: number; refreshWeekdays: number[] };
  };
  research: ShineResearch[];
}
interface CalcData {
  levels: Array<[number, number]>;
  animals: AnimalRow[];
  buildings: { coop: FacilityRow[]; shed: FacilityRow[]; grass: FacilityRow[]; city: CityRow[]; lab: Array<{ level: number; slots: number; reduceBp: number }> };
  bonuses: { coop: Array<{ level: number; priceBp: number; byPriceBp: number }>; shed: Array<{ level: number; expBp: number; byExpBp: number }> };
  grass: {
    item: { id: number; name: string };
    shop: { price: number; currency: number };
    crop: { name: string; growSec: number; yieldCount: number; exp: number; seedPrice: number };
  };
  cans: { list: Array<{ id: number; feedType: string; secs: number; name: string }>; normal: { name: string; desc: string }; organic: { name: string; desc: string } };
  shine: ShineData;
}
const DATA = rawCalc as unknown as CalcData;
const SHINE = DATA.shine;

const GRASS_SEED_PRICE = DATA.grass.crop.seedPrice || 10;   // 金币/包
const GRASS_PER_PACK = DATA.grass.crop.yieldCount || 20;
const GRASS_COIN_PER_UNIT = GRASS_SEED_PRICE / GRASS_PER_PACK;      // 0.5 金币/份
const GRASS_SEC_PER_UNIT = DATA.grass.crop.growSec / GRASS_PER_PACK; // 30 地秒/份

const fmt = (n: number, digits = 0) =>
  !isFinite(n) ? '—' : n.toLocaleString('zh-CN', { maximumFractionDigits: digits, minimumFractionDigits: 0 });

const fmtSec = (sec: number) => {
  if (!isFinite(sec) || sec <= 0) return '—';
  if (sec < 60) return `${Math.round(sec)}秒`;
  if (sec < 3600) return `${Math.round(sec / 60)}分钟`;
  const h = sec / 3600;
  if (h < 24) return `${h % 1 === 0 ? h.toFixed(0) : h.toFixed(1)}小时`;
  const d = Math.floor(h / 24);
  const rest = h - d * 24;
  return rest < 0.1 ? `${d}天` : `${d}天${rest.toFixed(0)}小时`;
};

/** 紧凑数字输入：标签 + 小输入框 + 单位，用在罐头/成本这类一行里挤很多字段的位置。
 *  不设隐藏的小数位数限制 —— 罐头时长按任意小时（可小数）填。 */
function MiniNum({
  label,
  unit,
  value,
  onChange,
  min = 0,
  max,
  step = 0.5,
  w = 54,
}: {
  label: string;
  unit?: string;
  value: number | '';
  onChange: (v: number | '') => void;
  min?: number;
  max?: number;
  step?: number;
  w?: number;
}) {
  return (
    <label className="flex items-center gap-1 text-[11px] font-mono text-[var(--ink-mute)] whitespace-nowrap">
      <span className="font-bold">{label}</span>
      <input
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        style={{ width: w }}
        className="input-pop input-mini font-mono" />
      {unit && <span>{unit}</span>}
    </label>
  );
}

const bonusAt = <T extends { level: number }>(rows: T[], lv: number): T => rows.find(r => r.level === lv) || rows[0];

/** 牧场等级默认值：55 */
const DEFAULT_RANCH_LEVEL = 55;
// 牧场等级上限跟数据走（v96 起 BigFarmLevel 1~90，旧版 65 写死会截断新等级）
const MAX_RANCH_LEVEL = DATA.levels[DATA.levels.length - 1]?.[0] || 65;
/** 棚解锁：首个棚动物（羊 70001）的解锁等级，配置为 21；未达标时整卡置灰、不计栏位 */
const SHED_UNLOCK = DATA.animals.filter(a => a.type === '棚').reduce((m, a) => Math.min(m, a.unlockLevel), 99);

/** 圆形步进按钮（尺寸可调：牧场等级用大号，建筑层级用小号） */
function RoundStep({ label, onClick, disabled, ariaLabel, size = 28 }: {
  label: string; onClick: () => void; disabled?: boolean; ariaLabel: string; size?: number;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={ariaLabel}
      className="grid place-items-center rounded-full font-bold leading-none transition active:scale-95 disabled:opacity-30"
      style={{
        width: size, height: size, flexShrink: 0,
        fontSize: Math.round(size * 0.52),
        background: 'var(--surface)', border: '1.5px solid var(--line)', color: 'var(--ink)',
        boxShadow: '0 1px 0 rgba(28,42,31,.06)',
      }}>
      {label}
    </button>
  );
}

function maxAllowedLevel(rows: FacilityRow[], ranchLevel: number) {
  let lv = 1;
  for (const r of rows) {
    if (r.reqLevel === null || r.reqLevel <= ranchLevel) lv = Math.max(lv, r.level);
  }
  return lv;
}
function cumulativeCost(rows: FacilityRow[], toLevel: number) {
  let cost = 0, secs = 0;
  for (const r of rows) {
    if (r.level > 1 && r.level <= toLevel) {
      cost += r.cost.count;
      secs += r.secs;
    }
  }
  return { cost, secs };
}

/** 罐头压缩：普通罐头每只每轮 1 个（削最长阶段）；有机罐头按「每轮用量」逐个削最长阶段，单阶段保留 30 秒操作时间 */
function stageSeconds(a: AnimalRow, normalHours: number, organicHours: number, organicCans: number, timeBp = 0) {
  // 蓝晶光环：全阶段时间 -x%（先按倍率缩放各阶段，再用罐头削减秒数）
  const timeMul = 1 - timeBp / 10000;
  const stages = [a.infantSec, a.growSec, ...Array(Math.max(1, a.maxCount)).fill(a.roundSec)]
    .map(Number)
    .map((v) => v * timeMul);
  const FLOOR = 30;
  if (normalHours > 0) {
    let idx = 0;
    for (let i = 1; i < stages.length; i++) if (stages[i] > stages[idx]) idx = i;
    stages[idx] = Math.max(FLOOR, stages[idx] - normalHours * 3600);
  }
  if (organicHours > 0 && organicCans > 0) {
    let budget = organicHours * 3600 * organicCans;
    for (let guard = 0; guard < 40 && budget > 0; guard++) {
      let idx = 0;
      for (let i = 1; i < stages.length; i++) if (stages[i] > stages[idx]) idx = i;
      if (stages[idx] <= FLOOR) break;
      const cut = Math.min(budget, stages[idx] - FLOOR);
      stages[idx] -= cut;
      budget -= cut;
    }
  }
  return stages;
}

interface Ctx {
  ranchLevel: number;
  coopLevel: number;
  shedLevel: number;
  normalHours: number;
  organicHours: number;
  organicCans: number; // 每轮有机罐头个数
  normalPrice: number; // 券/个
  organicPrice: number;// 券/个
  // 闪耀光环（万分比）：黄金 金券收益 / 紫晶 经验收益 / 蓝晶 全阶段时间 / 白晶 副产品数量
  auraCoinBp: number;
  auraExpBp: number;
  auraTimeBp: number;
  auraByBp: number;
}

interface Metrics {
  a: AnimalRow;
  cycleSec: number;
  baseCycleSec: number;
  grassPerCycle: number;
  grassPerHour: number;
  revenue: number;
  expCycle: number;
  coinCost: number;
  netCycle: number;
  netPerHour: number;
  expPerHour: number;
  grossPerHour: number;
  paybackH: number | null;
  priceBp: number;
  expBp: number;
}

function metricsOf(a: AnimalRow, ctx: Ctx): Metrics {
  const timeMul = 1 - ctx.auraTimeBp / 10000;
  const stages = stageSeconds(a, ctx.normalHours, ctx.organicHours, ctx.organicCans, ctx.auraTimeBp);
  const baseStages = [a.infantSec, a.growSec, ...Array(Math.max(1, a.maxCount)).fill(a.roundSec)].map((v) => Number(v) * timeMul);
  const baseCycleSec = baseStages.reduce((x, y) => x + y, 0);
  const cycleSec = Math.max(1, stages.reduce((x, y) => x + y, 0), baseCycleSec * 0.5);
  // 牧草按「连续消耗」计：一份草喂 grassSec 秒，周期内的消耗是小数，可跨轮结转
  const grassUnits = cycleSec / a.grassSec;
  const grassPerCycle = grassUnits;
  const grassPerHour = 3600 / a.grassSec;
  const priceBp = a.type === '窝' ? bonusAt(DATA.bonuses.coop, ctx.coopLevel).priceBp : 0;
  const byPriceBp = a.type === '窝' ? bonusAt(DATA.bonuses.coop, ctx.coopLevel).byPriceBp : 0;
  const expBp = a.type === '棚' ? bonusAt(DATA.bonuses.shed, ctx.shedLevel).expBp : 0;
  // 光环与建筑加成为加算（同一属性）：黄金 金券收益 / 紫晶 经验收益 / 白晶 副产品数量
  const coinBp = priceBp + ctx.auraCoinBp;
  const byCoinBp = byPriceBp + ctx.auraCoinBp;
  const totalExpBp = expBp + ctx.auraExpBp;
  const byCountMul = 1 + ctx.auraByBp / 10000;
  const revenue =
    a.maxCount * (a.main.price * a.main.count * (1 + coinBp / 10000) +
      a.by.price * a.by.count * byCountMul * (1 + byCoinBp / 10000));
  const expCycle = a.maxCount * a.produceExp * (1 + totalExpBp / 10000) + a.harvestExp * (1 + totalExpBp / 10000);
  // 牧草固定按农场草种折算：成本走金币（0.5 金币/份），不占金券，也不进净金券
  const coinCost = grassPerCycle * GRASS_COIN_PER_UNIT;
  const canCost = (ctx.normalHours > 0 ? ctx.normalPrice : 0) + (ctx.organicHours > 0 ? ctx.organicCans * ctx.organicPrice : 0);
  const netCycle = revenue - a.cub.price - canCost;
  const perHour = 3600 / cycleSec;
  return {
    a,
    cycleSec,
    baseCycleSec,
    grassPerCycle,
    grassPerHour,
    revenue,
    expCycle,
    coinCost,
    netCycle,
    netPerHour: netCycle * perHour,
    expPerHour: expCycle * perHour,
    grossPerHour: revenue * perHour,
    paybackH: netCycle > 0 ? a.cub.price / (netCycle * perHour) : null,
    priceBp,
    expBp,
  };
}

const RANKS = [
  { bg: 'linear-gradient(135deg,#FFD75E,#F5A623)', medal: '🥇' },
  { bg: 'linear-gradient(135deg,#E6EAF2,#B9C2D4)', medal: '🥈' },
  { bg: 'linear-gradient(135deg,#F2C79A,#CE8A4E)', medal: '🥉' },
];

export default function RanchCalcTab() {
  const [ranchLevel, setRanchLevel] = useState<number | ''>(DEFAULT_RANCH_LEVEL);
  // 游戏里牧场地图只有窝 / 棚 / 牧草机三种建筑，且窝、棚各只有 1 座 → 栏数完全由建筑等级决定
  const [coopLevel, setCoopLevel] = useState(() => maxAllowedLevel(DATA.buildings.coop, DEFAULT_RANCH_LEVEL));
  const [shedLevel, setShedLevel] = useState(() => maxAllowedLevel(DATA.buildings.shed, DEFAULT_RANCH_LEVEL));
  const [grassLevel, setGrassLevel] = useState(() => maxAllowedLevel(DATA.buildings.grass, DEFAULT_RANCH_LEVEL));
  const [canOn, setCanOn] = useState(false);
  const [normalCanH, setNormalCanH] = useState<number | ''>(12);
  const [organicCanH, setOrganicCanH] = useState<number | ''>(4);
  const [organicCans, setOrganicCans] = useState(1);
  const [normalPrice, setNormalPrice] = useState<number | ''>(0);
  const [organicPrice, setOrganicPrice] = useState<number | ''>(0);
  const [target, setTarget] = useState<'coupon' | 'exp'>('coupon');
  const [plan, setPlan] = useState<'money' | 'exp'>('money');
  // 闪耀光环：5 色系各 0~3 只，合计 ≤ 摆放上限（3 只）
  const [auraCounts, setAuraCounts] = useState<Record<number, number>>(() => Object.fromEntries(SHINE.series.map((sr) => [sr.id, 0])));
  const [labLevel, setLabLevel] = useState(1);

  const lv = typeof ranchLevel === 'number' ? Math.max(1, Math.min(MAX_RANCH_LEVEL, ranchLevel)) : 1;

  const maxCoop = useMemo(() => maxAllowedLevel(DATA.buildings.coop, lv), [lv]);
  const maxShed = useMemo(() => maxAllowedLevel(DATA.buildings.shed, lv), [lv]);
  const maxGrass = useMemo(() => maxAllowedLevel(DATA.buildings.grass, lv), [lv]);

  // 改牧场等级 → 窝 / 棚 / 牧草机自动跳到该级对应的最高级（栏数随之跳变）。
  // 玩家仍可自己降 / 升（受该级上限约束），再改一次等级就重新对齐。
  useEffect(() => {
    setCoopLevel(maxCoop);
    setShedLevel(maxShed);
    setGrassLevel(maxGrass);
  }, [lv, maxCoop, maxShed, maxGrass]);

  const autoSynced = coopLevel === maxCoop && shedLevel === maxShed && grassLevel === maxGrass;
  const restoreAuto = () => {
    setCoopLevel(maxCoop);
    setShedLevel(maxShed);
    setGrassLevel(maxGrass);
  };

  const coopLv = Math.min(coopLevel, maxCoop);
  const shedLv = Math.min(shedLevel, maxShed);
  const grassLv = Math.min(grassLevel, maxGrass);

  // 罐头时长按浮点小时算：实际用的时候不会卡整点，0.5h 粒度就够
  const nCanH = typeof normalCanH === 'number' ? Math.max(0, Math.min(24, normalCanH)) : 0;
  const oCanH = typeof organicCanH === 'number' ? Math.max(0, Math.min(24, organicCanH)) : 0;
  const normalHours = canOn ? nCanH : 0;
  const organicHours = canOn ? oCanH : 0;

  const auraTotal = SHINE.series.reduce((s, sr) => s + (auraCounts[sr.id] || 0), 0);
  const setAura = (sid: number, n: number) => {
    setAuraCounts((prev) => {
      const others = (Object.keys(prev) as unknown as string[]).filter((k) => Number(k) !== sid).reduce((s, k) => s + Number(prev[Number(k)] || 0), 0);
      const maxForThis = Math.max(0, Math.min(3, SHINE.slotCount - others));
      return { ...prev, [sid]: Math.max(0, Math.min(maxForThis, n)) };
    });
  };
  const auraBpOf = (attrId: number) => {
    const a = SHINE.auras.find((x) => x.attrId === attrId);
    if (!a) return 0;
    const c = auraCounts[a.seriesId] || 0;
    return c > 0 ? a.values[Math.min(c, a.values.length) - 1] : 0;
  };
  const auraCoinBp = auraBpOf(2001);
  const auraExpBp = auraBpOf(2002);
  const auraTimeBp = auraBpOf(2003);
  const auraByBp = auraBpOf(2004);
  const auraMutBp = auraBpOf(2005);
  const labUnlocked = lv >= SHINE.lab.unlockLevel;
  const labNode = SHINE.lab.levels.find((l) => l.level === labLevel) || SHINE.lab.levels[0];
  const labParams = SHINE.lab.params;

  const ctx: Ctx = {
    ranchLevel: lv, coopLevel: coopLv, shedLevel: shedLv,
    normalHours, organicHours, organicCans,
    normalPrice: typeof normalPrice === 'number' ? normalPrice : 0,
    organicPrice: typeof organicPrice === 'number' ? organicPrice : 0,
    auraCoinBp, auraExpBp, auraTimeBp, auraByBp,
  };

  const rows = useMemo(
    () => DATA.animals
      .filter(a => a.unlockLevel <= lv)
      .map(a => metricsOf(a, ctx))
      .sort((x, y) => target === 'exp'
      ? (y.expPerHour - x.expPerHour) || (x.cycleSec - y.cycleSec)
      : (y.netPerHour - x.netPerHour) || (x.cycleSec - y.cycleSec)),
    [lv, coopLv, shedLv, normalHours, organicHours, organicCans, normalPrice, organicPrice, target, auraCoinBp, auraExpBp, auraTimeBp, auraByBp],
  );

  const allRows = useMemo(() => DATA.animals.map(a => metricsOf(a, ctx)), [coopLv, shedLv, normalHours, organicHours, organicCans, normalPrice, organicPrice, auraCoinBp, auraExpBp, auraTimeBp, auraByBp]);
  const byType = (t: '窝' | '棚') => allRows.filter(r => r.a.type === t && r.a.unlockLevel <= lv);
  const bestCouponCoop = [...byType('窝')].sort((x, y) => y.netPerHour - x.netPerHour)[0];
  const bestCouponShed = [...byType('棚')].sort((x, y) => y.netPerHour - x.netPerHour)[0];
  const bestExpCoop = [...byType('窝')].sort((x, y) => y.expPerHour - x.expPerHour)[0];
  const bestExpShed = [...byType('棚')].sort((x, y) => y.expPerHour - x.expPerHour)[0];

  const coopNode = DATA.buildings.coop.find(r => r.level === coopLv) || DATA.buildings.coop[0];
  const shedNode = DATA.buildings.shed.find(r => r.level === shedLv) || DATA.buildings.shed[0];
  const grassNode = DATA.buildings.grass.find(r => r.level === grassLv) || DATA.buildings.grass[0];
  // 窝 / 棚各只有 1 座；棚要牧场 Lv21（首个棚动物「羊」）才解锁，未达标时置灰且不计栏位
  const shedUnlocked = lv >= SHED_UNLOCK;
  const coopCount = 1;
  const shedCount = shedUnlocked ? 1 : 0;
  const coopSlots = coopCount * (coopNode.capacity || 0);
  const shedSlots = shedCount * (shedNode.capacity || 0);
  const slots = coopSlots + shedSlots;

  const moneyCouponPerHour = coopSlots * (bestCouponCoop?.netPerHour || 0) + shedSlots * (bestCouponShed?.netPerHour || 0);
  const expPerHourTotal = coopSlots * (bestExpCoop?.expPerHour || 0) + shedSlots * (bestExpShed?.expPerHour || 0);
  // 赚钱配置下的经验速率（和冲级配置不同，用来给「升级耗时」一个真实口径）
  const expPerHourMoney = coopSlots * (bestCouponCoop?.expPerHour || 0) + shedSlots * (bestCouponShed?.expPerHour || 0);
  const grassPerDayTotal =
    coopSlots * (bestCouponCoop?.grassPerHour || 0) * 24 +
    shedSlots * (bestCouponShed?.grassPerHour || 0) * 24;
  const grassDays = grassPerDayTotal > 0 && grassNode.capacity ? grassNode.capacity / grassPerDayTotal : null;

  const buildCost =
    coopCount * cumulativeCost(DATA.buildings.coop, coopLv).cost +
    shedCount * cumulativeCost(DATA.buildings.shed, shedLv).cost +
    cumulativeCost(DATA.buildings.grass, grassLv).cost;
  const buildPayback = moneyCouponPerHour > 0 ? buildCost / moneyCouponPerHour : null;

  const curExp = DATA.levels.find(([l]) => l === lv)?.[1] ?? 0;
  const nextExp = DATA.levels.find(([l]) => l === lv + 1)?.[1];
  const needExp = nextExp !== undefined ? nextExp - curExp : null;
  const hoursToNext = needExp !== null && expPerHourTotal > 0 ? needExp / expPerHourTotal : null;
  const hoursToNextMoney = needExp !== null && expPerHourMoney > 0 ? needExp / expPerHourMoney : null;

  const ranked = [...rows];
  const winnerCoupon = [...rows].sort((x, y) => (y.netPerHour - x.netPerHour) || (x.cycleSec - y.cycleSec))[0];
  const winnerExp = [...rows].sort((x, y) => (y.expPerHour - x.expPerHour) || (x.cycleSec - y.cycleSec))[0];

  const canParts = [
    normalHours > 0 ? `普通 ${fmt(normalHours, 1)}h/只` : '',
    organicHours > 0 ? `有机 ${fmt(organicHours, 1)}h × ${organicCans}/轮` : '',
  ].filter(Boolean);
  const canLabel = canParts.length ? canParts.join(' + ') : '不使用罐头';

  const coopBp = bonusAt(DATA.bonuses.coop, coopLv).priceBp;
  const shedBp = bonusAt(DATA.bonuses.shed, shedLv).expBp;

  const facilityTiles: FacilityTile[] = [
    {
      key: 'coop', name: '窝', emoji: '🏠', node: coopNode, level: coopLv, max: maxCoop,
      set: setCoopLevel, rows: DATA.buildings.coop, count: coopCount,
      note: '',
      bonusText: bonusAt(DATA.bonuses.coop, coopLv).priceBp ? `售价 +${bonusAt(DATA.bonuses.coop, coopLv).priceBp / 100}%` : `Lv5 起 +10%（需牧场 Lv32）`,
      color: 'leaf',
    },
    {
      key: 'shed', name: '棚', emoji: '🏚️', node: shedNode, level: shedLv, max: maxShed,
      set: setShedLevel, rows: DATA.buildings.shed, count: shedCount,
      locked: !shedUnlocked,
      note: '',
      bonusText: !shedUnlocked ? '不计入栏位' : (bonusAt(DATA.bonuses.shed, shedLv).expBp ? `经验 +${bonusAt(DATA.bonuses.shed, shedLv).expBp / 100}%` : `Lv5 起 +10%（需牧场 Lv36）`),
      color: 'orange',
    },
  ];

  return (
    <div className="space-y-6">

      {/* CONFIG */}
      <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.05 }}
        className="sticker-lg p-4 sm:p-5 space-y-4">
        {/* 牧场等级：左标题 + 右 −/输入/+，一行到底，不再留半屏空白 */}
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1 flex items-baseline gap-x-2 flex-wrap">
            <span className="section-eyebrow">牧场等级</span>
            <span className="text-[11px] text-[var(--ink-mute)] leading-tight">1 – {MAX_RANCH_LEVEL} · 默认 {DEFAULT_RANCH_LEVEL} 级</span>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <RoundStep label="−" ariaLabel="降低牧场等级" onClick={() => setRanchLevel(Math.max(1, lv - 1))} disabled={lv <= 1} />
            <input type="number" value={ranchLevel} min={1} max={MAX_RANCH_LEVEL}
              onChange={e => {
                if (e.target.value === '') { setRanchLevel(''); return; }
                const n = Math.floor(Number(e.target.value));
                if (Number.isFinite(n)) setRanchLevel(Math.max(1, Math.min(MAX_RANCH_LEVEL, n)));
              }}
              onBlur={() => { if (ranchLevel === '' || !Number.isFinite(Number(ranchLevel))) setRanchLevel(DEFAULT_RANCH_LEVEL); }}
              style={{ width: 76, paddingLeft: 0, paddingRight: 0 }}
              className="input-pop text-center !py-1 !text-lg" />
            <RoundStep label="+" ariaLabel="提高牧场等级" onClick={() => setRanchLevel(Math.min(MAX_RANCH_LEVEL, lv + 1))} disabled={lv >= MAX_RANCH_LEVEL} />
          </div>
        </div>

        <div style={{ height: 1, background: 'var(--line)' }} />

        {/* 罐头 —— 两行紧凑数字输入：时长可填小数，不再按整点排按钮 */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="section-eyebrow">罐头加速</div>
            <button type="button" onClick={() => setCanOn(v => !v)} aria-pressed={canOn}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold transition"
              style={{
                background: canOn ? 'var(--berry)' : 'var(--bg-2)',
                color: canOn ? '#fff' : 'var(--ink-soft)',
                border: `1.5px solid ${canOn ? 'var(--berry)' : 'var(--line)'}`,
                boxShadow: canOn ? '0 2px 0 var(--berry-deep)' : 'none',
              }}>
              <span className="text-[11px] leading-none">🥫</span>
              <span>启用罐头</span>
            </button>
            <div className="ml-auto flex items-center gap-1 text-[11px] font-mono text-[var(--ink-mute)] whitespace-nowrap">
              {canOn && winnerCoupon && (
                <>
                  <span>周期</span>
                  <span className="tnum">{fmtSec(winnerCoupon.baseCycleSec)}</span>
                  <span>→</span>
                  <span className="tnum font-bold text-[var(--ink)]">{fmtSec(winnerCoupon.cycleSec)}</span>
                  {winnerCoupon.baseCycleSec > winnerCoupon.cycleSec && (
                    <span className="chip chip-berry !text-[11px] !px-1.5 !py-0">
                      -{fmt(100 - (winnerCoupon.cycleSec / winnerCoupon.baseCycleSec) * 100, 0)}%
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
            <MiniNum label="普通" unit="小时/只" value={normalCanH} max={24} step={0.5} w={46}
              onChange={v => { setNormalCanH(v); if (!canOn) setCanOn(true); }} />
            <MiniNum label="有机" unit="小时/个" value={organicCanH} max={24} step={0.5} w={46}
              onChange={v => { setOrganicCanH(v); if (!canOn) setCanOn(true); }} />
            <MiniNum label="×" unit="个" value={organicCans} min={1} max={6} step={1} w={38}
              onChange={v => setOrganicCans(Math.max(1, Math.min(6, Number(v) || 1)))} />
          </div>

          {canOn && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] text-[var(--ink-mute)]">
              <span className="font-mono">罐头成本</span>
              <MiniNum label="普通" unit="券/个" value={normalPrice} min={0} step={1}
                onChange={setNormalPrice} />
              <MiniNum label="有机" unit="券/个" value={organicPrice} min={0} step={1}
                onChange={setOrganicPrice} />
              <span className="text-[11px]">0 券 = 免费/库存充足（理论上限）</span>
            </div>
          )}
        </div>
      </motion.section>

      {/* 建筑 */}
      <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.08 }}>
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="section-eyebrow">建筑 · 随牧场等级自动匹配</div>
          {!autoSynced && (
            <button type="button" onClick={restoreAuto}
              className="chip flex-shrink-0 !text-[11px] !px-2 !py-0.5"
              style={{ background: 'var(--leaf-bg)', color: 'var(--leaf-deep)', border: '1px solid var(--leaf)' }}>
              恢复自动
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
          {facilityTiles.map(t => {
            const locked = !!t.locked;
            const next = t.rows.find(r => r.level === t.level + 1);
            const gated = next ? (next.reqLevel !== null && next.reqLevel > lv) : false;
            const hint = locked
              ? `牧场 Lv${SHED_UNLOCK} 解锁`
              : t.level >= t.max
                ? `已达上限 · 牧场 Lv${lv}`
                : !next
                  ? '已满级'
                  : gated
                    ? `需牧场 Lv${next.reqLevel}`
                    : `升 Lv${next.level} ${fmt(next.cost.count)}券`;
            return (
              <div key={t.key} className="rounded-xl p-2 flex flex-col"
                style={{
                  background: locked ? 'rgba(135,150,138,.14)' : `var(--${t.color}-bg)`,
                  border: `1.5px solid ${locked ? 'var(--line-strong)' : `var(--${t.color})`}`,
                  opacity: locked ? 0.72 : 1,
                }}>
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-[13px] leading-none" style={{ filter: locked ? 'grayscale(1)' : undefined }}>{t.emoji}</span>
                    <span className="text-[11px] font-bold truncate" style={{ color: locked ? 'var(--ink-mute)' : 'var(--ink)' }}>{t.name}</span>
                  </div>
                  <span className="chip flex-shrink-0 !text-[11px] !px-1.5 !py-0"
                    style={{ background: 'rgba(255,255,255,.7)', color: locked ? 'var(--ink-mute)' : 'var(--ink)' }}>
                    {locked ? '未解锁' : `Lv${t.level}`}
                  </span>
                </div>
                <div className="font-mono tnum text-lg font-bold leading-none mt-1.5"
                  style={{ color: locked ? 'var(--ink-mute)' : 'var(--ink)' }}>
                  {locked ? '—' : <>{t.node.capacity ?? t.count}<span className="text-[11px] font-bold text-[var(--ink-soft)] ml-1">栏</span></>}
                </div>
                <div className="text-[11px] text-[var(--ink-soft)] mt-1 leading-tight truncate">
                  {locked ? '牧场等级不足' : `1 座 × ${t.node.capacity} 栏`}
                </div>
                <div className="text-[11px] font-bold mt-0.5 leading-tight truncate"
                  style={{ color: locked ? 'var(--ink-mute)' : 'var(--leaf-deep)' }}>{t.bonusText}</div>
                <div className="flex items-center gap-1 mt-1.5">
                  <button className="btn btn-sm btn-ghost flex-1 !py-0.5 !text-[11px] !min-h-0"
                    onClick={() => t.set(Math.max(1, t.level - 1))} disabled={locked || t.level <= 1}>降</button>
                  <button className="btn btn-sm btn-ghost flex-1 !py-0.5 !text-[11px] !min-h-0"
                    onClick={() => t.set(Math.min(t.max, t.level + 1))} disabled={locked || t.level >= t.max}>升</button>
                </div>
                <div className="text-[11px] text-[var(--ink-mute)] mt-1 leading-tight truncate">{hint}</div>
              </div>
            );
          })}

          {/* 牧草机：手机整行通栏、桌面占右半区 —— 仓量 / 日耗 / 可撑天数 一行读完，不再是半格碎字 */}
          <div className="col-span-2 rounded-xl px-2.5 py-2 flex items-center gap-2.5"
            style={{ background: 'var(--sun-bg)', border: '1.5px solid var(--sun)' }}>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-[15px] leading-none">🌾</span>
              <div>
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-bold text-[var(--ink)]">牧草机</span>
                  <span className="chip !text-[11px] !px-1.5 !py-0"
                    style={{ background: 'rgba(255,255,255,.7)', color: 'var(--ink)' }}>Lv{grassLv}</span>
                </div>
                <div className="font-mono tnum text-base font-bold text-[var(--ink)] leading-none mt-1">
                  {fmt(grassNode.capacity || 0)}
                  <span className="text-[11px] font-bold text-[var(--ink-soft)] ml-1">份仓量</span>
                </div>
              </div>
            </div>
            <div className="flex-1 min-w-0 text-[11px] leading-[1.6] text-[var(--ink-soft)]">
              <div>满栏日耗 <b className="text-[var(--ink)]">{fmt(grassPerDayTotal)}</b> 份</div>
              <div className="font-bold text-[var(--leaf-deep)]">{grassDays ? `草仓可撑 ${fmt(grassDays, 1)} 天` : '不占草仓'}</div>
            </div>
            <div className="flex flex-col items-end gap-1 flex-shrink-0">
              <div className="flex items-center gap-1">
                <button className="btn btn-sm btn-ghost !py-0.5 !px-2 !text-[11px] !min-h-0"
                  onClick={() => setGrassLevel(Math.max(1, grassLv - 1))} disabled={grassLv <= 1}>降</button>
                <button className="btn btn-sm btn-ghost !py-0.5 !px-2 !text-[11px] !min-h-0"
                  onClick={() => setGrassLevel(Math.min(maxGrass, grassLv + 1))} disabled={grassLv >= maxGrass}>升</button>
              </div>
              <div className="text-[11px] text-[var(--ink-mute)] leading-tight whitespace-nowrap">
                {grassLv >= maxGrass ? `已达上限 · 牧场 Lv${lv}` : `可升 Lv${grassLv + 1}`}
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 闪耀玩法：光环 + 研究所/培育所 */}
      <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.09 }}
        className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="section-eyebrow">闪耀 · 在场光环（最多 {SHINE.slotCount} 只）</div>
          <span className="chip" style={{ background: 'var(--bg-2)', color: 'var(--ink-soft)' }}>
            已放 {auraTotal} / {SHINE.slotCount} 只
          </span>
        </div>
        <div className="sticker-lg p-3 sm:p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SHINE.series.map((sr) => {
              const aura = SHINE.auras.find((a) => a.seriesId === sr.id);
              const cnt = auraCounts[sr.id] || 0;
              const valBp = cnt > 0 && aura ? aura.values[Math.min(cnt, aura.values.length) - 1] : 0;
              return (
                <div key={sr.id} className="rounded-xl p-2 flex items-center gap-2"
                  style={{ background: cnt > 0 ? 'var(--sun-bg)' : 'var(--surface-soft)', border: `1.5px solid ${cnt > 0 ? 'var(--sun)' : 'var(--line)'}` }}>
                  <div className="flex gap-0.5 flex-shrink-0">
                    {sr.colors.slice(2, 5).map((c, i) => <span key={i} className="w-2.5 h-6 rounded-sm" style={{ background: c, border: '1px solid rgba(28,42,31,.12)' }} />)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs text-[var(--ink)]">{sr.name}</span>
                      <span className="text-[11px] text-[var(--ink-mute)] truncate">{aura?.attr}</span>
                    </div>
                    <div className="text-[11px] font-bold" style={{ color: cnt > 0 ? 'var(--sun-deep)' : 'var(--ink-mute)' }}>
                      {cnt > 0 ? `${aura?.kind === 'reduce' ? '-' : '+'}${fmt(valBp / 100, 1)}%` : '未摆放'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <RoundStep label="−" ariaLabel={`${sr.name}减一只`} size={24} onClick={() => setAura(sr.id, cnt - 1)} disabled={cnt <= 0} />
                    <span className="font-mono tnum font-bold text-sm w-4 text-center text-[var(--ink)]">{cnt}</span>
                    <RoundStep label="+" ariaLabel={`${sr.name}加一只`} size={24} onClick={() => setAura(sr.id, cnt + 1)} disabled={auraTotal >= SHINE.slotCount || cnt >= 3} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <span className="chip" style={{ background: 'var(--leaf-bg)', color: 'var(--leaf-deep)' }}>金券收益 +{fmt(auraCoinBp / 100, 1)}%</span>
            <span className="chip" style={{ background: 'var(--sky-bg)', color: 'var(--sky-deep)' }}>经验收益 +{fmt(auraExpBp / 100, 1)}%</span>
            <span className="chip" style={{ background: 'var(--plum-bg)', color: 'var(--plum-deep)' }}>全阶段时间 -{fmt(auraTimeBp / 100, 1)}%</span>
            <span className="chip" style={{ background: 'var(--sun-bg)', color: 'var(--sun-deep)' }}>副产品数量 +{fmt(auraByBp / 100, 1)}%</span>
            <span className="chip" style={{ background: 'var(--bg-2)', color: 'var(--ink-soft)' }}>变异触发 +{fmt(auraMutBp / 100, 1)}%（不计收益）</span>
          </div>
          <p className="text-[11px] text-[var(--ink-mute)] leading-relaxed">
            光环按「同色系在场只数」分 1 / 2 / 3 档，已实时计入下方排行榜与满栏总账（与建筑加成为加算；蓝晶时间缩短在罐头削减之前生效）。
            摆放中的闪耀动物每 {SHINE.dropIntervalSec / 3600} 小时掉 1 份闪耀礼包（最多 {SHINE.maxUncollected} 份），礼包内容未知，未计入收益。
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="section-eyebrow">{SHINE.lab.name}（培育所）· 培育闪耀幼崽</div>
          <span className="chip" style={{ background: labUnlocked ? 'var(--leaf-bg)' : 'var(--bg-2)', color: labUnlocked ? 'var(--leaf-deep)' : 'var(--ink-mute)' }}>
            {labUnlocked ? `已解锁 · ${labNode.slots} 研究位` : `牧场 Lv${SHINE.lab.unlockLevel} 解锁`}
          </span>
        </div>
        <div className="sticker-lg p-3 sm:p-4 space-y-3" style={{ opacity: labUnlocked ? 1 : 0.72 }}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-[var(--ink-mute)]">研究所等级</span>
            <SegmentedTabs size="sm" items={SHINE.lab.levels.map((l) => ({ id: String(l.level), label: `Lv${l.level}` }))}
              value={String(labLevel)} onChange={(id) => setLabLevel(Number(id))} />
            <span className="text-[11px] text-[var(--ink-soft)]">
              研究位 {labNode.slots} · 研究减免 {labNode.reduceBp / 100}%
            </span>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--ink-soft)]">
            <span>每周一 / 周五 0 点刷新：<b>{labParams.freeCount} 次免费</b> + <b>{labParams.buyLimit} 次 × {labParams.buyPrice} 点券</b></span>
            <span>每周最多 <b>{labParams.freeCount + labParams.buyLimit}</b> 只</span>
          </div>
          <div className="space-y-1.5">
            {SHINE.research.map((r) => {
              const profit = r.shineCubSell - r.coupon;
              return (
                <div key={r.animalId} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2" style={{ background: 'var(--surface-soft)' }}>
                  <RemoteImage urls={[publicUrl(`ranch_images/${r.assetBase}_4.png`)]} name={r.name} size={36} rounded />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-xs text-[var(--ink)]">{r.name}</span>
                      <span className="chip chip-sky" style={{ fontSize: '0.6rem', padding: '0.05rem 0.4rem' }}>家园 Lv{r.homeLevel}</span>
                      <span className="chip chip-sun" style={{ fontSize: '0.6rem', padding: '0.05rem 0.4rem' }}>稀有系数 {r.rareFactor.exp / 100}%</span>
                    </div>
                    <div className="text-[11px] text-[var(--ink-soft)] mt-0.5 leading-snug">
                      {fmt(r.pine)} 松果 + {fmt(r.coupon)} 金券 → {r.shineCubName}（售价 {fmt(r.shineCubSell)} 金券 ·{' '}
                      <b style={{ color: profit >= 0 ? 'var(--leaf-deep)' : 'var(--berry-deep)' }}>
                        卖幼崽净赚 {profit >= 0 ? '+' : ''}{fmt(profit)}
                      </b>）
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-[var(--ink-mute)] leading-relaxed">
            松果与点券是牧场 / 商城独立货币，不计入金券账；「卖幼崽净赚」= 幼崽售价 − 金券消耗（直接出售、不养成）。
            稀有系数 180% / 360% / 540% / 600% 作用于闪耀动物的经验、金券、松果产出（客户端未给结算公式，未纳入排行榜）。
            免费次数优先给<b>火鸡</b>（系数最高 600%），金券紧张选<b>鸭</b>（1,080 金券最便宜）。
          </p>
        </div>
      </motion.section>

      {/* 满栏总账 */}
      <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.1 }}
        className="sticker-lg p-4 sm:p-5">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Home size={14} strokeWidth={2.5} className="text-[var(--leaf-deep)]" />
            <span className="font-display text-sm font-bold text-[var(--ink)]">我的牧场满栏总账</span>
          </div>
          <SegmentedTabs size="sm"
            items={[{ id: 'money', label: '赚钱配置' }, { id: 'exp', label: '冲级配置' }]}
            value={plan} onChange={id => setPlan(id as 'money' | 'exp')} />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          {plan === 'money' ? (
            <>
              <StatTile label="金券 / 小时" value={`${fmt(moneyCouponPerHour)}`} hint={`${slots} 栏全养最优`} color="sun" />
              <StatTile label="金券 / 天" value={`${fmt(moneyCouponPerHour * 24)}`} hint="满栏 24 小时" color="orange" />
              <StatTile label="升级耗时" value={hoursToNextMoney ? fmtSec(hoursToNextMoney * 3600) : '—'} hint="按赚钱配置跑" color="leaf" muted={!hoursToNextMoney} />
              <StatTile label="建筑回本" value={buildPayback ? `${fmt(buildPayback, 1)} 小时` : '—'} hint={`总投入 ${fmt(buildCost)} 券`} color="ink" muted={!buildPayback} />
            </>
          ) : (
            <>
              <StatTile label="经验 / 小时" value={`${fmt(expPerHourTotal)}`} hint={`${slots} 栏全养最优`} color="leaf" />
              <StatTile label="经验 / 天" value={`${fmt(expPerHourTotal * 24)}`} hint="满栏 24 小时" color="sky" />
              <StatTile label="升下一级" value={needExp !== null ? `${fmt(needExp)}` : '满级'} hint={needExp !== null ? `牧场 Lv${lv} → Lv${lv + 1}` : '已达当前上限'} color="plum" />
              <StatTile label="升级耗时" value={hoursToNext ? fmtSec(hoursToNext * 3600) : '—'} hint="按经验配置满栏跑" color="berry" muted={!hoursToNext} />
            </>
          )}
        </div>
      </motion.section>

      {/* 当前口径之王（赚钱→金券王 / 冲级→经验王） */}
      <div className="grid grid-cols-1 -mt-3">
        {[plan === 'money'
          ? { m: winnerCoupon, kind: 'coupon' as const }
          : { m: winnerExp, kind: 'exp' as const }].map(({ m, kind }) => {
          if (!m) return null;
          const active = (plan === 'money' ? 'coupon' : 'exp') === kind;
          const otherBest = kind === 'exp'
            ? (m.a.type === '窝' ? bestExpShed : bestExpCoop)
            : (m.a.type === '窝' ? bestCouponShed : bestCouponCoop);
          const otherSlots = otherBest ? (otherBest.a.type === '窝' ? coopSlots : shedSlots) : 0;
          return (
            <motion.section key={kind} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, delay: 0.15 }}
              className="sticker-lg p-4 sm:p-5">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-6 h-6 rounded-[6px] grid place-items-center bg-[var(--data-gold-bg)] text-[var(--data-gold)] shrink-0">
                    <Trophy size={13} strokeWidth={1.5} />
                  </span>
                  <span className="text-[12px] font-semibold text-[var(--text-tertiary)] truncate">
                    {kind === 'exp' ? '经验王' : '金券王'} · {m.a.type} · 牧场 Lv{m.a.unlockLevel}
                  </span>
                  {active && (
                    <span className="ml-auto shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none bg-[var(--primary-subtle)] text-[var(--primary)]">
                      {m.a.type}内最优
                    </span>
                  )}
                </div>
                <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="rounded-[10px] bg-[var(--bg-subtle)] grid place-items-center shrink-0"
                      style={{ width: 72, height: 72 }}>
                      {m.a.image
                        ? <RemoteImage urls={[publicUrl(m.a.image)]} name={m.a.name} size={60} eager />
                        : <PawPrint size={28} strokeWidth={1.5} className="text-[var(--text-tertiary)]" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h2 className="text-[17px] sm:text-[20px] font-bold text-[var(--text)] truncate leading-tight">{m.a.name}</h2>
                      <div className="font-mono tnum text-[22px] sm:text-[26px] font-bold text-[var(--primary)] mt-0.5">
                        {kind === 'exp' ? fmt(m.expPerHour, 1) : fmt(m.netPerHour)}
                        <span className="text-[12px] font-medium text-[var(--text-tertiary)] ml-1">{kind === 'exp' ? '经验/小时' : '净金券/小时'}</span>
                      </div>
                      <div className="text-[11px] font-mono text-[var(--text-tertiary)] mt-0.5 truncate">
                        另 {kind === 'exp' ? `${fmt(m.netPerHour)} 券/时` : `${fmt(m.expPerHour, 1)} 经验/时`}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 lg:gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[var(--border)] lg:pl-6 lg:min-w-[380px] lg:flex-shrink-0">
                    <div>
                      <div className="text-[11px] text-[var(--text-tertiary)] mb-0.5">周期</div>
                      <div className="font-mono text-[12px] sm:text-[13px] font-semibold text-[var(--text)] flex items-center gap-1">
                        <Clock size={10} strokeWidth={1.5} className="text-[var(--text-tertiary)]" />{fmtSec(m.cycleSec)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--text-tertiary)] mb-0.5">每轮产出</div>
                      <div className="font-mono tnum text-[12px] sm:text-[13px] font-semibold text-[var(--text)]">{fmt(m.revenue)} 券</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--text-tertiary)] mb-0.5">牧草</div>
                      <div className="font-mono tnum text-[12px] sm:text-[13px] font-semibold text-[var(--text)]">{fmt(m.grassPerCycle)} 份/轮</div>
                    </div>
                  </div>
                </div>
                {otherBest && otherSlots > 0 && (
                  <div className="mt-2 text-[11px] font-mono text-[var(--text-tertiary)] truncate">
                    搭配 {otherBest.a.type}内最优 · {otherBest.a.name} · {fmt(kind === 'exp' ? otherBest.expPerHour : otherBest.netPerHour, kind === 'exp' ? 1 : 0)} {kind === 'exp' ? '经验' : '券'}/时
                  </div>
                )}
              </div>
            </motion.section>
          );
        })}
      </div>

      {/* 排行榜 */}
      {ranked.length > 0 ? (
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.2 }}
          className="sticker-lg overflow-hidden">
          <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 flex-wrap gap-2"
            style={{ background: 'var(--bg-2)', borderBottom: '1.5px solid var(--line)' }}>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-base">🏆</span>
              <span className="font-display text-base font-bold text-[var(--ink)]">排行榜</span>
              <SegmentedTabs size="sm"
                items={[{ id: 'coupon', label: '金券榜' }, { id: 'exp', label: '经验榜' }]}
                value={target} onChange={id => setTarget(id as 'coupon' | 'exp')} />
              <span className="chip chip-ink">Lv{lv} 可养 {ranked.length} 种</span>
              <span className="chip" style={{ background: 'var(--bg-2)', color: 'var(--ink-soft)' }}>只显示前 10</span>
              {canParts.length > 0 && <span className="chip" style={{ background: 'var(--berry-bg)', color: 'var(--berry-deep)' }}>{canLabel}</span>}
            </div>
            <span className="text-[11px] font-mono text-[var(--ink-mute)]">
              按{target === 'exp' ? '经验/时' : '净金券/时'}降序 · 净收益 = 产物 − 幼崽 − 罐头（牧草不计成本）
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="table-clean">
              <thead>
                <tr>
                  <th className="text-center w-12">#</th>
                  <th>动物</th>
                  <th className="text-center whitespace-nowrap hidden sm:table-cell">门槛</th>
                  <th className="text-center">周期</th>
                  <th className="text-right whitespace-nowrap" style={target === 'exp' ? { color: 'var(--leaf-deep)' } : undefined}>
                    经验/时{target === 'exp' ? ' ▲' : ''}
                  </th>
                  <th className="text-right whitespace-nowrap" style={target === 'coupon' ? { color: 'var(--sun-deep)' } : undefined}>
                    净金券/时{target === 'coupon' ? ' ▲' : ''}
                  </th>
                  <th className="text-right hidden sm:table-cell">牧草/时</th>
                  <th className="text-right hidden md:table-cell">幼崽回本</th>
                </tr>
              </thead>
              <tbody className="stagger-fade">
                {ranked.slice(0, 10).map((row, i) => {
                  const rank = RANKS[i];
                  return (
                    <tr key={row.a.id} className="group">
                      <td className="text-center">
                        {rank ? (
                          <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs mx-auto" style={{ background: rank.bg }}>
                            <span>{rank.medal}</span>
                          </div>
                        ) : (
                          <div className="w-7 h-7 rounded-full flex items-center justify-center font-mono font-bold text-xs text-[var(--ink-mute)] mx-auto"
                            style={{ background: 'var(--bg-2)' }}>{i + 1}</div>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center gap-2.5 min-w-0">
                          {row.a.image
                            ? <RemoteImage urls={[publicUrl(row.a.image)]} name={row.a.name} size={42} rounded />
                            : <div className="w-10 h-10 rounded bg-[var(--bg-2)] flex items-center justify-center">🐾</div>}
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-[var(--ink)] leading-tight truncate">
                              {row.a.name}
                              {row.a.type === '棚' && row.expBp > 0 && (
                                <span className="ml-1.5 text-[11px] font-bold px-1.5 py-px rounded-full" style={{ background: 'var(--orange-bg)', color: 'var(--orange-deep)' }}>棚经验+{row.expBp / 100}%</span>
                              )}
                              {row.a.type === '窝' && row.priceBp > 0 && (
                                <span className="ml-1.5 text-[11px] font-bold px-1.5 py-px rounded-full" style={{ background: 'var(--leaf-bg)', color: 'var(--leaf-deep)' }}>窝售价+{row.priceBp / 100}%</span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--ink-mute)] leading-tight hidden sm:block">
                              {row.a.type} · {row.a.maxCount} 轮 · {row.a.main.name} {fmt(row.a.main.price)} + {row.a.by.name} {fmt(row.a.by.price)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="text-center hidden sm:table-cell">
                        <span className="font-mono tnum text-xs font-bold text-[var(--ink-soft)]">Lv{row.a.unlockLevel}</span>
                      </td>
                      <td className="text-center text-[11px] font-mono text-[var(--ink-mute)] whitespace-nowrap">{fmtSec(row.cycleSec)}</td>
                      <td className="text-right">
                        <span className="font-mono tnum text-sm font-bold" style={{ color: 'var(--leaf-deep)' }}>{fmt(row.expPerHour, 1)}</span>
                      </td>
                      <td className="text-right">
                        <span className="font-mono tnum text-sm font-bold" style={{ color: row.netPerHour >= 0 ? 'var(--orange-deep)' : 'var(--berry-deep)' }}>
                          {fmt(row.netPerHour)}
                        </span>
                      </td>
                      <td className="text-right hidden sm:table-cell">
                        <span className="font-mono tnum text-xs text-[var(--ink-soft)]">{fmt(row.grassPerHour, 2)}/时</span>
                      </td>
                      <td className="text-right hidden md:table-cell">
                        <span className="font-mono tnum text-xs text-[var(--ink-soft)]">{row.paybackH ? `${fmt(row.paybackH, 1)}h` : '—'}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </motion.section>
      ) : (
        <EmptyState emoji="🐄" title="当前等级还没有可养动物" hint="调高牧场等级，或在图鉴里确认动物解锁条件" />
      )}

      {/* 口径与假设：长文本，默认折叠 */}
      <Collapsible title="口径与假设" icon={Zap} summary="公式 · 成本 · 未纳入项" defaultOpen={false}>
        <div className="text-[12px] text-[var(--text-secondary)] leading-relaxed space-y-2">
            <p><b>周期</b> = 幼崽期 + 成长期 + 产出轮数 × 每轮时长；牧草按「一份草喂 X 秒」连续扣，周期内的份数是小数（可跨轮结转），所以短周期动物不会被整份草吃掉收益。</p>
            <p><b>收益</b> = 轮数 ×（主产物价 × 个数 + 副产物价 × 个数）×（1 + 建筑售价加成）；窝 Lv5~10 售价 +10/20/30/40/40/40%，棚 Lv5~10 经验 +10/20/30/40/40/40%（Lv9/10 只加容量 7/8 栏，加成不再提高）。</p>
            <p><b>经验</b> = 轮数 × 产出经验 + 收获经验（同一个建筑加成），所以「经验王」多半出在棚。</p>
            <p><b>牧草</b>：只有一种口径 —— <b>农场种草</b>，成本按 <b>0</b> 计（牧草只花金币、不花金券，量级可忽略，不影响任何排名）。每只动物每小时吃 3600 ÷（每份可喂秒数）份草。</p>
            <p><b>罐头</b>：普通罐头每只每轮 1 个，直接削掉最长阶段对应小时数；有机罐头按「每轮用量」逐个削最长阶段（单阶段保底 30 秒操作时间，整轮周期最多压到原始的一半，避免出现「罐头无限刷」的失真值）。两者都会缩短周期、减少牧草消耗，从而抬高每小时收益；单价填 0 表示按免费/库存充足算，显示的是理论上限。</p>
            <p><b>建筑</b>：牧场地图上只有窝 / 棚 / 牧草机三种建筑，窝、棚<b>各 1 座</b>，栏位 = 单座容量。建筑等级默认<b>按牧场等级自动匹配到该级可升的最高级</b>（栏数随之跳变，默认 Lv{DEFAULT_RANCH_LEVEL} = 窝 Lv7 / 6 栏、棚 Lv7 / 6 栏、牧草机 Lv7 / 5,200 份），仍可手动降 / 升，改牧场等级后会重新对齐（也可点「恢复自动」）。<b>棚需牧场 Lv21（首个棚动物「羊」）才解锁</b>，未达标时整卡置灰且不计栏位；升级门槛只看牧场等级（RANCH_LEVEL），与主城等级无关。</p>
            <p><b>闪耀光环</b>：摆放中的闪耀动物按同色系在场只数（1 / 2 / 3 档，合计最多 3 只）给全牧场加成 —— 黄金 金券收益 +1/2/3%、紫晶 经验收益 +1/2/3%、蓝晶 全阶段时间 -0.8/-1.6/-2.4%、白晶 副产品数量 +1.8/3.6/5.4%、黑晶 变异触发概率 +2/4/6%（变异概率不影响收益，仅展示）。光环与建筑加成为加算；蓝晶时间缩短作用于幼崽/成长/每轮产出全部阶段，再叠罐头削减。</p>
            <p><b>动物研究所（培育所）</b>：牧场 Lv26 解锁，培育 4 种闪耀幼崽（鸭/鹅/兔/火鸡），消耗 1,000 松果 + 金券（1,080 / 2,712 / 4,068 / 5,640），每周一 / 周五刷新 3 次免费 + 3 次 × 30 点券；Lv1/2/3 研究位 1/1/2、研究减免 0/10/20%。松果与点券为独立货币，不进金券账。</p>
            <p><b>未纳入</b>：巨大化动物（产物结算为松果，不是金券）、闪耀动物本体产出（稀有系数 × 动态效率表，客户端未给结算公式）与闪耀礼包掉落（每 4 小时 1 份、最多 2 份，开出内容未知）、偷菜/放蚊子/帮忙清理的社交收益、牧场订单与图鉴收集奖励。</p>
            <p className="text-[11px] text-[var(--text-tertiary)]">
              数据快照：{new Date((rawCalc as any).generatedAt).toLocaleString('zh-CN')} · 动物 {DATA.animals.length} 种 · 牧场等级曲线 1–{MAX_RANCH_LEVEL}
            </p>
          </div>
      </Collapsible>
    </div>
  );
}
