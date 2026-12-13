import { useId, useRef, type KeyboardEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';
import { SPRING_SNAPPY } from './Motion';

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
 *
 * 激活态是一块跟着选中项滑动的指示器（motion layoutId），而不是每个按钮各自变色：
 * 切换时能看清「从哪来、到哪去」，这也是全站最常被点到的交互。
 * 键盘可用左右方向键 / Home / End 切换（roving tabindex）。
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
  const uid = useId();
  const reduce = useReducedMotion();
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const h = size === 'sm' ? 'h-8 text-[12px] px-2.5' : 'h-9 text-[13px] px-3';
  const indicatorTransition = reduce ? { duration: 0 } : SPRING_SNAPPY;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    const enabled = items.filter((it) => !it.disabled);
    if (enabled.length === 0) return;
    e.preventDefault();
    const cur = enabled.findIndex((it) => it.id === value);
    const next =
      e.key === 'ArrowLeft'
        ? (cur - 1 + enabled.length) % enabled.length
        : e.key === 'ArrowRight'
          ? (cur + 1) % enabled.length
          : e.key === 'Home'
            ? 0
            : enabled.length - 1;
    const target = enabled[next];
    onChange(target.id);
    btnRefs.current[target.id]?.focus();
  };

  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={onKeyDown}
        className={`flex gap-4 border-b border-[var(--border)] overflow-x-auto no-scrollbar ${className}`}
      >
        {items.map((it) => {
          const active = it.id === value;
          return (
            <button
              key={it.id}
              ref={(el) => { btnRefs.current[it.id] = el; }}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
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
                <motion.span
                  layoutId={`${uid}-underline`}
                  transition={indicatorTransition}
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
      onKeyDown={onKeyDown}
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
            ref={(el) => { btnRefs.current[it.id] = el; }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={it.disabled}
            onClick={() => onChange(it.id)}
            className={[
              'relative inline-flex items-center justify-center gap-1.5 rounded-[6px] font-semibold whitespace-nowrap',
              'transition-[color,transform] duration-150 active:scale-[0.97]',
              'disabled:opacity-40 disabled:pointer-events-none',
              full ? 'flex-1' : 'shrink-0',
              h,
              active ? '' : 'text-[var(--text-tertiary)] hover:text-[var(--text)]',
            ].join(' ')}
            style={active ? { color: accent.fg } : undefined}
          >
            {active && (
              <motion.span
                layoutId={`${uid}-pill`}
                transition={indicatorTransition}
                className="absolute inset-0 rounded-[6px]"
                style={{ background: accent.bg }}
              />
            )}
            <span className="relative inline-flex items-center gap-1.5">
              {it.icon && <Icon as={it.icon} size="sm" />}
              {it.label}
              {it.count !== undefined && (
                <span className="font-mono tabular-nums opacity-60 text-[11px]">{it.count}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
