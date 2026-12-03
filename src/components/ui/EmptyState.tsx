import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  hint?: string;
  className?: string;
}

/** 统一空状态。全站只用这一种，不再出现 9 种互不相关的 emoji。 */
export function EmptyState({ icon, title, hint, className = '' }: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center gap-1.5 py-10 px-4 ${className}`}
    >
      {icon && (
        <span className="w-12 h-12 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text-tertiary)] mb-1">
          <Icon as={icon} size="lg" />
        </span>
      )}
      <div className="text-[13px] font-semibold text-[var(--text-secondary)]">{title}</div>
      {hint && <div className="text-[12px] text-[var(--text-tertiary)]">{hint}</div>}
    </div>
  );
}
