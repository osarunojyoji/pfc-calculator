import React from 'react';
import { motion } from 'motion/react';

interface AppleFitnessRingsProps {
  totalP: number;
  goalP: number;
  totalF: number;
  goalF: number;
  totalC: number;
  goalC: number;
  totalKcal: number;
  goalKcal: number;
}

export const AppleFitnessRings: React.FC<AppleFitnessRingsProps> = ({
  totalP,
  goalP,
  totalF,
  goalF,
  totalC,
  goalC,
  totalKcal,
  goalKcal,
}) => {
  // Ratios (capped at 1 or allow multiple loops, usually capped visually for smooth ring fill)
  const pRatio = goalP > 0 ? Math.min(totalP / goalP, 1) : 0;
  const fRatio = goalF > 0 ? Math.min(totalF / goalF, 1) : 0;
  const cRatio = goalC > 0 ? Math.min(totalC / goalC, 1) : 0;

  // Ring 1 (P - Pink Red): Radius = 76, Circumference = 2 * PI * 76 ≈ 477.52
  const rP = 76;
  const circumP = 2 * Math.PI * rP;
  const offsetP = circumP * (1 - pRatio);

  // Ring 2 (F - Emerald Green): Radius = 58, Circumference = 2 * PI * 58 ≈ 364.42
  const rF = 58;
  const circumF = 2 * Math.PI * rF;
  const offsetF = circumF * (1 - fRatio);

  // Ring 3 (C - Cyan): Radius = 40, Circumference = 2 * PI * 40 ≈ 251.33
  const rC = 40;
  const circumC = 2 * Math.PI * rC;
  const offsetC = circumC * (1 - cRatio);

  return (
    <div className="relative w-52 h-52 sm:w-60 sm:h-60 mx-auto flex items-center justify-center">
      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 200 200">
        <defs>
          {/* Gradient for Protein (Pink-Red) */}
          <linearGradient id="pGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FF3B30" />
            <stop offset="100%" stopColor="#FF2D55" />
          </linearGradient>

          {/* Gradient for Fat (Emerald Green) */}
          <linearGradient id="fGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#30D158" />
            <stop offset="100%" stopColor="#34C759" />
          </linearGradient>

          {/* Gradient for Carbs (Cyan) */}
          <linearGradient id="cGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#64D2FF" />
            <stop offset="100%" stopColor="#00C7BE" />
          </linearGradient>
        </defs>

        {/* Background Track Rings */}
        <circle
          cx="100"
          cy="100"
          r={rP}
          stroke="#FF2D55"
          strokeWidth="14"
          fill="none"
          opacity="0.15"
          strokeLinecap="round"
        />
        <circle
          cx="100"
          cy="100"
          r={rF}
          stroke="#34C759"
          strokeWidth="14"
          fill="none"
          opacity="0.15"
          strokeLinecap="round"
        />
        <circle
          cx="100"
          cy="100"
          r={rC}
          stroke="#00C7BE"
          strokeWidth="14"
          fill="none"
          opacity="0.15"
          strokeLinecap="round"
        />

        {/* Animated Active Progress Rings */}
        {/* Protein Ring */}
        <motion.circle
          cx="100"
          cy="100"
          r={rP}
          stroke="url(#pGradient)"
          strokeWidth="14"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumP}
          initial={{ strokeDashoffset: circumP }}
          animate={{ strokeDashoffset: offsetP }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        />

        {/* Fat Ring */}
        <motion.circle
          cx="100"
          cy="100"
          r={rF}
          stroke="url(#fGradient)"
          strokeWidth="14"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumF}
          initial={{ strokeDashoffset: circumF }}
          animate={{ strokeDashoffset: offsetF }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
        />

        {/* Carbs Ring */}
        <motion.circle
          cx="100"
          cy="100"
          r={rC}
          stroke="url(#cGradient)"
          strokeWidth="14"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumC}
          initial={{ strokeDashoffset: circumC }}
          animate={{ strokeDashoffset: offsetC }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
        />
      </svg>

      {/* Center Calories Text */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-[11px] font-bold text-[#8E8E93] tracking-wider uppercase">摂取カロリー</span>
        <span className="text-2xl sm:text-3xl font-extrabold text-[#1C1C1E] tracking-tight font-mono">
          {Math.round(totalKcal)}
        </span>
        <span className="text-[10px] font-semibold text-[#8E8E93]">
          / {goalKcal} kcal
        </span>
      </div>
    </div>
  );
};
