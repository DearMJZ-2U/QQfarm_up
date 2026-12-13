import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { AnimatedNumber } from './Motion';

export interface StatTileProps {
  label: string;
  value: string | number;
  unit?: string;
  hint?: string;
  icon?: LucideIcon;
  trend?: { dir: 'up' | 'down'; text: string };
  /** 语义色：只表达数据状态，不再按 6 种装饰色区分 */
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
  /** 用品牌色浅底填充：用于首页概览这种「整块强调」的位置 */
  tint?: boolean;
  muted?: boolean;
  className?: string;
}

const TONE_BORDER: Record<NonNullable<StatTileProps['tone']>, string> = {
  neutral: 'border-[var(--border)]',
  success: 'border-[var(--success-border)]',
  warning: 'border-[var(--warning-border)]',
  danger: 'border-[var(--danger-border)]',
};

export function StatTile({
  label,
  value,
  unit,
  hint,
  icon,
  trend,
  tone = 'neutral',
  tint,
  muted,
  className = '',
}: StatTileProps) {
  return (
    <div
      className={[
        'flex flex-col gap-1 min-w-0 p-3 rounded-[12px] border',
        tint
          ? 'bg-[var(--primary-subtle)] border-[var(--success-border)]'
          : 'bg-[var(--surface)]',
        tint ? '' : TONE_BORDER[tone],
        muted ? 'opacity-50' : '',
        className,
      ].filter(Boolean).join(' ')}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-[var(--text-tertiary)] truncate">{label}</span>
        {icon && (
          <span className="w-6 h-6 rounded-[6px] grid place-items-center shrink-0 bg-[var(--primary-subtle)] text-[var(--primary)]">
            <Icon as={icon} size="xs" />
          </span>
        )}
      </div>
      <div className="flex items-baseline gap-1">
        <span className="font-mono tabular-nums text-[22px] font-bold leading-tight text-[var(--text)]">
          {typeof value === 'number' ? (
            <AnimatedNumber value={value} decimals={Number.isInteger(value) ? 0 : 1} />
          ) : (
            value
          )}
        </span>
        {unit && <span className="text-[12px] text-[var(--text-tertiary)]">{unit}</span>}
      </div>
      {trend && (
        <div
          className="flex items-center gap-1 text-[11px] font-semibold"
          style={{ color: trend.dir === 'up' ? 'var(--success-fg)' : 'var(--danger-fg)' }}
        >
          <Icon as={trend.dir === 'up' ? TrendingUp : TrendingDown} size="xs" />
          {trend.text}
        </div>
      )}
      {hint && <div className="text-[11px] text-[var(--text-tertiary)] truncate">{hint}</div>}
    </div>
  );
}

/** 一行的多个统计格：手机 2 列 / 桌面 4 列 */
export function StatRow({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{children}</div>;
}
