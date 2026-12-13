import type { ReactNode } from 'react';

const PADDING = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-5 sm:p-6',
} as const;

export interface CardProps {
  padding?: keyof typeof PADDING;
  interactive?: boolean;
  onClick?: () => void;
  className?: string;
  children: ReactNode;
}

/** 统一卡片：白底 + 1px 描边 + 12px 圆角 + 极浅阴影。全站只有这一种卡片。 */
export function Card({ padding = 'md', interactive, onClick, className = '', children }: CardProps) {
  const base = [
    'bg-[var(--surface)] border border-[var(--border)] rounded-[12px]',
    PADDING[padding],
    className,
  ].filter(Boolean).join(' ');

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={[
          base,
          'text-left w-full press',
          'hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] hover:shadow-[var(--shadow-sm)] hover:-translate-y-px',
          'active:bg-[var(--bg-subtle)]',
        ].join(' ')}
      >
        {children}
      </button>
    );
  }

  return <div className={base}>{children}</div>;
}
