import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useDragControls, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { Icon } from './Icon';
import { SPRING_SOFT } from './Motion';

/* ══════════════════════════════════════════════════════════════
   DetailSheet — 图鉴/道具详情弹层（全站唯一实现）

   历史上作物、牧场、展台、装扮、变异、藏品、道具各写了一份 Portal + motion 弹层：
   入场曲线、圆角、遮罩、关闭按钮、ESC、滚动锁各不相同。现在统一成一个组件：
     · 手机 = 底部抽屉（可按住把手下拉关闭），≥640px = 居中对话框
     · 入场/退场用同一组弹簧；遮罩统一为「暗化 + 模糊」
     · ESC / 点遮罩 / 关闭按钮 / 下拉 四种关闭方式行为一致
   ══════════════════════════════════════════════════════════════ */

const MAX_W = {
  sm: 'sm:max-w-[420px]',
  md: 'sm:max-w-[560px]',
  lg: 'sm:max-w-[820px]',
  xl: 'sm:max-w-[1024px]',
} as const;

export type DetailSheetSize = keyof typeof MAX_W;

export interface DetailSheetProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** 标题下方的副标题 / 描述 */
  subtitle?: ReactNode;
  /** 头部左侧的图（作物、动物、道具…） */
  media?: ReactNode;
  /** 图的底色，默认品牌浅底 */
  mediaBg?: string;
  /** 标题右侧的标签组 */
  chips?: ReactNode;
  size?: DetailSheetSize;
  /** 头部下方额外内容（例如数据面板） */
  headerExtra?: ReactNode;
  /** 内容区去掉默认内边距 */
  flush?: boolean;
  children: ReactNode;
}

let lockCount = 0;

export function DetailSheet({
  open,
  onClose,
  title,
  subtitle,
  media,
  mediaBg = 'var(--primary-subtle)',
  chips,
  size = 'lg',
  headerExtra,
  flush = false,
  children,
}: DetailSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const dragControls = useDragControls();
  const reduce = useReducedMotion();

  // 滚动锁：多个弹层叠加时只锁一次
  useEffect(() => {
    if (!open) return;
    lockCount += 1;
    if (lockCount === 1) document.body.style.overflow = 'hidden';
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) document.body.style.overflow = '';
    };
  }, [open]);

  // ESC 关闭 + 焦点移入面板
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => panelRef.current?.focus(), 40);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
    };
  }, [open, onClose]);

  const startDrag = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragControls.start(e);
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="detail-sheet-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            className="absolute inset-0 backdrop-blur-[3px]"
            style={{ background: 'rgba(10, 15, 13, 0.5)' }}
            onClick={onClose}
            aria-hidden
          />

          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            style={{ outline: 'none', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={reduce ? { duration: 0.01 } : SPRING_SOFT}
            drag="y"
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 650) onClose();
            }}
            className={[
              'relative flex flex-col w-full bg-[var(--surface)] overflow-hidden',
              'rounded-t-[20px] sm:rounded-[20px]',
              'max-h-[92dvh] sm:max-h-[88dvh]',
              MAX_W[size],
              'border border-[var(--border)] shadow-[var(--shadow-lg)]',
            ].join(' ')}
          >
            {/* 把手：手机端可下拉关闭 */}
            <div
              onPointerDown={startDrag}
              className="sm:hidden shrink-0 pt-2 pb-1 grid place-items-center cursor-grab active:cursor-grabbing touch-none"
              aria-hidden
            >
              <span className="w-9 h-1 rounded-full bg-[var(--border-strong)]" />
            </div>

            <div
              onPointerDown={startDrag}
              className="shrink-0 flex items-center gap-3 sm:gap-4 px-4 sm:px-6 py-3 sm:py-4 border-b border-[var(--border)]"
            >
              {media && (
                <div
                  className="w-16 h-16 sm:w-24 sm:h-24 shrink-0 rounded-[14px] grid place-items-center overflow-hidden"
                  style={{ background: mediaBg }}
                >
                  {media}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="text-[17px] sm:text-[20px] font-bold leading-tight text-[var(--text)] truncate">
                  {title}
                </h3>
                {subtitle && (
                  <div className="mt-1 text-[12px] text-[var(--text-tertiary)] leading-snug line-clamp-2">
                    {subtitle}
                  </div>
                )}
                {chips && <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">{chips}</div>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭"
                className="shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-full grid place-items-center bg-[var(--bg-subtle)] text-[var(--text-tertiary)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-[background,color,transform] duration-150 active:scale-90"
              >
                <Icon as={X} size="sm" />
              </button>
            </div>

            {headerExtra}

            <div className={`flex-1 overflow-y-auto overscroll-contain ${flush ? '' : 'px-4 sm:px-6 py-4 sm:py-5'}`}>
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
