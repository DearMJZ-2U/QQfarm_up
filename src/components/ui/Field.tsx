import type { ReactNode } from 'react';

export interface FieldProps {
  label?: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

/** 表单字段壳：标签 + 控件 + 提示 / 错误 */
export function Field({ label, hint, error, htmlFor, className = '', children }: FieldProps) {
  return (
    <div className={`flex flex-col gap-1 min-w-0 ${className}`}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="text-[12px] font-medium text-[var(--text-tertiary)]"
        >
          {label}
        </label>
      )}
      {children}
      {error ? (
        <span className="text-[11px] font-medium text-[var(--danger-fg)]">{error}</span>
      ) : hint ? (
        <span className="text-[11px] text-[var(--text-tertiary)]">{hint}</span>
      ) : null}
    </div>
  );
}

export interface NumberFieldProps {
  value: number | '';
  onChange: (v: number | '') => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  align?: 'left' | 'center' | 'right';
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

/** 数字输入：全站统一 15px 字号 + 8px 圆角，禁止再内联覆盖 padding/fontSize */
export function NumberField({
  value,
  onChange,
  min,
  max,
  step,
  placeholder,
  align = 'center',
  disabled,
  ariaLabel,
  className = '',
}: NumberFieldProps) {
  return (
    <input
      type="number"
      inputMode="numeric"
      value={value}
      min={min}
      max={max}
      step={step}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
      className={[
        'h-10 w-full rounded-[8px] px-2.5',
        'bg-[var(--surface)] border border-[var(--border)]',
        'font-mono text-[15px] font-semibold text-[var(--text)] tabular-nums',
        'outline-none transition-colors',
        'focus:border-[var(--primary)] focus:ring-[3px] focus:ring-[var(--primary-subtle)]',
        'disabled:opacity-50',
        align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left',
        className,
      ].join(' ')}
    />
  );
}
