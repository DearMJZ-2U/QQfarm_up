import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icon, type IconSize } from './Icon';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const VARIANT: Record<Variant, string> = {
  primary:
    'bg-[var(--primary)] text-[var(--on-primary)] hover:bg-[var(--primary-hover)] shadow-[var(--shadow-xs)] hover:shadow-[var(--shadow-sm)]',
  secondary:
    'bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] hover:bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]',
  ghost:
    'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]',
  danger:
    'bg-[var(--danger-fg)] text-white hover:brightness-110',
};

/** 所有按钮共用的按压反馈：按下微缩、松手回弹 */
const PRESS =
  'transition-[transform,background,border-color,box-shadow,color,filter] duration-150 ease-out active:scale-[0.97]';

const SIZE: Record<Size, string> = {
  sm: 'h-8 px-3 gap-1 text-[12px] rounded-[6px]',
  md: 'h-10 px-4 gap-1.5 text-[13px] rounded-[8px]',
  lg: 'h-12 px-5 gap-2 text-[15px] rounded-[10px]',
};

const ICON_SIZE: Record<Size, IconSize> = { sm: 'xs', md: 'sm', lg: 'md' };

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  block?: boolean;
  loading?: boolean;
  children?: ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  iconRight,
  block,
  loading,
  className = '',
  disabled,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={[
        'inline-flex items-center justify-center font-semibold whitespace-nowrap select-none',
        PRESS,
        'disabled:opacity-45 disabled:pointer-events-none',
        VARIANT[variant],
        SIZE[size],
        block ? 'w-full' : '',
        className,
      ].filter(Boolean).join(' ')}
      {...rest}
    >
      {loading ? (
        <span
          className="w-3.5 h-3.5 rounded-full border-2 border-current border-r-transparent animate-spin"
          aria-hidden
        />
      ) : (
        icon && <Icon as={icon} size={ICON_SIZE[size]} />
      )}
      {children}
      {iconRight && <Icon as={iconRight} size={ICON_SIZE[size]} />}
    </button>
  );
}

/** 纯图标按钮：强制 40×40 命中区域（桌面）/ 44×44（触屏由 CSS 保证） */
export function IconButton({
  icon,
  label,
  variant = 'ghost',
  className = '',
  ...rest
}: Omit<ButtonProps, 'children' | 'icon' | 'size'> & { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={[
        'inline-flex items-center justify-center w-11 h-11 rounded-[8px]',
        PRESS,
        'disabled:opacity-45 disabled:pointer-events-none',
        VARIANT[variant],
        className,
      ].filter(Boolean).join(' ')}
      {...rest}
    >
      <Icon as={icon} size="md" />
    </button>
  );
}
