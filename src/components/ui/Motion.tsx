import { useEffect, useRef, type HTMLAttributes } from 'react';
import { animate, useReducedMotion } from 'motion/react';

/* ══════════════════════════════════════════════════════════════
   动效原语
   全站共用的弹簧参数与两个高频动效：数字滚动、错峰容器。
   约定：时长短（≤ 480ms）、只动 transform/opacity、尊重 reduced-motion。
   ══════════════════════════════════════════════════════════════ */

/** 指示器滑动 / 弹层入场：偏硬，不拖泥带水 */
export const SPRING_SNAPPY = { type: 'spring', stiffness: 520, damping: 40, mass: 0.6 } as const;
/** 面板、抽屉展开：略软，有一点点惯性 */
export const SPRING_SOFT = { type: 'spring', stiffness: 320, damping: 32, mass: 0.8 } as const;
/** 入场缓动（与 CSS 的 --ease-out 同一组数） */
export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export interface AnimatedNumberProps {
  value: number;
  /** 小数位；默认 0 */
  decimals?: number;
  /** 自定义格式化（覆盖 decimals） */
  format?: (n: number) => string;
  /** 单次滚动时长（秒） */
  duration?: number;
  /** 首次挂载时从 0 滚到目标值 */
  countUpOnMount?: boolean;
  className?: string;
}

const defaultFormat = (n: number, decimals: number) =>
  n.toLocaleString('zh-CN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

/**
 * 数字滚动：数值变化时从旧值缓动到新值，而不是硬切。
 * 直接写 textContent，不触发 React 重渲染 —— 计算器榜单这种高频场景也吃得消。
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  format,
  duration = 0.45,
  countUpOnMount = true,
  className = '',
}: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef<number | null>(null);
  const fmtRef = useRef(format);
  fmtRef.current = format;
  const reduce = useReducedMotion();

  const fmt = (n: number) => (fmtRef.current ? fmtRef.current(n) : defaultFormat(n, decimals));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const first = prev.current === null;
    const from = first ? (countUpOnMount ? 0 : value) : (prev.current as number);
    prev.current = value;

    if (reduce || !Number.isFinite(value) || from === value) {
      el.textContent = fmt(value);
      return;
    }

    const controls = animate(from, value, {
      duration,
      ease: EASE_OUT,
      onUpdate: (v) => {
        el.textContent = fmt(v);
      },
      onComplete: () => {
        el.textContent = fmt(value);
      },
    });
    return () => controls.stop();
    // fmt 通过 ref 读取，不进依赖；decimals 变化时重新格式化一次即可
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, decimals, duration, countUpOnMount, reduce]);

  return (
    <span ref={ref} className={className}>
      {fmt(value)}
    </span>
  );
}

/** 错峰入场容器：直接给子元素排延迟，纯 CSS，不给每张卡片挂 JS 动画 */
export function Stagger({
  children,
  className = '',
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`stagger ${className}`} {...rest}>
      {children}
    </div>
  );
}
