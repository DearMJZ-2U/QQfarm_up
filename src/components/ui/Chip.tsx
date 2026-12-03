import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';

export type ChipTone =
  | 'neutral'
  | 'brand'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'gold'
  | 'purple';

const TONE: Record<ChipTone, string> = {
  neutral: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
  brand: 'bg-[var(--primary-subtle)] text-[var(--primary)]',
  success: 'bg-[var(--success-bg)] text-[var(--success-fg)]',
  warning: 'bg-[var(--warning-bg)] text-[var(--warning-fg)]',
  danger: 'bg-[var(--danger-bg)] text-[var(--danger-fg)]',
  info: 'bg-[var(--info-bg)] text-[var(--info-fg)]',
  gold: 'bg-[var(--data-gold-bg)] text-[var(--data-gold)]',
  purple: 'bg-[var(--data-purple-bg)] text-[var(--data-purple)]',
};

export interface ChipProps {
  tone?: ChipTone;
  size?: 'xs' | 'sm';
  icon?: LucideIcon;
  count?: number;
  className?: string;
  children: ReactNode;
}

/** 统一 chip：字号固定 12px（xs 档 11px），不再内联覆盖 */
export function Chip({ tone = 'neutral', size = 'sm', icon, count, className = '', children }: ChipProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap leading-[1.5]',
        size === 'xs' ? 'text-[11px] px-1.5 py-px' : 'text-[12px] px-2 py-[2px]',
        TONE[tone],
        className,
      ].filter(Boolean).join(' ')}
    >
      {icon && <Icon as={icon} size="xs" />}
      {children}
      {count !== undefined && (
        <span className="font-mono tabular-nums opacity-70">{count}</span>
      )}
    </span>
  );
}
