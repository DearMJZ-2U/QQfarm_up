import React from 'react';
import { ZoomIn } from 'lucide-react';
import collectionData from '../data/collection_atlas.json';
import { RemoteImage, EmptyState, StatTile, publicUrl } from './shared';
import { DetailSheet } from './ui';

// 藏品展台 —— CollectionPedestal 现役 4 个（v98 雪乡围炉新增 610314 雪落琉璃）：
//   默认 610100 / 甜心彩碟 610211 / 熊有成竹 610312 / 雪落琉璃 610314
// + 7 个 v90 被配置表移除、但已获得的玩家仍可用的「已下架」展台
// （v98 配置同时清掉了旧展台道具 610201~610206 / 610301~610303 与展台惊喜礼包 101614，
//   「有道具无配置」孤儿区已清零，保留渲染分支兼容旧数据）
// 展台通过祈愿/活动获取（610314 为「雪乡围炉」祈愿奖品，需 30 级解锁珍藏室后使用）

interface Pedestal {
  pedestalId: number;
  name: string;
  desc: string;
  rarity: number;
  rarityName: string;
  isDefault: boolean;
  iconFile: string;
  localFile: string;
  spineRes: string;
  score: number;
  note?: string;
  /** 配置表已移除，但玩家已获得的仍可显示 */
  retired?: boolean;
  retiredNote?: string;
}

const PEDESTALS = (collectionData as any).pedestals as Pedestal[];
const RETIRED = ((collectionData as any).retiredPedestals || []) as Pedestal[];
const ORPHANS = (collectionData as any).orphanPedestals as Pedestal[];
const PEDESTAL_SCORE = (collectionData as any).score?.pedestalScore as number[];

const RARITY_ACCENT: Record<number, { bg: string; deep: string }> = {
  1: { bg: 'var(--leaf-bg)', deep: 'var(--leaf-deep)' },
  2: { bg: 'var(--sky-bg)', deep: 'var(--sky-deep)' },
  3: { bg: 'var(--plum-bg)', deep: 'var(--plum-deep)' },
  4: { bg: 'var(--sun-bg)', deep: 'var(--sun-deep)' },
};

function Card({ p, onOpen }: { p: Pedestal; onOpen: (p: Pedestal) => void; key?: React.Key }) {
  const accent = RARITY_ACCENT[p.rarity] || RARITY_ACCENT[1];
  return (
    <button type="button" onClick={() => onOpen(p)}
      className="sticker sticker-press p-2.5 flex flex-col gap-1.5 text-left group cursor-zoom-in">
      <div className="w-full aspect-square rounded-2xl flex items-center justify-center relative overflow-hidden"
        style={{ background: accent.bg }}>
        <RemoteImage urls={[publicUrl(`item_images/${p.localFile}`)]} name={p.name}
          className={`w-[82%] h-[82%] ${p.retired ? 'opacity-55 saturate-50' : ''}`} rounded />
        {p.isDefault && (
          <span className="chip absolute top-1.5 left-1.5"
            style={{ fontSize: '0.55rem', padding: '0.05rem 0.4rem', background: 'rgba(255,255,255,.9)', color: 'var(--ink-soft)' }}>
            默认
          </span>
        )}
        {p.retired && (
          <span className="chip absolute top-1.5 left-1.5"
            style={{ fontSize: '0.55rem', padding: '0.05rem 0.4rem', background: 'rgba(255,255,255,.92)', color: 'var(--ink-mute)' }}>
            已下架
          </span>
        )}
        <span className="absolute bottom-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          style={{ background: 'rgba(255,255,255,0.94)' }}>
          <ZoomIn size={11} className="text-[var(--ink-soft)]" />
        </span>
      </div>
      <div className="px-0.5">
        <div className={`font-bold text-[11px] sm:text-xs leading-snug line-clamp-1 ${p.retired ? 'text-[var(--ink-mute)]' : 'text-[var(--ink)]'}`}>{p.name}</div>
        <div className="flex items-center gap-1 mt-0.5">
          <span className="text-[11px]" style={{ color: p.retired ? 'var(--ink-mute)' : accent.deep }}>{p.rarityName}</span>
          {p.score > 0 && <span className="text-[11px] text-[var(--ink-mute)]">· 评分 {p.score}</span>}
        </div>
      </div>
    </button>
  );
}

