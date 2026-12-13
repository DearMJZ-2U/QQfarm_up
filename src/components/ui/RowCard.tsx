import type { Key, ReactNode } from 'react';
import { Icon } from './Icon';
import { ChevronRight } from 'lucide-react';

export interface RowCardProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  trailing?: ReactNode;
  chevron?: boolean;
  ariaLabel?: string;
  /** 浅色底：用于需要「次级重点」的行卡片（如首页本期内容） */
  tone?: 'surface' | 'warning' | 'success';
  key?: Key;
}

/** 统一行卡片。可点就必须是 button，保证键盘可达。 */
export function RowCard({
  children,
  onClick,
  className = '',
  trailing,
  chevron,
  ariaLabel,
  tone = 'surface',
}: RowCardProps) {
  const toneCls =
    tone === 'warning'
      ? 'bg-[var(--warning-bg)] border-[var(--warning-border)]'
      : tone === 'success'
        ? 'bg-[var(--success-bg)] border-[var(--success-border)]'
        : 'bg-[var(--surface)] border-[var(--border)]';
  const cls = [
    'group flex items-center gap-3 w-full min-h-[56px] px-3 py-2 text-left',
    toneCls, 'border rounded-[10px] text-[var(--text)]',
    onClick
      ? [
          'cursor-pointer',
          'transition-[transform,box-shadow,border-color,background] duration-200 ease-out',
          'hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-xs)] hover:-translate-y-px',
          'active:translate-y-0 active:scale-[0.99] active:bg-[var(--bg-subtle)]',
        ].join(' ')
      : 'cursor-default',
    className,
  ].filter(Boolean).join(' ');

  const body = (
    <>
      <div className="flex-1 min-w-0">{children}</div>
      {trailing}
      {chevron && (
        <Icon
          as={ChevronRight}
          size="sm"
          className="text-[var(--text-tertiary)] transition-transform duration-200 ease-out group-hover:translate-x-0.5"
        />
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls} aria-label={ariaLabel}>
        {body}
      </button>
    );
  }
  return <div className={cls}>{body}</div>;
}
