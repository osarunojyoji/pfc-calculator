import { useEffect, useRef } from 'react';
import { animate } from 'motion/react';

interface CountUpProps {
  value: number;
  decimals?: number;
  id?: string;
}

export function CountUp({ value, decimals = 0, id }: CountUpProps) {
  const nodeRef = useRef<HTMLSpanElement>(null);
  const prevValueRef = useRef<number>(0);

  useEffect(() => {
    const node = nodeRef.current;
    if (!node) return;

    const from = prevValueRef.current;
    const to = value;

    if (from === to) {
      node.textContent = to.toFixed(decimals);
      return;
    }

    const controls = animate(from, to, {
      duration: 0.8,
      ease: 'easeOut',
      onUpdate(current) {
        node.textContent = current.toFixed(decimals);
      },
    });

    prevValueRef.current = to;

    return () => controls.stop();
  }, [value, decimals]);

  // Set the initial rendered text so it's fully populated on mount before transition
  useEffect(() => {
    if (nodeRef.current) {
      nodeRef.current.textContent = value.toFixed(decimals);
      prevValueRef.current = value;
    }
  }, []);

  return <span id={id} ref={nodeRef}>{value.toFixed(decimals)}</span>;
}
