import { useEffect, useState, type Key } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';
import { FitImage } from './FitImage';

export interface TileProps {
  label: string;
  /** 线性图标（没有图片、或图片加载失败时的兜底） */
  icon?: LucideIcon;
  /** 游戏原图 URL —— 优先于 icon */
  image?: string;
  count?: number;
  onClick: () => void;
  className?: string;
  key?: Key;
}

/** 图片框边长：内容按不含透明留白的包围盒缩放到这个尺寸 */
const BOX = 52;

/**
 * 方块磁贴：图在上、名称在中、数量在下。
 * 高度由内容决定（不再强制 aspect-square），避免中间一小块、四周一大片留白。
 * 图片加载失败时自动降级为线性图标，不会出现裂图。
 *
 * 图片尺寸统一交给 FitImage：按不透明包围盒归一化，
 * 所以留白多的素材（展台、牧场）和满格素材（土地、变异）看起来一样大。
 */
export function Tile({ label, icon, image, count, onClick, className = '' }: TileProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => { setFailed(false); }, [image]);

  const showImage = !!image && !failed;

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'group flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 text-center w-full',
        'rounded-[12px] bg-[var(--surface)] border border-[var(--border)]',
        'transition-[transform,box-shadow,border-color,background] duration-200 ease-out',
        'hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-sm)]',
        'active:translate-y-0 active:scale-[0.97] active:bg-[var(--bg-subtle)]',
        className,
      ].filter(Boolean).join(' ')}
    >
      <span
        className="shrink-0 grid place-items-center overflow-hidden transition-transform duration-200 ease-out group-hover:scale-110"
        style={{ width: BOX, height: BOX }}
      >
        {showImage ? (
          <FitImage src={image!} fill={0.98} />
        ) : icon ? (
          <span className="w-9 h-9 rounded-[8px] grid place-items-center bg-[var(--primary-subtle)] text-[var(--primary)]">
            <Icon as={icon} size="md" />
          </span>
        ) : null}
      </span>

      <span className="w-full truncate text-[13px] font-semibold leading-tight text-[var(--text)]">
        {label}
      </span>
      <span className="h-3 text-[11px] font-mono tabular-nums leading-none text-[var(--text-tertiary)]">
        {count ?? ''}
      </span>
    </button>
  );
}
