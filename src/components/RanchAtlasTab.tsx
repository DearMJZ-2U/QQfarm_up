import React from 'react';
import { ZoomIn } from 'lucide-react';
import ranchData from '../data/ranch_atlas.json';
import ranchSheets from '../data/ranch_sheets.json';
import ranchShine from '../data/ranch_shine.json';
import { RemoteImage, EmptyState, StatTile, publicUrl } from './shared';
import { SegmentedTabs, DetailSheet, Collapsible } from './ui';

// 牧场图鉴 —— 72 只牧场动物（ItemInfo type=105，官方 Illustrated「牧场图鉴」排序）
// v96（2026-12-18）：36 只可养动物（窝 60001~60020 / 棚 70001~70016）+ 36 只「巨大化幼崽」（65001-65020 / 75001-75016）
//   数据来自 ranch_atlas.json（随 extract 生成）；详情完整参数来自 ranch_sheets.json（build_ranch_sheets.mjs 从 mcRes 重算）
//   图片来自 public/ranch_images/<动物id>_<1..4>.png（可养动物走 spine 重渲 4 阶段；巨大化只有幼崽/成熟两帧）

interface Animal {
  id: number;
  name: string;
  category: string;      // 窝 / 棚
  rarity: number;
  rarityColor: string;
  unlockLevel: number;
  desc: string;
  product: string;       // 长大后产出什么
  price: number;
  priceUnit: string;
  assetBase: string;
  stages: string[];      // 4 个阶段的图片相对路径
  productId: number;
  productName: string;
  sort: number;
}

const ANIMALS = (ranchData as any).animals as Animal[];

// 详情用的完整参数：来自「牧场全量手册」页的动物明细（产物/单价/时长/收益/牧草/经验/上限/售价/回本时间…），
// 已整理成 src/data/ranch_sheets.json，比 ranch_atlas.json 详尽得多。
interface RanchSheet { kind: 'animal' | 'giant'; name: string; sub: string; stages: string[]; rows: [string, string][] }
const SHEETS = (ranchSheets as any).sheets as Record<string, RanchSheet>;
const sheetOf = (id: number) => SHEETS[String(id)];

// ── 牧场 · 闪耀变异（数据由 scripts/build_ranch_shine_data.mjs 从 mcRes 生成）──
interface ShineSeries { id: number; name: string; colors: string[]; suffix: string }
interface ShineTier { tier: number; name: string; min: number; max: number; factors: Record<string, number> }
interface ShineAura { seriesId: number; name: string; attrId: number; attr: string; kind: string; values: number[]; texts: string[] }
interface ShineBuff { level: number; attr: string; value: number; text: string }
interface ShineCub {
  itemId: number; name: string; desc: string; sell: number; assetBase: string;
  animalId: number; animalName: string; animalType: string; unlockLevel: number | null;
  dropIntervalSec: number; maxUncollected: number;
  rareFactor: { exp: number; coin: number; cone: number };
}
interface ShineResearch {
  animalId: number; name: string; type: string; assetBase: string; conds: string; homeLevel: number | null;
  pine: number; coupon: number; payExtra: number; shineCubItem: number; shineCubName: string; shineCubDesc: string; shineCubSell: number;
  rareFactor: { exp: number; coin: number; cone: number }; templateId: number;
}
interface ShineData {
  meta: {
    proNormal: number; proShinyCub: number; slotCount: number; dropIntervalSec: number; maxUncollected: number;
    cellScore: number; cellsPerAnimal: number; maxAnimalMutantStack: number;
    gift: { id: number; name: string; desc: string; icon: string };
  };
  series: ShineSeries[];
  tiers: ShineTier[];
  auras: ShineAura[];
  buffs: ShineBuff[];
  lab: {
    facilityId: number; name: string; desc: string; unlockLevel: number; unlockDesc: string; size: string;
    levels: Array<{ level: number; slots: number; reduceBp: number }>;
    params: { freeCount: number; buyLimit: number; buyPrice: number; refreshWeekdays: number[]; useDiamond: boolean };
    rule: string;
  };
  research: ShineResearch[];
  cubs: ShineCub[];
  rules: string[];
}
const SHINE = ranchShine as unknown as ShineData;

// 顶部大字展示的三项（有就展示，没有就退回原面板）
const HEADLINE_KEYS = ['每小时收益', '一轮收益', '回本时间'];

