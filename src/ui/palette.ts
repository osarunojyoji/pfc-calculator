import { useEffect, useState } from 'react';

/**
 * The same colours as the CSS tokens in index.css, for libraries
 * (charts) that need literal colour strings instead of CSS variables.
 */
const light = {
  p: '#ff2d55',
  f: '#ff9500',
  c: '#32ade6',
  label: '#000000',
  label2: '#6e6e73',
  grid: 'rgba(60,60,67,0.12)',
  surface: '#ffffff',
};

const dark: typeof light = {
  p: '#ff375f',
  f: '#ff9f0a',
  c: '#64d2ff',
  label: '#ffffff',
  label2: '#98989f',
  grid: 'rgba(84,84,88,0.45)',
  surface: '#2c2c2e',
};

export function usePalette() {
  const query = '(prefers-color-scheme: dark)';
  const [isDark, setIsDark] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(query).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setIsDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return isDark ? dark : light;
}
