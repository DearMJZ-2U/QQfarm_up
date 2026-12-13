import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Icon } from './Icon';
import { SPRING_SNAPPY } from './Motion';

export interface NavEntry {
  id: string;
  label: string;
  icon: LucideIcon;
  count?: number;
  disabled?: boolean;
}

/* ══════════════════════════════════════════════════════════════
   TabBar — 手机端底部导航（< 1024px）
   激活态是一块在 Tab 之间滑动的胶囊底（layoutId），图标同步加粗上浮；
   底栏用玻璃拟态，滚动时内容从下面透出来。
   ══════════════════════════════════════════════════════════════ */

export function TabBar({
  items,
  value,
  onChange,
}: {
  items: NavEntry[];
  value: string;
  onChange: (id: string) => void;
}) {
  const uid = useId();
  const reduce = useReducedMotion();

  return (
    <nav
      aria-label="主导航"
      className="lg:hidden fixed bottom-0 inset-x-0 z-[30] glass border-t border-[var(--border)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="flex items-stretch h-16 max-w-[560px] mx-auto px-1.5">
        {items.map((it) => {
          const active = it.id === value;
          return (
            <button
              key={it.id}
              type="button"
              onClick={() => onChange(it.id)}
              aria-current={active ? 'page' : undefined}
              className={[
                'relative flex-1 flex flex-col items-center justify-center gap-1',
                'transition-colors duration-150 active:scale-[0.94]',
                active ? 'text-[var(--primary)]' : 'text-[var(--text-tertiary)] active:text-[var(--text)]',
              ].join(' ')}
            >
              {active && (
                <motion.span
                  layoutId={`${uid}-tab`}
                  transition={reduce ? { duration: 0 } : SPRING_SNAPPY}
                  className="absolute inset-x-1.5 top-1.5 bottom-1.5 rounded-[14px] bg-[var(--primary-subtle)]"
                />
              )}
              <motion.span
                className="relative"
                animate={active ? { y: -1, scale: 1.06 } : { y: 0, scale: 1 }}
                transition={reduce ? { duration: 0 } : SPRING_SNAPPY}
              >
                <Icon as={it.icon} size="lg" strokeWidth={active ? 2 : 1.5} />
              </motion.span>
              <span className="relative text-[11px] font-medium leading-none">{it.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/* ══════════════════════════════════════════════════════════════
   SideNav — 桌面端固定侧栏（≥ 1024px）
   ══════════════════════════════════════════════════════════════ */

export interface SideSection {
  title?: string;
  items: NavEntry[];
}

export function SideNav({
  sections,
  activeId,
  onSelect,
  brand,
  footer,
}: {
  sections: SideSection[];
  activeId: string;
  onSelect: (id: string) => void;
  brand: ReactNode;
  footer?: ReactNode;
}) {
  const uid = useId();
  const reduce = useReducedMotion();
  const transition = reduce ? { duration: 0 } : SPRING_SNAPPY;

  return (
    <aside
      className="hidden lg:flex fixed inset-y-0 left-0 z-[30] flex-col w-[var(--sidebar-w)] bg-[var(--surface)] border-r border-[var(--border)]"
    >
      <div className="h-14 shrink-0 flex items-center px-4 border-b border-[var(--border)]">
        {brand}
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-2 py-3 space-y-5">
        {sections.map((sec, si) => (
          <div key={sec.title ?? si}>
            {sec.title && (
              <div className="px-2 pb-1.5 text-[11px] font-semibold tracking-wide text-[var(--text-tertiary)]">
                {sec.title}
              </div>
            )}
            <div className="space-y-0.5">
              {sec.items.map((it) => {
                const active = it.id === activeId;
                return (
                  <button
                    key={it.id}
                    type="button"
                    disabled={it.disabled}
                    onClick={() => onSelect(it.id)}
                    aria-current={active ? 'page' : undefined}
                    className={[
                      'group relative w-full flex items-center gap-2.5 h-9 px-2 rounded-[6px] text-left',
                      'transition-colors disabled:opacity-40 disabled:pointer-events-none',
                      active
                        ? 'text-[var(--primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]',
                    ].join(' ')}
                  >
                    {active && (
                      <motion.span
                        layoutId={`${uid}-side`}
                        transition={transition}
                        className="absolute inset-0 rounded-[6px] bg-[var(--primary-subtle)]"
                      />
                    )}
                    {active && (
                      <motion.span
                        layoutId={`${uid}-side-bar`}
                        transition={transition}
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-[var(--primary)]"
                      />
                    )}
                    <Icon as={it.icon} size="sm" className="relative" />
                    <span className="relative flex-1 min-w-0 truncate text-[13px] font-medium">{it.label}</span>
                    {it.count !== undefined && (
                      <span className="relative shrink-0 text-[11px] font-mono tabular-nums text-[var(--text-tertiary)]">
                        {it.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {footer && <div className="shrink-0 border-t border-[var(--border)] p-2">{footer}</div>}
    </aside>
  );
}

/* ══════════════════════════════════════════════════════════════
   CategoryRail — 图鉴等页面的二级分类
   手机：横向滚动 chip（激活底色滑动）；桌面：竖向列表（激活条滑动）
   ══════════════════════════════════════════════════════════════ */

export function CategoryRail({
  items,
  value,
  onChange,
  ariaLabel = '分类',
}: {
  items: NavEntry[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
}) {
  const uid = useId();
  const reduce = useReducedMotion();
  const transition = reduce ? { duration: 0 } : SPRING_SNAPPY;

  return (
    <>
      {/* 手机：横向滚动 */}
      <div className="lg:hidden -mx-4 px-4 overflow-x-auto no-scrollbar">
        <div className="flex gap-2 pb-1" role="tablist" aria-label={ariaLabel}>
          {items.map((it) => {
            const active = it.id === value;
            return (
              <button
                key={it.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChange(it.id)}
                className={[
                  'relative shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-full',
                  'text-[13px] font-medium whitespace-nowrap transition-[color,transform] duration-150 active:scale-[0.96] border',
                  active
                    ? 'text-[var(--on-primary)] border-transparent'
                    : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)]',
                ].join(' ')}
              >
                {active && (
                  <motion.span
                    layoutId={`${uid}-rail`}
                    transition={transition}
                    className="absolute inset-0 rounded-full bg-[var(--primary)]"
                  />
                )}
                <Icon as={it.icon} size="sm" className="relative" />
                <span className="relative">{it.label}</span>
                {it.count !== undefined && (
                  <span className="relative text-[11px] font-mono tabular-nums opacity-70">{it.count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 桌面：竖向列表 */}
      <div className="hidden lg:block" role="tablist" aria-label={ariaLabel}>
        <div className="space-y-0.5">
          {items.map((it) => {
            const active = it.id === value;
            return (
              <button
                key={it.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChange(it.id)}
                className={[
                  'relative w-full flex items-center gap-2.5 h-10 px-3 rounded-[8px] text-left transition-colors',
                  active
                    ? 'text-[var(--primary)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]',
                ].join(' ')}
              >
                {active && (
                  <motion.span
                    layoutId={`${uid}-rail-v`}
                    transition={transition}
                    className="absolute inset-0 rounded-[8px] bg-[var(--primary-subtle)]"
                  />
                )}
                {active && (
                  <motion.span
                    layoutId={`${uid}-rail-v-bar`}
                    transition={transition}
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-[var(--primary)]"
                  />
                )}
                <Icon as={it.icon} size="sm" className="relative" />
                <span className="relative flex-1 min-w-0 truncate text-[13px]">{it.label}</span>
                {it.count !== undefined && (
                  <span className="relative shrink-0 text-[11px] font-mono tabular-nums text-[var(--text-tertiary)]">
                    {it.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