// 巨大化幼崽（65001-65016 窝 / 75001-75012 棚）是新增的道具条目：
// 官方 sort 缺省为 0，直接按 JSON 顺序会把 28 只巨大化幼崽顶在首位。
// 展示时把「可养动物」放前面、巨大化幼崽归到最后一组，数据文件本身不改。
const isGiant = (a: Animal) => (a.id >= 65000 && a.id < 66000) || (a.id >= 75000 && a.id < 76000);

// 4 个阶段的名称：官方配置里没有单独命名（ItemInfo 只有「幼崽」的整体描述），
// 这里按「幼崽 → 长大」的语义给出可读标签。
const STAGE_NAMES = ['幼崽', '幼年', '成长', '成熟'];

type CatFilter = 'all' | '窝' | '棚' | 'shine';

function AnimalCard({ animal, onOpen }: { animal: Animal; onOpen: (a: Animal) => void; key?: React.Key }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(animal)}
      className="sticker sticker-press p-2.5 sm:p-3 flex flex-col gap-2 text-left group cursor-zoom-in">
      <div className="w-full aspect-square rounded-2xl flex items-center justify-center relative overflow-hidden"
        style={{ background: 'var(--surface-soft)' }}>
        <RemoteImage urls={[publicUrl(animal.stages[3] || animal.stages[0])]} name={animal.name}
          className="w-[86%] h-[86%]" rounded />
        <span className="chip absolute top-2 left-2"
          style={{ fontSize: '0.6rem', padding: '0.1rem 0.45rem', background: 'rgba(255,255,255,0.86)', color: 'var(--ink-soft)' }}>
          {animal.category}
        </span>
        <span className="absolute bottom-2 right-2 w-6 h-6 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          style={{ background: 'rgba(255,255,255,0.94)', boxShadow: '0 1px 4px rgba(0,0,0,.14)' }}>
          <ZoomIn size={13} className="text-[var(--ink-soft)]" />
        </span>
      </div>
      <div className="px-0.5 pb-0.5 space-y-1">
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-xs sm:text-sm text-[var(--ink)] leading-snug line-clamp-1">{animal.name}</span>
          <span className="chip chip-sky flex-shrink-0" style={{ fontSize: '0.6rem', padding: '0.05rem 0.4rem' }}>
            Lv.{animal.unlockLevel}
          </span>
        </div>
        <div className="text-[11px] text-[var(--ink-mute)] truncate" title={animal.product}>
          产出 {animal.product}
        </div>
      </div>
    </button>
  );
}

