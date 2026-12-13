import React from 'react';
import { motion } from 'motion/react';
import { Search, X, BarChart3, Locate } from 'lucide-react';
import levelExpData from '../data/level_exp.json';
import { EmptyState, StatTile } from './shared';

export default function LevelSearchTab() {
  // 等级上限从数据动态取（2026-10-31 起 200 → 240，2026-11-16 起 240 → 280），避免每次抬上限都改死代码
  const maxLevel = levelExpData.length;
  const [search, setSearch] = React.useState('');
  const [rangeStart, setRangeStart] = React.useState<number>(1);
  const [rangeEnd, setRangeEnd] = React.useState<number>(maxLevel);

  // 搜索：要求 2 位以上才匹配具体等级号，避免单字符误触滚动
  const filtered = levelExpData.filter(l => {
    if (!search) return true;
    if (search.length >= 2 && l.level === Number(search)) return true;
    return String(l.cumulativeExp).includes(search) || String(l.levelUpExp).includes(search);
  });

  const maxCumulative = levelExpData[levelExpData.length - 1]?.cumulativeExp || 0;
  const avgExp = Math.round(maxCumulative / maxLevel);

  const sectionLevels = [
    { label: '新手村',   range: [1, 20]   as [number, number] },
    { label: '初级农场', range: [21, 60]  as [number, number] },
    { label: '中高级',   range: [61, 100] as [number, number] },
    { label: '精英',     range: [101, 160] as [number, number] },
    { label: '大师级',   range: [161, 200] as [number, number] },
    // 2026-10-31：蓝晶土地开放（Lv125 起可升）；2026-11-16 起 201-280 是蓝晶段（原 201-240）
    { label: '蓝晶级',   range: [201, maxLevel] as [number, number] },
  ];

  const rangeInvalid = rangeStart > rangeEnd;

  React.useEffect(() => {
    if (search.length >= 2 && filtered.length === 1) {
      const el = document.getElementById(`lv-${filtered[0].level}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [search, filtered]);

  const visibleRows = filtered.filter(l => l.level >= rangeStart && l.level <= rangeEnd);

  return (
    <div className="space-y-5">
      {/* Hero */}
      <header className="page-header">
        <h2 className="page-header-title">Lv 1 → Lv {maxLevel}</h2>
        <p className="page-header-subtitle">完整 {maxLevel} 级经验表 · 表中数值全部是经验值（EXP），不是金币/金豆</p>
      </header>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <StatTile label="总等级数" value={maxLevel} color="leaf" />
        <StatTile label="满级累计经验" value={`${(maxCumulative / 1_000_000).toFixed(1)}m`} color="sun" />
        <StatTile label="平均每级经验" value={`${(avgExp / 1_000_000).toFixed(2)}m`} color="sky" />
      </div>

      {/* Search + Range */}
      <div className="sticker-pop p-3 space-y-3">
        <div className="flex items-center gap-2 px-1">
          <Search size={16} strokeWidth={2.5} className="text-[var(--ink-mute)] flex-shrink-0" />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="输入等级号或经验值…"
            className="input-line text-sm py-1" />
          {search && (
            <button onClick={() => setSearch('')}
              className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[var(--bg-2)]"
              aria-label="清空搜索">
              <X size={12} className="text-[var(--ink-mute)]" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs">
          <input type="number" value={rangeStart}
            onChange={e => setRangeStart(Number(e.target.value) || 1)}
            className="w-20 input-pop text-center" style={{ padding: '0.4rem 0.5rem', fontSize: '0.85rem', borderColor: rangeInvalid ? 'var(--berry)' : undefined }}
            min={1} max={maxLevel} />
          <span className="text-[var(--ink-mute)] font-bold">→</span>
          <input type="number" value={rangeEnd}
            onChange={e => setRangeEnd(Number(e.target.value) || maxLevel)}
            className="w-20 input-pop text-center" style={{ padding: '0.4rem 0.5rem', fontSize: '0.85rem', borderColor: rangeInvalid ? 'var(--berry)' : undefined }}
            min={1} max={maxLevel} />
          <button
            onClick={() => { setSearch(''); const el = document.getElementById(`lv-${rangeStart}`); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}
            disabled={rangeInvalid}
            className="btn btn-primary btn-sm ml-auto">
            <Locate size={12} strokeWidth={2.5} /> 定位
          </button>
        </div>
        {rangeInvalid && (
          <div className="text-[11px] text-[var(--berry-deep)] font-bold px-1">起止等级顺序应为「小 → 大」</div>
        )}
      </div>

      {/* Section Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
        {sectionLevels.map((s, i) => (
          <motion.button key={s.label}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, delay: i * 0.04 }}
            onClick={() => { setRangeStart(s.range[0]); setRangeEnd(s.range[1]); setSearch(''); setTimeout(() => document.getElementById(`lv-${s.range[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); }}
            className="flex-shrink-0 flex items-center gap-1.5 h-9 px-3 rounded-full font-semibold text-[12px] whitespace-nowrap border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]">
            <span>{s.label}</span>
            <span className="font-mono text-[11px] text-[var(--text-tertiary)]">Lv{s.range[0]}–{s.range[1]}</span>
          </motion.button>
        ))}
      </div>

      {/* Table */}
      <div className="sticker-lg overflow-hidden">
        <div className="grid grid-cols-3 px-4 py-2.5 text-[12px] font-medium text-[var(--text-tertiary)]"
          style={{ background: 'var(--bg-2)', borderBottom: '1.5px solid var(--line)' }}>
          <span>等级</span>
          <span className="text-right">累计经验</span>
          <span className="text-right">升级所需经验</span>
        </div>
        <div className="max-h-[60vh] overflow-y-auto stagger-fade">
          {visibleRows.map(l => {
            const isMatch = search.length >= 2 && l.level === Number(search);
            return (
              <div key={l.level} id={`lv-${l.level}`}
                className="grid grid-cols-3 px-4 py-2.5 text-xs transition-colors"
                style={{
                  background: isMatch ? 'var(--leaf-bg)' : 'transparent',
                  borderBottom: '1px solid var(--line)',
                  borderLeft: isMatch ? '3px solid var(--leaf)' : '3px solid transparent',
                }}>
                <span className="font-mono font-semibold text-[var(--text-secondary)] tnum">Lv{l.level}</span>
                <span className="font-mono text-right text-[var(--ink-soft)] tnum">{l.cumulativeExp.toLocaleString()}</span>
                <span className="font-mono text-right font-semibold text-[var(--text)] tnum">
                  {l.levelUpExp.toLocaleString()}
                </span>
              </div>
            );
          })}
          {visibleRows.length === 0 && (
            <EmptyState emoji="🔍" title="未找到匹配的等级" hint={rangeInvalid ? '检查起止等级顺序' : '尝试调整搜索关键词或范围'} />
          )}
        </div>
      </div>
    </div>
  );
}
