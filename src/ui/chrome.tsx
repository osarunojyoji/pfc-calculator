import React, { ReactNode, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { cx, haptic, spring } from './primitives';

/* ──────────────────────────────────────────────────────────────
   Navigation bar (compact title appears once the large title
   scrolls away, like a native navigation controller)
   ────────────────────────────────────────────────────────────── */

export function TopBar({ title, visible }: { title: string; visible: boolean }) {
  return (
    <div aria-hidden={!visible} className="pointer-events-none fixed inset-x-0 top-0 z-30 pt-[env(safe-area-inset-top)]">
      <div
        className={cx(
          'material hairline-b absolute inset-0 transition-opacity duration-200',
          visible ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div className="relative mx-auto flex h-11 max-w-[680px] items-center justify-center px-4">
        <span
          className={cx(
            'text-headline font-semibold text-label transition-all duration-200',
            visible ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0',
          )}
        >
          {title}
        </span>
      </div>
    </div>
  );
}

export function LargeTitle({ title, overline, trailing }: { title: string; overline?: string; trailing?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 px-1 pb-1 pt-[calc(env(safe-area-inset-top)+20px)]">
      <div className="min-w-0">
        {overline && <p className="text-footnote font-semibold text-label-2">{overline}</p>}
        <h1 className="truncate text-large-title font-bold text-label">{title}</h1>
      </div>
      {trailing}
    </header>
  );
}

/* ──────────────────────────────────────────────────────────────
   Tab bar — a floating capsule of translucent material
   ────────────────────────────────────────────────────────────── */

export type TabItem<T extends string> = { id: T; label: string; icon: React.ElementType };

export function TabBar<T extends string>({
  tabs,
  active,
  onChange,
  center,
}: {
  tabs: readonly TabItem<T>[];
  active: T;
  onChange: (t: T) => void;
  /* An action button in the middle of the bar (not a tab). */
  center?: { label: string; icon: React.ElementType; onClick: () => void };
}) {
  const half = Math.ceil(tabs.length / 2);
  return (
    <nav
      aria-label="メインメニュー"
      className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(env(safe-area-inset-bottom),14px)]"
    >
      <div className="material pointer-events-auto flex w-full max-w-[440px] items-center rounded-full p-1 shadow-float ring-[0.5px] ring-separator">
        <TabGroup tabs={tabs.slice(0, center ? half : tabs.length)} active={active} onChange={onChange} />
        {center && (
          <button
            type="button"
            onClick={() => {
              haptic(10);
              center.onClick();
            }}
            aria-label={center.label}
            className="pressable mx-1 flex size-[54px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-scan text-scan-ink shadow-[0_6px_16px_rgba(120,160,0,0.35)]"
          >
            <center.icon size={24} strokeWidth={2.2} aria-hidden />
          </button>
        )}
        {center && <TabGroup tabs={tabs.slice(half)} active={active} onChange={onChange} />}
      </div>
    </nav>
  );
}

function TabGroup<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: readonly TabItem<T>[];
  active: T;
  onChange: (t: T) => void;
}) {
  return (
    <div role="tablist" aria-label="画面" className="flex flex-1">
        {tabs.map(({ id, label, icon: Icon }) => {
          const isActive = id === active;
          return (
            <button
              key={id}
              id={`tab-${id}`}
              role="tab"
              type="button"
              aria-selected={isActive}
              aria-controls={`panel-${id}`}
              onClick={() => {
                if (!isActive) haptic(6);
                onChange(id);
              }}
              className={cx(
                'pressable relative flex h-[54px] flex-1 cursor-pointer flex-col items-center justify-center gap-[3px] rounded-full',
                isActive ? 'text-tint' : 'text-label-2 hover:text-label',
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="tab-thumb"
                  transition={spring}
                  className="absolute inset-0 rounded-full bg-fill"
                />
              )}
              <Icon size={22} strokeWidth={isActive ? 2.2 : 1.8} className="relative" aria-hidden />
              <span className="relative text-[0.6875rem] font-semibold leading-none">{label}</span>
            </button>
          );
        })}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Toast — a banner that drops in from the top
   ────────────────────────────────────────────────────────────── */

export function Toast({
  message,
  onClose,
}: {
  message: { text: string; type: 'success' | 'error' } | null;
  onClose: () => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-[calc(env(safe-area-inset-top)+8px)]">
      <AnimatePresence>
        {message && (
          <motion.div
            key={message.text}
            role={message.type === 'error' ? 'alert' : 'status'}
            aria-live={message.type === 'error' ? 'assertive' : 'polite'}
            initial={{ opacity: 0, y: -24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.98 }}
            transition={spring}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.8, bottom: 0.1 }}
            onDragEnd={(_, info) => {
              if (info.offset.y < -24) onClose();
            }}
            className="material pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-[22px] py-2 pl-4 pr-1 shadow-float ring-[0.5px] ring-separator"
          >
            {message.type === 'success' ? (
              <CircleCheck size={22} className="shrink-0 text-success" aria-hidden />
            ) : (
              <CircleAlert size={22} className="shrink-0 text-danger" aria-hidden />
            )}
            <span className="flex-1 py-1.5 text-subhead text-label">{message.text}</span>
            <button
              type="button"
              onClick={onClose}
              aria-label="通知を閉じる"
              className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-label-2"
            >
              <X size={18} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Modal sheet — slides up, drag the grabber down to dismiss
   ────────────────────────────────────────────────────────────── */

export function useModalBehaviour(open: boolean, onClose: () => void, panelRef: React.RefObject<HTMLElement | null>) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';

    const t = window.setTimeout(() => panelRef.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])',
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      html.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open]);
}