function AnimalDetailBody({ animal }: { animal: Animal }) {
  const sheet = sheetOf(animal.id);
  const rows = sheet?.rows || [];
  const headline: [string, string][] = HEADLINE_KEYS
    .map((k) => [k, rows.find((r) => r[0] === k)?.[1] || ''] as [string, string])
    .filter(([, v]) => v);
  const rest = rows.filter((r) => !HEADLINE_KEYS.includes(r[0]));
  const stageNames = sheet && sheet.stages.length === animal.stages.length ? sheet.stages : STAGE_NAMES;

  return (
    <div className="space-y-4">
      {/* 成长阶段 */}
      <div className="sticker p-3 sm:p-4">
        <div className="section-eyebrow mb-2">成长阶段</div>
        <div className="flex items-end justify-between gap-1">
          {animal.stages.map((s, i) => (
            <React.Fragment key={i}>
              <div className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                <RemoteImage urls={[publicUrl(s)]} name={`${animal.name}${i}`}
                  className="w-full aspect-square" rounded />
                <span className="text-[11px] font-bold text-[var(--ink-soft)]">{stageNames[i] || `阶段 ${i + 1}`}</span>
              </div>
              {i < animal.stages.length - 1 && (
                <span className="text-[var(--ink-mute)]/60 text-lg flex-shrink-0 pb-5" aria-hidden>›</span>
              )}
            </React.Fragment>
          ))}
        </div>
        {isGiant(animal) && (
          <p className="text-[11px] text-[var(--ink-mute)] mt-2 leading-relaxed">
            官方包里这只只有「幼崽 / 成熟」两帧美术，中间两个阶段沿用幼崽图，不是漏抓。
          </p>
        )}
      </div>

      {/* 收益 / 回本：手册里的核心三行，做成大字 */}
      {headline.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {headline.map(([k, v], i) => (
            <StatTile key={k} label={k} value={v} color={(['leaf', 'sun', 'sky'] as const)[i % 3]} />
          ))}
        </div>
      )}

      {/* 全部参数（来自牧场全量手册，逐行照抄） */}
      {rest.length > 0 ? (
        <div className="sticker p-3 sm:p-4">
          <div className="section-eyebrow mb-1">全部参数 · {rest.length} 项</div>
          <div>
            {rest.map(([k, v]) => (
              <div key={k} className="flex items-start justify-between gap-4 py-1.5"
                style={{ borderTop: '1px dashed var(--line)' }}>
                <span className="text-[11px] sm:text-xs text-[var(--ink-mute)] flex-shrink-0">{k}</span>
                <span className="text-[11px] sm:text-xs font-bold text-[var(--ink)] text-right">{v}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <StatTile label="长大后产出" value={animal.product || '—'} color="leaf" />
          <StatTile label="解锁等级" value={`Lv.${animal.unlockLevel}`} color="sky" />
          <StatTile label="售价" value={`${animal.price} ${animal.priceUnit}`} color="sun" />
        </div>
      )}

      {animal.desc && (
        <p className="text-[11px] sm:text-xs text-[var(--ink-soft)] leading-relaxed">{animal.desc}</p>
      )}
      {animal.productName && rest.length === 0 && (
        <p className="text-[11px] text-[var(--ink-mute)]">
          成熟后可收获「{animal.productName}」，出售换取{animal.priceUnit}。
        </p>
      )}
    </div>
  );
}


/** 闪耀幼崽详情（底部弹层）：复用原种 4 阶段立绘 */
function ShineCubDetailBody({ cub }: { cub: ShineCub }) {
  const r = SHINE.research.find((x) => x.animalId === cub.animalId);
  const stages = [1, 2, 3, 4].map((i) => `ranch_images/${cub.assetBase}_${i}.png`);
  return (
    <div className="space-y-4">
      <div className="sticker p-3 sm:p-4">
        <div className="section-eyebrow mb-2">成长阶段</div>
        <div className="flex items-end justify-between gap-1">
          {stages.map((s, i) => (
            <React.Fragment key={i}>
              <div className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                <RemoteImage urls={[publicUrl(s)]} name={`${cub.name}${i}`} className="w-full aspect-square" rounded />
                <span className="text-[11px] font-bold text-[var(--ink-soft)]">{STAGE_NAMES[i]}</span>
              </div>
              {i < stages.length - 1 && (
                <span className="text-[var(--ink-mute)]/60 text-lg flex-shrink-0 pb-5" aria-hidden>›</span>
              )}
            </React.Fragment>
          ))}
        </div>
        <p className="text-[11px] text-[var(--ink-mute)] mt-2 leading-relaxed">
          入栏后必定发生闪耀，成熟瞬间揭晓色系与成色；收获后可在仓库「闪耀」页签查看，并摆进牧场开启光环。
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <StatTile label="幼崽售价" value={`${cub.sell.toLocaleString()} 金券`} color="sun" />
        <StatTile label="稀有系数" value={`${cub.rareFactor.exp / 100}%`} color="leaf" />
        <StatTile label="培育自" value={cub.animalName} color="sky" />
      </div>

      {r && (
        <div className="sticker p-3 sm:p-4">
          <div className="section-eyebrow mb-1">培育条件 · {SHINE.lab.name}</div>
          <div>
            {[
              ['培育对象', `${r.name}（${r.type}）`],
              ['解锁条件', r.conds],
              ['消耗', `${r.pine.toLocaleString()} 松果 + ${r.coupon.toLocaleString()} 金券`],
              ['点券补次数', `${r.payExtra} 点券 / 次`],
              ['稀有系数', `经验 ${r.rareFactor.exp / 100}% · 金券 ${r.rareFactor.coin / 100}% · 松果 ${r.rareFactor.cone / 100}%`],
            ].map(([k, v]) => (
              <div key={k} className="flex items-start justify-between gap-4 py-1.5" style={{ borderTop: '1px dashed var(--line)' }}>
                <span className="text-[11px] sm:text-xs text-[var(--ink-mute)] flex-shrink-0">{k}</span>
                <span className="text-[11px] sm:text-xs font-bold text-[var(--ink)] text-right">{v}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {cub.desc && <p className="text-[11px] sm:text-xs text-[var(--ink-soft)] leading-relaxed">{cub.desc}</p>}
    </div>
  );
}

/** 图鉴 · 牧场 → 「闪耀」页：色系 × 成色 × 光环 + 培育所 + 闪耀幼崽 + 变异图鉴属性 */
function ShinePanel({ onOpenCub }: { onOpenCub: (c: ShineCub) => void }) {
  const M = SHINE.meta;
  const hours = M.dropIntervalSec / 3600;
  const [openRule, setOpenRule] = React.useState(false);
  return (
    <div className="space-y-5">
      {/* 概览 */}
      <div className="sticker p-3 sm:p-4" style={{ borderLeft: '4px solid var(--sun)' }}>
        <div className="flex items-center gap-1.5 mb-1.5">
          <span className="text-sm">✨</span>
          <span className="text-[11px] font-bold text-[var(--sun-deep)] tracking-wide">牧场 · 闪耀变异</span>
        </div>
        <p className="text-[11px] sm:text-xs text-[var(--ink-soft)] leading-relaxed">
          牧场动物的第二种变异（与巨大化相互独立、可叠加，最多 {M.maxAnimalMutantStack} 层）：从{SHINE.lab.name}培育出<b>闪耀幼崽</b> →
          入栏饲养（必定闪耀）→ 成熟揭晓「色系 × 成色」→ 摆进牧场开全牧场光环、散步掉{M.gift.name}，并永久收录进闪耀图鉴。
        </p>
        <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <StatTile label="色系 × 成色" value={`${SHINE.series.length} × ${SHINE.tiers.length}`} hint="黄金/紫晶/蓝晶/白晶/黑晶" color="sun" />
          <StatTile label="普通饲养闪耀" value={`${M.proNormal}%`} hint={`闪耀幼崽 ${M.proShinyCub}% 必出`} color="leaf" />
          <StatTile label="同时摆放" value={`${M.slotCount} 只`} hint={`每 ${hours} 小时掉 1 份 · 最多 ${M.maxUncollected} 份`} color="sky" />
          <StatTile label="图鉴满分" value={`${M.cellsPerAnimal * M.cellScore} 分`} hint={`${M.cellsPerAnimal} 格 × ${M.cellScore} 分 / 只`} color="plum" />
        </div>
      </div>

      {/* 色系 */}
      <div>
        <div className="section-eyebrow mb-2">5 种色系 · 光环效果（按在场只数）</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SHINE.series.map((sr) => {
            const aura = SHINE.auras.find((a) => a.seriesId === sr.id);
            return (
              <div key={sr.id} className="sticker p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-[var(--ink)]">{sr.name}</span>
                  {aura && <span className="chip chip-sun" style={{ fontSize: '0.62rem' }}>{aura.attr}</span>}
                </div>
                <div className="flex gap-1">
                  {sr.colors.map((c, i) => (
                    <div key={i} className="flex-1 h-7 rounded-md" style={{ background: c, border: '1px solid rgba(0,0,0,.08)' }}
                      title={`${SHINE.tiers[i]?.name || ''} ${c}`} />
                  ))}
                </div>
                <div className="flex justify-between text-[10px] text-[var(--ink-mute)] px-0.5">
                  {SHINE.tiers.map((t) => <span key={t.tier}>{t.name}</span>)}
                </div>
                {aura && (
                  <div className="text-[11px] text-[var(--ink-soft)]">
                    在场 1 / 2 / 3 只：<b className="text-[var(--ink)]">{aura.texts.join(' / ')}</b>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-[var(--ink-mute)] mt-2 leading-relaxed">
          同色系在场 1 / 2 / 3 只 → 该色光环 1 / 2 / 3 档，不同色系各自独立统计；数值来自配置表万分比（黄金/紫晶 +1%→+3%，蓝晶 -0.8%→-2.4%，白晶 +1.8%→+5.4%，黑晶 +2%→+6%）。
        </p>
      </div>

      {/* 成色 */}
      <div className="sticker overflow-hidden">
        <div className="px-3 sm:px-4 py-2.5 flex items-center gap-2" style={{ background: 'var(--sun-bg)', borderBottom: '1.5px solid var(--sun-soft)' }}>
          <span className="text-sm">🎨</span>
          <span className="font-display font-bold text-sm text-[var(--sun-deep)]">成色 5 档 · 成色分 1–10,000</span>
        </div>
        <div className="overflow-x-auto">
          <table className="table-clean">
            <thead>
              <tr>
                <th>成色</th>
                <th>成色分</th>
                {SHINE.series.map((sr) => <th key={sr.id} className="text-center">{sr.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {SHINE.tiers.map((t) => (
                <tr key={t.tier}>
                  <td><b>{t.name}</b></td>
                  <td className="font-mono tnum text-[11px] whitespace-nowrap">{t.min.toLocaleString()}–{t.max.toLocaleString()}</td>
                  {SHINE.series.map((sr) => (
                    <td key={sr.id} className="text-center font-mono tnum text-xs">{t.factors[String(sr.id)]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-3 sm:px-4 pb-3 pt-2 text-[11px] text-[var(--ink-mute)] leading-relaxed">
          表内为各色系的「光环系数」（黄金/紫晶 50→400、蓝晶 40→320、白晶 90→720、黑晶 100→800），成色越高系数越大；具体换算公式以游戏内为准。
          闪耀图鉴按每个色系达到过的最高成色计分：{SHINE.series.length} 色系 × {SHINE.tiers.length} 成色 = {M.cellsPerAnimal} 格，每格 {M.cellScore} 分。
        </p>
      </div>

      {/* 培育所 */}
      <div className="sticker p-3 sm:p-4 space-y-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-base">🧪</span>
          <span className="font-display font-bold text-sm text-[var(--ink)]">{SHINE.lab.name} · 培育闪耀幼崽</span>
          <span className="chip chip-sky ml-auto" style={{ fontSize: '0.62rem' }}>牧场 Lv{SHINE.lab.unlockLevel} 解锁</span>
        </div>
        <p className="text-[11px] text-[var(--ink-soft)] leading-relaxed">
          {SHINE.lab.unlockDesc}，占地 {SHINE.lab.size}；每周一 / 周五 0 点刷新：<b>{SHINE.lab.params.freeCount} 次免费</b> +
          <b> {SHINE.lab.params.buyLimit} 次 × {SHINE.lab.params.buyPrice} 点券</b>（点券不足可用钻石补）。
        </p>
        <div className="grid grid-cols-3 gap-2">
          {SHINE.lab.levels.map((l) => (
            <div key={l.level} className="rounded-xl px-2.5 py-2" style={{ background: 'var(--surface-soft)' }}>
              <div className="text-[11px] font-bold text-[var(--ink)]">Lv{l.level}</div>
              <div className="text-[11px] text-[var(--ink-soft)]">{l.slots} 个研究位</div>
              <div className="text-[11px] text-[var(--leaf-deep)] font-bold">减免 {l.reduceBp / 100}%</div>
            </div>
          ))}
        </div>
        <div className="space-y-2 pt-1">
          {SHINE.research.map((r) => (
            <div key={r.animalId} className="flex items-center gap-2.5 rounded-xl p-2" style={{ background: 'var(--surface-soft)' }}>
              <RemoteImage urls={[publicUrl(`ranch_images/${r.assetBase}_4.png`)]} name={r.name} className="w-11 h-11 flex-shrink-0" rounded />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold text-xs text-[var(--ink)]">{r.name}</span>
                  <span className="chip chip-sky" style={{ fontSize: '0.6rem', padding: '0.05rem 0.4rem' }}>家园 Lv{r.homeLevel}</span>
                  <span className="chip chip-sun" style={{ fontSize: '0.6rem', padding: '0.05rem 0.4rem' }}>稀有系数 {r.rareFactor.exp / 100}%</span>
                </div>
                <div className="text-[11px] text-[var(--ink-soft)] mt-0.5 leading-snug">
                  {r.pine.toLocaleString()} 松果 + {r.coupon.toLocaleString()} 金券 → {r.shineCubName}（售价 {r.shineCubSell.toLocaleString()} 金券）
                </div>
              </div>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-[var(--ink-mute)] leading-relaxed">
          稀有系数（配置原值 18000 / 36000 / 54000 / 60000，按万分比 = 180% / 360% / 540% / 600%）作用于闪耀动物的经验、金券、松果产出。
        </p>
      </div>

      {/* 闪耀幼崽 */}
      <div>
        <div className="section-eyebrow mb-2">闪耀幼崽 · {SHINE.cubs.length} 种（入栏必定闪耀）</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {SHINE.cubs.map((c) => (
            <button key={c.itemId} type="button" onClick={() => onOpenCub(c)}
              className="sticker sticker-press p-2.5 flex flex-col gap-2 text-left group cursor-zoom-in">
              <div className="w-full aspect-square rounded-2xl flex items-center justify-center relative overflow-hidden"
                style={{ background: 'var(--surface-soft)' }}>
                <RemoteImage urls={[publicUrl(`ranch_images/${c.assetBase}_4.png`)]} name={c.name}
                  className="w-[86%] h-[86%]" rounded />
                <span className="chip absolute top-2 left-2" style={{ fontSize: '0.6rem', padding: '0.1rem 0.45rem', background: 'rgba(255,255,255,0.86)', color: 'var(--ink-soft)' }}>
                  {c.animalType}
                </span>
                <span className="absolute bottom-2 right-2 w-6 h-6 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ background: 'rgba(255,255,255,0.94)', boxShadow: '0 1px 4px rgba(0,0,0,.14)' }}>
                  <ZoomIn size={13} className="text-[var(--ink-soft)]" />
                </span>
              </div>
              <div className="px-0.5 pb-0.5 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-xs sm:text-sm text-[var(--ink)] leading-snug line-clamp-1">{c.name}</span>
                </div>
                <div className="text-[11px] text-[var(--ink-mute)] truncate">售价 {c.sell.toLocaleString()} 金券</div>
                <div className="text-[11px] text-[var(--sun-deep)] font-bold truncate">稀有系数 {c.rareFactor.exp / 100}%</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* 掉落与规则 */}
      <div className="sticker p-3 sm:p-4 space-y-2">
        <div className="section-eyebrow">摆放 · 掉落 · 图鉴</div>
        <ul className="text-[11px] sm:text-xs text-[var(--ink-soft)] leading-relaxed space-y-1 list-disc pl-4">
          <li>摆进牧场场景的闪耀动物最多同时 <b>{M.slotCount} 只</b>，会散步并每隔 <b>{hours} 小时</b> 在身旁掉落 1 份<b>{M.gift.name}</b>（最多囤 {M.maxUncollected} 份）。</li>
          <li>收获进仓库后可在牧场底部「装扮」面板摆放 / 收回，也可直接出售；色系与成色会被闪耀图鉴永久记录。</li>
          <li>闪耀图鉴按每个色系达到过的最高成色计分，与巨大图鉴共用同一份变异总评分与奖励。</li>
        </ul>
        {SHINE.rules.length > 0 && (
          <div className="pt-1">
            <button type="button" onClick={() => setOpenRule((v) => !v)}
              className="text-[11px] font-bold text-[var(--sun-deep)] underline underline-offset-2">
              {openRule ? '收起官方规则原文' : `展开官方规则原文（${SHINE.rules.length} 条）`}
            </button>
            {openRule && (
              <div className="mt-2 space-y-1.5 text-[11px] text-[var(--ink-mute)] leading-relaxed">
                {SHINE.rules.map((t, i) => <p key={i}>{i + 1}. {t}</p>)}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 变异图鉴属性加成（30 级） */}
      <Collapsible title="变异图鉴属性加成" summary={`1–${SHINE.buffs.length} 级 · 与巨大图鉴共用`} defaultOpen={false}>
        <div className="px-4 pb-4">
          {SHINE.buffs.map((b, i) => (
            <div key={b.level} className="flex items-center justify-between gap-3 py-1.5 text-[12px]"
              style={{ borderTop: i === 0 ? 'none' : '1px dashed var(--line)' }}>
              <span className="font-mono tnum font-bold text-[var(--ink)] w-12 flex-shrink-0">Lv.{b.level}</span>
              <span className="flex-1 text-[var(--ink-soft)] text-right">{b.text}</span>
            </div>
          ))}
        </div>
      </Collapsible>
    </div>
  );
}

export default function RanchAtlasTab() {
  const [filter, setFilter] = React.useState<CatFilter>('all');
  const [detail, setDetail] = React.useState<Animal | null>(null);
  const [shineDetail, setShineDetail] = React.useState<ShineCub | null>(null);

  const list = React.useMemo(() => {
    const base = filter === 'all' ? ANIMALS : ANIMALS.filter((a) => a.category === filter);
    const normal = base.filter((a) => !isGiant(a));
    const giants = base.filter((a) => isGiant(a));
    return [...normal, ...giants];
  }, [filter]);
  const countOf = (c: CatFilter) => (c === 'all' ? ANIMALS.length : c === 'shine' ? 0 : ANIMALS.filter((a) => a.category === c).length);
  const giantCount = ANIMALS.filter(isGiant).length;
  const keepCount = ANIMALS.length - giantCount;
  const sheet = detail ? sheetOf(detail.id) : undefined;

  return (
    <div className="space-y-5">
      <header className="page-header">
        <h2 className="page-header-title">养大它们，收获产物</h2>
        <p className="page-header-subtitle">
          图鉴 {ANIMALS.length} 条 · 可养 {keepCount} 种（窝 {ANIMALS.filter((a) => a.category === '窝' && !isGiant(a)).length} / 棚 {ANIMALS.filter((a) => a.category === '棚' && !isGiant(a)).length}）· 巨大化幼崽 {giantCount} 只 · 闪耀 {SHINE.series.length} 色系 × {SHINE.tiers.length} 成色
        </p>
      </header>

      <SegmentedTabs
        items={[
          { id: 'all', label: '全部', count: countOf('all') },
          { id: '窝', label: '窝', count: countOf('窝') },
          { id: '棚', label: '棚', count: countOf('棚') },
          { id: 'shine', label: '✨ 闪耀' },
        ]}
        value={filter}
        onChange={(id) => setFilter(id as CatFilter)}
      />

      {filter === 'shine' ? (
        <ShinePanel onOpenCub={setShineDetail} />
      ) : list.length === 0 ? (
        <EmptyState emoji="🐾" title="该分类暂无动物" />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 stagger">
          {(() => {
            const nodes: React.ReactNode[] = [];
            let giantHeaderDone = false;
            for (const a of list) {
              if (isGiant(a) && !giantHeaderDone) {
                giantHeaderDone = true;
                nodes.push(
                  <div key="giant-header" className="col-span-full flex items-center gap-2 pt-1">
                    <span className="section-eyebrow">巨大化幼崽 · {list.filter(isGiant).length} 只</span>
                    <span className="flex-1 h-px" style={{ background: 'var(--line)' }} />
                    <span className="text-[11px] text-[var(--ink-mute)]">入栏后必定长成对应的巨大化动物</span>
                  </div>,
                );
              }
              nodes.push(<AnimalCard key={a.id} animal={a} onOpen={setDetail} />);
            }
            return nodes;
          })()}
        </div>
      )}

      <DetailSheet
        open={!!detail}
        onClose={() => setDetail(null)}
        size="md"
        title={detail?.name ?? ''}
        media={detail ? <RemoteImage urls={[publicUrl(detail.stages[3])]} name={detail.name} className="w-12 h-12 sm:w-16 sm:h-16" rounded /> : null}
        mediaBg="var(--leaf-bg)"
        chips={detail && (sheet ? (
          <span className="chip chip-ink" style={{ fontSize: '0.62rem' }}>{sheet.sub}</span>
        ) : (
          <>
            <span className="chip chip-ink" style={{ fontSize: '0.62rem' }}>{detail.category}</span>
            <span className="chip chip-sky" style={{ fontSize: '0.62rem' }}>Lv.{detail.unlockLevel} 解锁</span>
          </>
        ))}
      >
        {detail && <AnimalDetailBody animal={detail} />}
      </DetailSheet>

      <DetailSheet
        open={!!shineDetail}
        onClose={() => setShineDetail(null)}
        size="md"
        title={shineDetail?.name ?? ''}
        media={shineDetail ? <RemoteImage urls={[publicUrl(`ranch_images/${shineDetail.assetBase}_4.png`)]} name={shineDetail.name} className="w-12 h-12 sm:w-16 sm:h-16" rounded /> : null}
        mediaBg="var(--sun-bg)"
        chips={shineDetail && (
          <>
            <span className="chip chip-ink" style={{ fontSize: '0.62rem' }}>{shineDetail.animalType} · 闪耀幼崽</span>
            <span className="chip chip-sun" style={{ fontSize: '0.62rem' }}>入栏必定闪耀</span>
          </>
        )}
      >
        {shineDetail && <ShineCubDetailBody cub={shineDetail} />}
      </DetailSheet>
    </div>
  );
}
