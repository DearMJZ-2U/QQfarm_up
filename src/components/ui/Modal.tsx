import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useDragControls, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { Icon } from './Icon';
import { SPRING_SOFT } from './Motion';

type Placement = 'center' | 'bottom' | 'right';
type Size = 'sm' | 'md' | 'lg' | 'full';

const MAX_W: Record<Size, string> = {
  sm: 'sm:max-w-[400px]',
  md: 'sm:max-w-[560px]',
  lg: 'sm:max-w-[820px]',
  full: 'sm:max-w-[1100px]',
};

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  placement?: Placement;
  size?: Size;
  footer?: ReactNode;
  hideClose?: boolean;
  bodyClassName?: string;
  children: ReactNode;
}

/** 打开中的弹层计数：多个弹层叠加时只锁一次 body 滚动 */
let lockCount = 0;

function useBodyLock(open: boolean) {
  useEffect(() => {
    if (!open) return;
    lockCount += 1;
    if (lockCount === 1) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.body.style.overflow = '';
      }
    };
  }, [open]);
}

/**
 * 全站唯一的弹层基元。
 * 统一了历史上 4 套实现：遮罩色、入场动画、z-index、ESC、滚动锁、role 全部一致。
 *
 * placement：
 *   bottom → 手机底部抽屉，≥640px 自动居中
 *   center → 居中对话框
 *   right  → 右侧抽屉（桌面用）
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  placement = 'center',
  size = 'md',
  footer,
  hideClose,
  bodyClassName = '',
  children,
}: ModalProps) {
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const dragControls = useDragControls();
  const reduce = useReducedMotion();

  useEffect(() => { setMounted(true); }, []);
  useBodyLock(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab') return;
      const root = panelRef.current;
      if (!root) return;
      const focusables = root.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    // 焦点落在面板本身（tabIndex=-1），避免一打开就高亮某个按钮
    const t = window.setTimeout(() => { panelRef.current?.focus(); }, 40);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
    };
  }, [open, onClose]);

  if (!mounted) return null;

  const isBottom = placement === 'bottom';
  const isRight = placement === 'right';

  const wrapperCls = isBottom
    ? 'flex items-end sm:items-center justify-center p-0 sm:p-4'
    : isRight
      ? 'flex items-stretch justify-end'
      : 'flex items-center justify-center p-4';

  const panelCls = [
    'relative flex flex-col w-full bg-[var(--surface)] overflow-hidden',
    isBottom
      ? 'rounded-t-[16px] sm:rounded-[16px] max-h-[90dvh] sm:max-h-[85dvh]'
      : isRight
        ? 'h-full max-w-[420px] rounded-l-[16px]'
        : 'rounded-[16px] max-h-[88dvh]',
    isRight ? '' : MAX_W[size],
    'border border-[var(--border)] shadow-[var(--shadow-lg)]',
  ].filter(Boolean).join(' ');

  const motionProps = isBottom
    ? { initial: { y: '100%' }, animate: { y: 0 }, exit: { y: '100%' } }
    : isRight
      ? { initial: { x: '100%' }, animate: { x: 0 }, exit: { x: '100%' } }
      : { initial: { opacity: 0, scale: 0.96, y: 8 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 0.98, y: 4 } };

  // 底部抽屉：按住顶部把手往下拖即可关闭（内容区滚动不受影响）
  const dragProps = isBottom
    ? {
        drag: 'y' as const,
        dragListener: false,
        dragControls,
        dragConstraints: { top: 0, bottom: 0 },
        dragElastic: { top: 0, bottom: 0.6 },
        onDragEnd: (_: unknown, info: { offset: { y: number }; velocity: { y: number } }) => {
          if (info.offset.y > 110 || info.velocity.y > 650) onClose();
        },
      }
    : {};

  const startDrag = (e: PointerEvent) => {
    if (!isBottom) return;
    if ((e.target as HTMLElement).closest('button')) return;
    dragControls.start(e);
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="modal-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className={`fixed inset-0 z-[70] ${wrapperCls}`}
          style={{ paddingBottom: isBottom ? 'env(safe-area-inset-bottom, 0px)' : undefined }}
        >
          <div
            className="absolute inset-0 backdrop-blur-[3px]"
            style={{ background: 'rgba(10, 15, 13, 0.48)' }}
            onClick={onClose}
            aria-hidden
          />

          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            style={{ outline: 'none' }}
            transition={reduce ? { duration: 0.01 } : SPRING_SOFT}
            {...motionProps}
            {...dragProps}
            className={panelCls}
          >
            {isBottom && (
              <div
                onPointerDown={startDrag}
                className="sm:hidden shrink-0 pt-2 pb-1 grid place-items-center cursor-grab active:cursor-grabbing touch-none"
                aria-hidden
              >
                <span className="w-9 h-1 rounded-full bg-[var(--border-strong)]" />
              </div>
            )}

            {(title || !hideClose) && (
              <div
                onPointerDown={startDrag}
                className="flex items-start gap-3 px-4 pt-4 pb-3 border-b border-[var(--border)] shrink-0"
              >
                <div className="min-w-0 flex-1">
                  {title && (
                    <h2 className="text-[16px] font-bold leading-snug text-[var(--text)]">{title}</h2>
                  )}
                  {description && (
                    <p className="mt-0.5 text-[12px] text-[var(--text-tertiary)]">{description}</p>
                  )}
                </div>
                {!hideClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="关闭"
                    className="-mr-1 -mt-1 w-11 h-11 rounded-[8px] flex items-center justify-center text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)] transition-colors active:scale-95"
                  >
                    <Icon as={X} size="md" />
                  </button>
                )}
              </div>
            )}

            <div className={`flex-1 overflow-y-auto overscroll-contain ${bodyClassName || 'px-4 py-4'}`}>
              {children}
            </div>

            {footer && (
              <div className="shrink-0 px-4 py-3 border-t border-[var(--border)] bg-[var(--surface)]">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** 手机底部抽屉（桌面自动居中） */
export function Sheet(props: Omit<ModalProps, 'placement'>) {
  return <Modal {...props} placement="bottom" />;
}

/** 居中对话框 */
export function Dialog(props: Omit<ModalProps, 'placement'>) {
  return <Modal {...props} placement="center" />;
}

/** 右侧抽屉（桌面导航 / 筛选用） */
export function Drawer(props: Omit<ModalProps, 'placement'>) {
  return <Modal {...props} placement="right" />;
}
