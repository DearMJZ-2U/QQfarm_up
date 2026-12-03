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
 */
export default function CalculatorHub({ mode, onModeChange }: Props) {
  return (
    <div className="space-y-4">
      <div className="sticky top-14 z-10 -mx-4 px-4 py-2 bg-[var(--bg)]">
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

      {mode === 'farm' ? <CalculatorTab /> : <RanchCalcTab />}
    </div>
  );
}