export default function PedestalAtlasTab() {
  const [detail, setDetail] = React.useState<Pedestal | null>(null);
  const all = [...PEDESTALS, ...ORPHANS];

  return (
    <div className="space-y-5 pt-3">
      <header className="page-header">
        <h2 className="page-header-title">藏品展台 · {all.length + RETIRED.length} 个</h2>
        <p className="page-header-subtitle">
          现役 {PEDESTALS.length} 个
          {RETIRED.length > 0 && ` · 已下架仍可见 ${RETIRED.length} 个`}
          {ORPHANS.length > 0 && ` · 待放出 ${ORPHANS.length} 个`}
        </p>
      </header>

      <div className="grid grid-cols-3 gap-2">
        <StatTile label="现役展台" value={PEDESTALS.length} color="sun" />
        <StatTile label="已下架" value={RETIRED.length} color="plum" />
        <StatTile label="默认" value={PEDESTALS.filter(p => p.isDefault).length} color="leaf" />
      </div>

      <section>
        <div className="section-eyebrow mb-3">现役展台</div>
        <div className="grid grid-cols-3 gap-2">
          {PEDESTALS.map(p => <Card key={p.pedestalId} p={p} onOpen={setDetail} />)}
        </div>
      </section>

      {RETIRED.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-3">
            <span className="section-eyebrow">已下架 · 仍可见</span>
            <span className="chip chip-ink" style={{ fontSize: '0.6rem' }}>{RETIRED.length} 个</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {RETIRED.map(p => <Card key={p.pedestalId} p={p} onOpen={setDetail} />)}
          </div>
          <p className="text-[11px] text-[var(--ink-mute)] mt-2 px-1 leading-relaxed">
            v90（川蜀纪行）起这 {RETIRED.length} 个展台不再新发（v98「雪乡围炉」新上架「雪落琉璃」，现役回到 {PEDESTALS.length} 个）；
            但展台一旦获得即永久可用，<b className="text-[var(--ink-soft)]">仓库里已有的照常显示、评分照常计入</b>。
          </p>
        </section>
      )}

      {ORPHANS.length > 0 && (
        <section>
          <div className="section-eyebrow mb-3">有道具、展台表未配置（待活动）</div>
          <div className="grid grid-cols-3 gap-2">
            {ORPHANS.map(p => <Card key={p.pedestalId} p={p} onOpen={setDetail} />)}
          </div>
          <p className="text-[11px] text-[var(--ink-mute)] mt-2 px-1 leading-relaxed">
            这两件道具已存在，但展台配置里没有对应行 —— 大概率随活动/礼包后续放出。
          </p>
        </section>
      )}

      <section>
        <div className="section-eyebrow mb-3">展台评分</div>
        <div className="sticker-lg p-3">
          <div className="grid grid-cols-4 gap-2">
            {['普通', '稀有', '珍品', '天工'].map((name, i) => (
              <div key={name} className="rounded-xl py-2 text-center" style={{ background: 'var(--bg-2)' }}>
                <div className="text-[11px] font-bold" style={{ color: (RARITY_ACCENT[i + 1] || RARITY_ACCENT[1]).deep }}>{name}</div>
                <div className="font-mono font-bold text-sm text-[var(--ink)] mt-0.5">{PEDESTAL_SCORE?.[i] ?? 0}</div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[var(--ink-mute)] mt-2 leading-relaxed">
            展台评分直接计入藏品总分（`CollectionScore.pedestal_score`），与藏品本体评分一起决定评分等级奖励。
          </p>
        </div>
      </section>

      <DetailSheet
        open={!!detail}
        onClose={() => setDetail(null)}
        size="sm"
        title={detail?.name ?? ''}
        media={detail ? (
          <RemoteImage urls={[publicUrl(`item_images/${detail.localFile}`)]} name={detail.name}
            className="w-12 h-12 sm:w-16 sm:h-16" rounded />
        ) : null}
        mediaBg={detail ? (RARITY_ACCENT[detail.rarity] || RARITY_ACCENT[1]).bg : undefined}
        chips={detail && (
          <>
            <span className="chip" style={{
              fontSize: '0.62rem',
              background: (RARITY_ACCENT[detail.rarity] || RARITY_ACCENT[1]).bg,
              color: (RARITY_ACCENT[detail.rarity] || RARITY_ACCENT[1]).deep,
            }}>{detail.rarityName}</span>
            {detail.score > 0 && <span className="chip chip-sun" style={{ fontSize: '0.62rem' }}>评分 +{detail.score}</span>}
            {detail.isDefault && <span className="chip" style={{ fontSize: '0.62rem' }}>默认展台</span>}
            {detail.note && <span className="chip chip-berry" style={{ fontSize: '0.62rem' }}>{detail.note}</span>}
          </>
        )}
      >
        {detail && (
          <div className="space-y-3">
            <div className="rounded-2xl flex items-center justify-center py-4"
              style={{ background: (RARITY_ACCENT[detail.rarity] || RARITY_ACCENT[1]).bg }}>
              <RemoteImage urls={[publicUrl(`item_images/${detail.localFile}`)]} name={detail.name}
                className="w-32 h-32" rounded />
            </div>
            <p className="text-[12px] text-[var(--ink-soft)] leading-relaxed">{detail.desc || '—'}</p>
            {detail.retired && (
              <p className="text-[11px] leading-relaxed rounded-xl px-2.5 py-2"
                style={{ background: 'var(--plum-bg)', color: 'var(--plum-deep)' }}>
                已下架：v90 起配置表不再列入，新玩家抽不到；已获得的玩家仍可正常使用与计分。
              </p>
            )}
          </div>
        )}
      </DetailSheet>

      {!all.length && <EmptyState emoji="🪴" title="暂无展台数据" hint="该版本还没上藏品展台" />}
    </div>
  );
}
