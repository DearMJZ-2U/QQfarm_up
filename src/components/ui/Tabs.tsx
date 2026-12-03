import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';

export interface SegmentedItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  count?: number;
  disabled?: boolean;
  /** 激活态强调色。默认 brand（品牌绿）；牧场等需要区分的场景可换 earth 等。 */
  accent?: 'brand' | 'earth' | 'info' | 'gold';
}

/** 激活态配色：底色 + 其上文字色 */
const ACCENT: Record<string, { bg: string; fg: string }> = {
  brand: { bg: 'var(--primary)', fg: 'var(--on-primary)' },
  earth: { bg: 'var(--data-earth)', fg: 'var(--on-earth)' },
  info: { bg: 'var(--info-fg)', fg: '#FFFFFF' },
  gold: { bg: 'var(--data-gold)', fg: 'var(--on-earth)' },
};

export interface SegmentedTabsProps {
  items: SegmentedItem[];
  value: string;
  onChange: (id: string) => void;
  /** pill：填充胶囊（页内切换）；underline：下划线（大区块切换） */
  variant?: 'pill' | 'underline';
  size?: 'sm' | 'md';
  /** 等分铺满容器；默认按内容宽度横滚 */
  full?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * 全站唯一的「页内切换 / 过滤器」组件。
 * 取代历史上 5 种不同实现（手写等分 pill、flex-wrap、恒填充按钮…）。
 */
export function SegmentedTabs({
  items,
  value,
  onChange,
  variant = 'pill',
  size = 'md',
  full,
  className = '',
  ariaLabel,
}: SegmentedTabsProps) {
  const h = size === 'sm' ? 'h-8 text-[12px] px-2.5' : 'h-9 text-[13px] px-3';

  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`flex gap-4 border-b border-[var(--border)] overflow-x-auto no-scrollbar ${className}`}
      >
        {items.map((it) => {
          const active = it.id === value;
          return (
            <button
              key={it.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={it.disabled}
              onClick={() => onChange(it.id)}
              className={[
                'relative shrink-0 inline-flex items-center gap-1.5 pb-2 pt-1 font-semibold transition-colors',
                'disabled:opacity-40 disabled:pointer-events-none',
                active ? 'text-[var(--primary)]' : 'text-[var(--text-tertiary)] hover:text-[var(--text)]',
                size === 'sm' ? 'text-[12px]' : 'text-[13px]',
              ].join(' ')}
            >
              {it.icon && <Icon as={it.icon} size="sm" />}
              {it.label}
              {it.count !== undefined && (
                <span className="font-mono tabular-nums opacity-60 text-[11px]">{it.count}</span>
              )}
              {active && (
                <span
                  className="absolute left-0 right-0 -bottom-px h-[2px] rounded-full"
                  style={{ background: ACCENT[it.accent ?? 'brand'].bg }}
                />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={[
        'flex gap-1 p-1 rounded-[10px] bg-[var(--bg-subtle)] border border-[var(--border)]',
        full ? '' : 'overflow-x-auto no-scrollbar',
        className,
      ].filter(Boolean).join(' ')}
    >
      {items.map((it) => {
        const active = it.id === value;
        const accent = ACCENT[it.accent ?? 'brand'];
        return (
          <button
            key={it.id}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={it.disabled}
            onClick={() => onChange(it.id)}
            className={[
              'inline-flex items-center justify-center gap-1.5 rounded-[6px] font-semibold whitespace-nowrap',
              'transition-colors disabled:opacity-40 disabled:pointer-events-none',
              full ? 'flex-1' : 'shrink-0',
              h,
              active
                ? 'border border-transparent'
                : 'text-[var(--text-tertiary)] hover:text-[var(--text)] border border-transparent',
            ].join(' ')}
            style={active ? { background: accent.bg, color: accent.fg } : undefined}
          >
            {it.icon && <Icon as={it.icon} size="sm" />}
            {it.label}
            {it.count !== undefined && (
              <span className="font-mono tabular-nums opacity-60 text-[11px]">{it.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
