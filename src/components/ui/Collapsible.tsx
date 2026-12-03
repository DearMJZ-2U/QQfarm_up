import { useState, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ChevronDown } from 'lucide-react';
import { Icon } from './Icon';

export interface CollapsibleProps {
  title: string;
  icon?: LucideIcon;
  /** 收起时显示的一行摘要，例如「6 条」「3 项假设」 */
  summary?: string;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * 可折叠卡片。
 * 用于「单个卡片里文字很多、但平时不需要一直占屏」的内容（规则、口径、说明）。
 * 默认收起，点标题展开；高度用 grid-template-rows 过渡，不写死高度。
 */
export function Collapsible({
  title,
  icon,
  summary,
  defaultOpen = false,
  className = '',
  children,
}: CollapsibleProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      className={`bg-[var(--surface)] border border-[var(--border)] rounded-[12px] overflow-hidden ${className}`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-[var(--surface-hover)]"
      >
        {icon && <Icon as={icon} size="sm" className="text-[var(--text-tertiary)]" />}
        <span className="text-[13px] font-semibold text-[var(--text)] shrink-0">{title}</span>
        {summary && !open && (
          <span className="text-[11px] text-[var(--text-tertiary)] truncate">{summary}</span>
        )}
        <Icon
          as={ChevronDown}
          size="sm"
          className={`ml-auto text-[var(--text-tertiary)] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <div
        className={`grid transition-[grid-template-rows] duration-200 ease-out ${
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        }`}
      >
        <div className="overflow-hidden">
          <div className="px-4 pb-4 pt-0.5 border-t border-[var(--border)]">{children}</div>
        </div>
      </div>
    </div>
  );
}
