import { useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';

export interface TileProps {
  label: string;
  /** 线性图标（没有图片、或图片加载失败时的兜底） */
  icon?: LucideIcon;
  /** 游戏原图 URL —— 优先于 icon */
  image?: string;
  /**
   * 图片裁切缩放。部分游戏素材自带深色展示底板，
   * 放大后配合外层 overflow-hidden 可以只留主体（例如装扮小屋）。
   */
  imageScale?: number;
  count?: number;
  onClick: () => void;
  className?: string;
}

/**
 * 方块磁贴：图在上、名称在中、数量在下。
 * 高度由内容决定（不再强制 aspect-square），避免中间一小块、四周一大片留白。
 * 图片加载失败时自动降级为线性图标，不会出现裂图。
 */
export function Tile({ label, icon, image, imageScale, count, onClick, className = '' }: TileProps) {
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
        'transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
        'active:bg-[var(--bg-subtle)]',
        className,
      ].filter(Boolean).join(' ')}
    >
      <span className="shrink-0 grid place-items-center overflow-hidden" style={{ width: 52, height: 52 }}>
        {showImage ? (
          <img
            src={image}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className="w-full h-full object-contain"
            style={imageScale ? { transform: `scale(${imageScale})` } : undefined}
          />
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
