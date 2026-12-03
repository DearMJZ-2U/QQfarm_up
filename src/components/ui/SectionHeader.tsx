import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';

export interface SectionHeaderProps {
  title: string;
  icon?: LucideIcon;
  count?: number | string;
  action?: { label: string; onClick: () => void };
  className?: string;
}

/** 区块标题：一行字 + 可选计数 + 可选右侧动作。取代散落的 section-eyebrow。 */
export function SectionHeader({ title, icon, count, action, className = '' }: SectionHeaderProps) {
  return (
    <div className={`flex items-center justify-between gap-3 mb-3 ${className}`}>
      <div className="flex items-center gap-2 min-w-0">
        {icon && <Icon as={icon} size="sm" className="text-[var(--text-tertiary)]" />}
        <h2 className="text-[15px] font-bold text-[var(--text)] truncate">{title}</h2>
        {count !== undefined && (
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-tertiary)]">
            {count}
          </span>
        )}
      </div>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="shrink-0 text-[12px] font-semibold text-[var(--primary)] hover:underline"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
