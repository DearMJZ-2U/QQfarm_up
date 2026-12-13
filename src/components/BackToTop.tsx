import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUp } from 'lucide-react';

/** 圆环半径与周长：进度环用 stroke-dasharray 画 */
const R = 19;
const C = 2 * Math.PI * R;

export default function BackToTop({ hidden = false }: { hidden?: boolean } = {}) {
  const [show, setShow] = React.useState(false);
  // 滚动进度 0~1：外圈圆环同步填充，顺手告诉用户「还剩多少」
  const [progress, setProgress] = React.useState(0);

  React.useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setShow(window.scrollY > 240);
      setProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
    };
    const onScroll = () => {
      // 滚动事件可能一帧多次，合并到下一帧再算，避免无谓的重渲染
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  const scrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <AnimatePresence>
      {show && !hidden && (
        <motion.button
          key="back-to-top"
          initial={{ opacity: 0, scale: 0.8, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 10 }}
          whileTap={{ scale: 0.9 }}
          whileHover={{ y: -2 }}
          transition={{ type: 'spring', damping: 22, stiffness: 280 }}
          onClick={scrollTop}
          aria-label="回到顶部"
          title="回到顶部"
          className="fixed right-4 sm:right-5 z-40 flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-full"
          style={{
            bottom: 'calc(var(--bottom-nav-h) + 1rem)',
            background: 'var(--surface)',
            color: 'var(--ink)',
            border: '1.5px solid var(--line)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <svg
            className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
            viewBox="0 0 48 48"
            aria-hidden
          >
            <circle
              cx="24" cy="24" r={R}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - progress)}
              style={{ transition: 'stroke-dashoffset 120ms linear' }}
            />
          </svg>
          <ArrowUp size={18} strokeWidth={2.5} className="relative" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
