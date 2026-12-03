import type { ReactNode } from 'react';
import { Icon } from './Icon';
import { ChevronRight } from 'lucide-react';

export interface RowCardProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  trailing?: ReactNode;
  chevron?: boolean;
  ariaLabel?: string;
}

/** 统一行卡片。可点就必须是 button，保证键盘可达。 */
export function RowCard({
  children,
  onClick,
  className = '',
  trailing,
  chevron,
  ariaLabel,
}: RowCardProps) {
  const cls = [
    'flex items-center gap-3 w-full min-h-[56px] px-3 py-2 text-left',
    'bg-[var(--surface)] border border-[var(--border)] rounded-[10px] text-[var(--text)]',
    onClick
      ? 'cursor-pointer transition-colors hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)] active:bg-[var(--bg-subtle)]'
      : 'cursor-default',
    className,
  ].filter(Boolean).join(' ');

  const body = (
    <>
      <div className="flex-1 min-w-0">{children}</div>
      {trailing}
      {chevron && (
        <Icon as={ChevronRight} size="sm" className="text-[var(--text-tertiary)]" />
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
