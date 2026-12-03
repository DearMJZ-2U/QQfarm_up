import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';

export interface TileProps {
  label: string;
  /** 线性图标（界面元素） */
  icon?: LucideIcon;
  /** 游戏原图（内容元素）—— 与 icon 二选一 */
  image?: ReactNode;
  count?: number;
  onClick: () => void;
  className?: string;
}

/**
 * 方块磁贴：图标在上、名称在中、数量在下。
 * 只有一种配色（中性 + 品牌色图标底），不再按分类涂 6 种颜色。
 */
export function Tile({ label, icon, image, count, onClick, className = '' }: TileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'group flex flex-col items-center justify-center gap-1.5 p-2 text-center',
        'aspect-square w-full rounded-[12px]',
        'bg-[var(--surface)] border border-[var(--border)]',
        'transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
        'active:bg-[var(--bg-subtle)]',
        className,
      ].filter(Boolean).join(' ')}
    >
      <span
        className="w-9 h-9 rounded-[8px] flex items-center justify-center shrink-0 bg-[var(--primary-subtle)] text-[var(--primary)]"
        aria-hidden
      >
        {image ?? (icon ? <Icon as={icon} size="md" /> : null)}
      </span>
      <span className="w-full truncate text-[11px] font-semibold leading-tight text-[var(--text)]">
        {label}
      </span>
      {/* 数量行固定占位，保证同一行里有没有数字的磁贴基线对齐 */}
      <span className="h-3 text-[10px] font-mono tabular-nums leading-none text-[var(--text-tertiary)]">
        {count ?? ''}
      </span>
    </button>
  );
}
