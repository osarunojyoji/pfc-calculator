import React from 'react';
import { motion } from 'motion/react';
import { CountUp } from './CountUp';

interface AppleFitnessRingsProps {
  totalP: number;
  goalP: number;
  totalF: number;
  goalF: number;
  totalC: number;
  goalC: number;
  totalKcal: number;
  goalKcal: number;
  size?: number;
}

/**
 * Three concentric progress rings for P / F / C, with today's energy in the centre.
 * Colours come from the design tokens so they follow light and dark mode.
 */
export const AppleFitnessRings: React.FC<AppleFitnessRingsProps> = ({
  totalP,
  goalP,
  totalF,
  goalF,
  totalC,
  goalC,
  totalKcal,
  goalKcal,
  size = 196,
}) => {
  const ratio = (v: number, g: number) => (g > 0 ? Math.min(Math.max(v / g, 0), 1) : 0);

  const rings = [
    { r: 82, color: 'var(--p)', value: ratio(totalP, goalP), label: 'タンパク質', total: totalP, goal: goalP },
    { r: 64, color: 'var(--f)', value: ratio(totalF, goalF), label: '脂質', total: totalF, goal: goalF },
    { r: 46, color: 'var(--c)', value: ratio(totalC, goalC), label: '炭水化物', total: totalC, goal: goalC },
  ];
  const stroke = 15;

  const description =
    `摂取エネルギー ${Math.round(totalKcal)} / ${goalKcal} kcal。` +
    rings.map((r) => `${r.label} ${r.total.toFixed(1)} / ${r.goal} g`).join('、');

  return (
    <div role="img" aria-label={description} className="relative shrink-0" style={{ width: size, height: size }}>
      <svg className="h-full w-full -rotate-90" viewBox="0 0 200 200" aria-hidden>
        {rings.map(({ r, color }) => (
          <circle key={`t${r}`} cx="100" cy="100" r={r} fill="none" strokeWidth={stroke} style={{ stroke: color }} opacity={0.18} />
        ))}
        {rings.map(({ r, color, value }, i) => {
          const circ = 2 * Math.PI * r;
          return (
            <motion.circle
              key={`v${r}`}
              cx="100"
              cy="100"
              r={r}
              fill="none"
              strokeWidth={stroke}
              strokeLinecap="round"
              style={{ stroke: color }}
              strokeDasharray={circ}
              initial={{ strokeDashoffset: circ }}
              animate={{ strokeDashoffset: value > 0 ? circ * (1 - value) : circ }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1], delay: i * 0.08 }}
            />
          );
        })}
      </svg>

      <div aria-hidden className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="num text-[1.75rem] font-bold leading-none text-label">
          <CountUp value={totalKcal} />
        </span>
        <span className="mt-1 text-caption font-medium text-label-2 tabular">/ {goalKcal.toLocaleString('ja-JP')} kcal</span>
      </div>
    </div>
  );
};
