import React, { ReactNode, useId } from 'react';
import { motion } from 'motion/react';
import { ChevronRight, Loader2 } from 'lucide-react';

/* ──────────────────────────────────────────────────────────────
   Helpers
   ────────────────────────────────────────────────────────────── */

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** A short tap on devices that support it. Silent everywhere else. */
export const haptic = (ms = 8) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
};

/** 1234.5 → "1,234.5" with a fixed number of decimals. */
export const fmt = (n: number, decimals = 0) =>
  (Number.isFinite(n) ? n : 0).toLocaleString('ja-JP', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

export const spring = { type: 'spring', stiffness: 420, damping: 36 } as const;
export const softSpring = { type: 'spring', stiffness: 170, damping: 26 } as const;

/* ──────────────────────────────────────────────────────────────
   Surfaces
   ────────────────────────────────────────────────────────────── */

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx('bg-surface rounded-card shadow-card', className)} {...rest}>
      {children}
    </div>
  );
}

/** A screen section with an optional bold header and a footnote below. */
export function Section({
  title,
  accessory,
  footer,
  children,
  className,
  id,
}: {
  title?: ReactNode;
  accessory?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  const autoId = useId();
  const headingId = id ?? autoId;
  return (
    <section aria-labelledby={title ? headingId : undefined} className={cx('space-y-2.5', className)}>
      {(title || accessory) && (
        <div className="flex items-end justify-between gap-3 px-1">
          {title && (
            <h2 id={headingId} className="text-title-3 font-bold text-label">
              {title}
            </h2>
          )}
          {accessory && <div className="shrink-0 text-subhead text-label-2">{accessory}</div>}
        </div>
      )}
      {children}
      {footer && <p className="px-4 text-footnote text-label-2">{footer}</p>}
    </section>
  );
}

/** Small grey caption above a grouped form block. */
export function GroupLabel({ children }: { children: ReactNode }) {
  return <h3 className="px-4 pb-1.5 pt-1 text-footnote text-label-2">{children}</h3>;
}

/** Inset-grouped list. Children should be <Row>s (or anything with the ios-row class). */
export function List({ children, className, inset = 16 }: { children: ReactNode; className?: string; inset?: number }) {
  return (
    <div
      className={cx('ios-list overflow-hidden bg-surface rounded-card shadow-card', className)}
      style={{ ['--inset' as string]: `${inset}px` }}
    >
      {children}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Rows
   ────────────────────────────────────────────────────────────── */

type RowProps = {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  value?: ReactNode;
  trailing?: ReactNode;
  chevron?: boolean;
  destructive?: boolean;
  tint?: boolean;
  center?: boolean;
  onClick?: () => void;
  children?: ReactNode;
  className?: string;
  ariaLabel?: string;
  disabled?: boolean;
  /** For disclosure rows: announces open/closed to assistive tech. */
  expanded?: boolean;
};

export function Row({
  icon,
  title,
  subtitle,
  value,
  trailing,
  chevron,
  destructive,
  tint,
  center,
  onClick,
  children,
  className,
  ariaLabel,
  disabled,
  expanded,
}: RowProps) {
  const content = (
    <>
      {icon && <span className="shrink-0">{icon}</span>}
      <span className={cx('min-w-0 flex-1', center && 'text-center')}>
        <span
          className={cx(
            'block text-body',
            destructive ? 'text-danger' : tint ? 'text-tint' : 'text-label',
            !center && 'truncate',
          )}
        >
          {title}
        </span>
        {subtitle && <span className="mt-0.5 block text-footnote text-label-2">{subtitle}</span>}
        {children}
      </span>
      {value !== undefined && <span className="shrink-0 text-body text-label-2 tabular">{value}</span>}
      {trailing}
      {chevron && <ChevronRight size={18} strokeWidth={2.4} className="-mr-1 shrink-0 text-label-3" aria-hidden />}
    </>
  );

  const base = cx('ios-row flex w-full min-h-11 items-center gap-3 px-4 py-2.5 text-left', className);

  if (onClick) {
    return (
      <button
        type="button"
        onClick={() => {
          haptic();
          onClick();
        }}
        aria-label={ariaLabel}
        aria-expanded={expanded}
        disabled={disabled}
        className={cx(base, 'row-press cursor-pointer disabled:cursor-not-allowed disabled:opacity-40')}
      >
        {content}
      </button>
    );
  }
  return <div className={base}>{content}</div>;
}

/** Rounded square behind a row icon. */
export function IconTile({ children, color, className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx('flex size-[30px] items-center justify-center rounded-[8px]', !color && 'bg-fill text-label-2', className)}
      style={color ? { background: color, color: '#fff' } : undefined}
    >
      {children}
    </span>
  );
}

/* ──────────────────────────────────────────────────────────────
   Form rows
   ────────────────────────────────────────────────────────────── */

export function Dot({ color, size = 8 }: { color: string; size?: number }) {
  return <span aria-hidden className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: color }} />;
}

/** "Label ……… [ 12.0 ] g" — the label is tied to the input for VoiceOver. */
export function NumberRow({
  label,
  unit,
  value,
  onChange,
  placeholder = '0',
  dot,
  accessory,
}: {
  label: string;
  unit?: string;
  value: string | number;
  onChange: (v: string) => void;
  placeholder?: string;
  dot?: string;
  accessory?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="ios-row flex min-h-11 items-center gap-3 px-4 py-1.5 transition-colors focus-within:bg-fill-2">
      {dot && <Dot color={dot} />}
      <label htmlFor={id} className="min-w-0 flex-1 truncate text-body text-label">
        {label}
      </label>
      {accessory}
      <input
        id={id}
        aria-label={unit ? `${label}（${unit}）` : label}
        type="number"
        inputMode="decimal"
        step="any"
        min="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="num w-24 bg-transparent py-1.5 text-right text-body text-label outline-none placeholder:text-label-3"
      />
      {unit && <span className="w-9 shrink-0 text-subhead text-label-2">{unit}</span>}
    </div>
  );
}

