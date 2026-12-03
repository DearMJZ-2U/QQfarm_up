import type { ReactNode } from 'react';

export interface PageHeaderProps {
  /** 顶部小标签，如「图鉴」「工具」 */
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}

/**
 * 页面标题。每个页面只允许出现一次。
 * 不再使用斜体、不再用 clamp(1.75rem, 5vw, 2.5rem) 那种在手机上过大的字号。
 */
export function PageHeader({ eyebrow, title, description, actions, className = '' }: PageHeaderProps) {
  return (
    <header className={`flex items-start justify-between gap-3 pb-3 ${className}`}>
      <div className="min-w-0">
        {eyebrow && (
          <div className="text-[11px] font-semibold tracking-wide text-[var(--primary)] mb-1">
            {eyebrow}
          </div>
        )}
        <h1 className="text-[22px] sm:text-[26px] font-bold leading-tight text-[var(--text)] tracking-[-0.02em]">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="shrink-0 flex items-center gap-1">{actions}</div>}
    </header>
  );
}
