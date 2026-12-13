import { AnimatePresence, motion } from 'motion/react';
import CalculatorTab from './CalculatorTab';
import RanchCalcTab from './RanchCalcTab';
import { SegmentedTabs } from './ui';
import { Wheat, PawPrint } from 'lucide-react';

export type CalcMode = 'farm' | 'ranch';

interface Props {
  mode: CalcMode;
  onModeChange: (mode: CalcMode) => void;
}

/**
 * 计算器总入口：农场 / 牧场 两个口径。
 * 切换条统一用 SegmentedTabs，sticky 在顶栏下方（top-14），不再和顶栏抢同一层级。
 * 两个口径的内容用 AnimatePresence 交叉淡入，切走时不会硬跳。
 */
export default function CalculatorHub({ mode, onModeChange }: Props) {
  return (
    <div className="space-y-4">
      <div className="sticky top-14 z-10 -mx-4 px-4 py-2 glass-bg">
        <SegmentedTabs
          items={[
            { id: 'farm', label: '农场', icon: Wheat, accent: 'brand' as const },
            { id: 'ranch', label: '牧场', icon: PawPrint, accent: 'earth' as const },
          ]}
          value={mode}
          onChange={(id) => onModeChange(id as CalcMode)}
          full
          ariaLabel="计算器类型"
        />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        >
          {mode === 'farm' ? <CalculatorTab /> : <RanchCalcTab />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