export function TextRow({
  value,
  onChange,
  placeholder,
  label,
  multiline,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label: string;
  multiline?: boolean;
}) {
  const cls =
    'w-full resize-none bg-transparent px-4 py-3 text-body text-label outline-none placeholder:text-label-3';
  return (
    <div className="ios-row transition-colors focus-within:bg-fill-2">
      {multiline ? (
        <textarea
          aria-label={label}
          rows={2}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={cls}
        />
      ) : (
        <input
          type="text"
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          enterKeyHint="done"
          className={cx(cls, 'min-h-11')}
        />
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Buttons
   ────────────────────────────────────────────────────────────── */

type ButtonVariant = 'filled' | 'tinted' | 'gray' | 'plain' | 'destructive';
type ButtonSize = 'lg' | 'md' | 'sm';

const variantCls: Record<ButtonVariant, string> = {
  filled: 'bg-label text-bg disabled:bg-fill disabled:text-label-3',
  tinted: 'bg-tint/12 text-tint disabled:bg-fill disabled:text-label-3',
  gray: 'bg-fill text-label disabled:text-label-3',
  plain: 'text-tint disabled:text-label-3',
  destructive: 'bg-danger/12 text-danger disabled:text-label-3',
};

const sizeCls: Record<ButtonSize, string> = {
  lg: 'h-[52px] px-5 text-headline font-semibold rounded-[14px]',
  md: 'h-11 px-4 text-subhead font-semibold rounded-control',
  sm: 'h-9 px-3.5 text-subhead font-medium rounded-full',
};

export function Button({
  variant = 'filled',
  size = 'md',
  loading,
  icon,
  block,
  className,
  children,
  onClick,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  block?: boolean;
}) {
  return (
    <button
      type="button"
      {...rest}
      onClick={(e) => {
        haptic();
        onClick?.(e);
      }}
      aria-busy={loading || undefined}
      className={cx(
        'pressable inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap disabled:cursor-not-allowed',
        variantCls[variant],
        sizeCls[size],
        variant === 'plain' && size !== 'lg' && 'px-1',
        block && 'w-full',
        className,
      )}
    >
      {loading ? <Spinner size={size === 'lg' ? 20 : 16} /> : icon}
      {children}
    </button>
  );
}

/** Round icon-only button with a 44pt hit area. */
export function IconButton({
  label,
  children,
  onClick,
  className,
  active,
  ...rest
}: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & { label: string; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      {...rest}
      onClick={(e) => {
        haptic();
        onClick?.(e);
      }}
      className={cx(
        'pressable flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-label-2 hover:bg-fill-2',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={cx('animate-spin', className)} aria-hidden />;
}

/* ──────────────────────────────────────────────────────────────
   Segmented control
   ────────────────────────────────────────────────────────────── */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: readonly { value: T; label: ReactNode }[];
  label: string;
  className?: string;
}) {
  const layoutId = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cx('relative flex rounded-[10px] bg-fill p-[2px]', className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              if (!active) haptic(5);
              onChange(o.value);
            }}
            className={cx(
              'relative min-h-9 flex-1 cursor-pointer rounded-[8px] px-2 text-subhead transition-colors',
              active ? 'font-semibold text-label' : 'font-medium text-label-2 hover:text-label',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={spring}
                className="absolute inset-0 rounded-[8px] bg-[var(--seg-thumb)] shadow-[0_3px_8px_rgba(0,0,0,0.12),0_0.5px_1px_rgba(0,0,0,0.08)]"
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Data display
   ────────────────────────────────────────────────────────────── */

export function ProgressBar({
  value,
  color,
  height = 6,
  label,
}: {
  value: number;
  color: string;
  height?: number;
  label?: string;
}) {
  const pct = Math.min(Math.max(Number.isFinite(value) ? value : 0, 0), 1) * 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round((Number.isFinite(value) ? value : 0) * 100)}
      className="w-full overflow-hidden rounded-full bg-fill"
      style={{ height }}
    >
      <motion.div
        className="h-full rounded-full"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={softSpring}
      />
    </div>
  );
}

/** P / F / C share of energy in a single bar. */
export function StackedBar({
  p,
  f,
  c,
  height = 6,
  label,
}: {
  p: number;
  f: number;
  c: number;
  height?: number;
  label?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label ?? `P ${p.toFixed(0)}%、F ${f.toFixed(0)}%、C ${c.toFixed(0)}%`}
      className="flex w-full gap-[2px] overflow-hidden rounded-full bg-fill"
      style={{ height }}
    >
      {[
        [p, 'var(--p)'],
        [f, 'var(--f)'],
        [c, 'var(--c)'],
      ].map(([v, col], i) =>
        (v as number) > 0 ? (
          <motion.div
            key={i}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ background: col as string }}
            initial={{ width: 0 }}
            animate={{ width: `${v}%` }}
            transition={softSpring}
          />
        ) : null,
      )}
    </div>
  );
}

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-fill px-2 text-caption font-medium text-label-2',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
  compact,
}: {
  icon: ReactNode;
  title: string;
  message?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cx('flex flex-col items-center px-8 text-center', compact ? 'py-8' : 'py-14')}>
      <div aria-hidden className="mb-3 flex size-14 items-center justify-center rounded-full bg-fill text-label-2">
        {icon}
      </div>
      <p className="text-headline text-label">{title}</p>
      {message && <p className="mt-1 max-w-xs text-subhead text-label-2">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