export function Sheet({
  open,
  onClose,
  title,
  leading,
  trailing,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const drag = useDragControls();
  useModalBehaviour(open, onClose, panelRef);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div
            className="absolute inset-0 bg-[var(--scrim)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            drag="y"
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 700) onClose();
            }}
            className="elevated absolute inset-x-0 bottom-0 mx-auto flex max-h-[calc(100dvh-env(safe-area-inset-top)-10px)] w-full max-w-[680px] flex-col rounded-t-[22px] bg-bg shadow-float outline-none"
          >
            <div
              onPointerDown={(e) => drag.start(e)}
              className="shrink-0 cursor-grab touch-none active:cursor-grabbing"
            >
              <div className="flex justify-center pb-1 pt-2">
                <span aria-hidden className="h-[5px] w-9 rounded-full bg-label-3/70" />
              </div>
              <div className="grid min-h-12 grid-cols-[1fr_auto_1fr] items-center gap-2 px-3">
                <div className="flex justify-start">{leading}</div>
                <h2 id={titleId} className="truncate text-center text-headline font-semibold text-label">
                  {title}
                </h2>
                <div className="flex justify-end">{trailing}</div>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+28px)] pt-2">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Text button for sheet headers ("キャンセル" / "保存"). */
export function BarButton({
  children,
  onClick,
  bold,
  disabled,
  type = 'button',
  form,
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  bold?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit';
  form?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type={type}
      form={form}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={() => {
        haptic(5);
        onClick?.();
      }}
      className={cx(
        'pressable flex min-h-11 cursor-pointer items-center gap-0.5 px-2 text-body text-tint disabled:text-label-3',
        bold && 'font-semibold',
      )}
    >
      {children}
    </button>
  );
}

/* ──────────────────────────────────────────────────────────────
   Action sheet — confirmation for destructive actions
   ────────────────────────────────────────────────────────────── */

export function ActionSheet({
  open,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useModalBehaviour(open, onCancel, panelRef);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[55]">
          <motion.div
            className="absolute inset-0 bg-[var(--scrim)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
          />
          <motion.div
            ref={panelRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={{ y: '110%' }}
            animate={{ y: 0 }}
            exit={{ y: '110%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 40 }}
            className="elevated absolute inset-x-0 bottom-0 mx-auto w-full max-w-md space-y-2 px-2.5 pb-[max(env(safe-area-inset-bottom),10px)] outline-none"
          >
            <div className="material overflow-hidden rounded-[14px] text-center">
              <div className="px-4 py-3.5">
                <p id={titleId} className="text-footnote font-semibold text-label-2">
                  {title}
                </p>
                {message && <p className="mt-1 text-footnote text-label-2">{message}</p>}
              </div>
              <button
                type="button"
                onClick={() => {
                  haptic(12);
                  onConfirm();
                }}
                className="hairline-t row-press h-14 w-full cursor-pointer text-title-3 font-normal text-danger"
              >
                {confirmLabel}
              </button>
            </div>
            <button
              type="button"
              onClick={onCancel}
              className="row-press h-14 w-full cursor-pointer rounded-[14px] bg-surface text-title-3 font-semibold text-tint"
            >
              キャンセル
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
