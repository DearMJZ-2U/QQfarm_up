import type { LucideIcon } from 'lucide-react';
import type { CSSProperties } from 'react';

/**
 * 全站图标唯一出口。
 *
 * 约定：
 *   - 尺寸只有 4 档（14 / 16 / 20 / 24），不再出现 9/10/11/12/13/15/18/22
 *   - 描边固定 1.5，不再混用 2.5 / 3
 *   - 纯装饰图标自动 aria-hidden；需要语义时传 label
 */
const SIZE_PX = { xs: 14, sm: 16, md: 20, lg: 24 } as const;

export type IconSize = keyof typeof SIZE_PX;

export interface IconProps {
  as: LucideIcon;
  size?: IconSize;
  className?: string;
  style?: CSSProperties;
  /** 有语义时传，例如「关闭」。不传则视为装饰。 */
  label?: string;
  strokeWidth?: number;
}

export function Icon({
  as: Cmp,
  size = 'sm',
  className = '',
  style,
  label,
  strokeWidth = 1.5,
}: IconProps) {
  return (
    <Cmp
      size={SIZE_PX[size]}
      strokeWidth={strokeWidth}
      className={`shrink-0 ${className}`}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
