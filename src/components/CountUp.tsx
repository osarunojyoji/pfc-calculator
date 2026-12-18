import { useEffect, useRef } from 'react';
import { animate } from 'motion/react';

interface CountUpProps {
  value: number;
  decimals?: number;
  id?: string;
}

const format = (n: number, decimals: number) =>
  (Number.isFinite(n) ? n : 0).toLocaleString('ja-JP', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

/** Animates a number to its new value. Respects reduced-motion by jumping straight there. */
export function CountUp({ value, decimals = 0, id }: CountUpProps) {
  const nodeRef = useRef<HTMLSpanElement>(null);
  const prevValueRef = useRef<number>(value);

  useEffect(() => {
    const node = nodeRef.current;
    if (!node) return;

    const from = prevValueRef.current;
    const to = value;
    prevValueRef.current = to;

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (from === to || reduce) {
      node.textContent = format(to, decimals);
      return;
    }

    const controls = animate(from, to, {
      duration: 0.7,
      ease: [0.16, 1, 0.3, 1],
      onUpdate(current) {
        node.textContent = format(current, decimals);
      },
    });

    return () => controls.stop();
  }, [value, decimals]);

  return (
    <span id={id} ref={nodeRef}>
      {format(value, decimals)}
    </span>
  );
}
