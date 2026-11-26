import React from 'react';

interface SparklineChartProps {
  label: string;
  values: number[];
  unit?: string;
  strokeColor?: string;
  positiveIsGood?: boolean;
}

/**
 * Lightweight SVG sparkline chart for weekly trend analytics.
 */
export const SparklineChart: React.FC<SparklineChartProps> = ({
  label,
  values,
  unit = '',
  strokeColor = '#38bdf8',
  positiveIsGood = true,
}) => {
  const safeValues = values.length > 0 ? values : [0];
  const latest = safeValues[safeValues.length - 1];
  const prev = safeValues.length > 1 ? safeValues[safeValues.length - 2] : latest;
  const delta = Number((latest - prev).toFixed(1));

  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const span = max - min || 1;
  const w = 120;
  const h = 34;

  const points =
    safeValues.length === 1
      ? `0,${h / 2} ${w},${h / 2}`
      : safeValues
          .map((v, i) => {
            const x = (i / (safeValues.length - 1)) * w;
            const y = h - 4 - ((v - min) / span) * (h - 8);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ');

  const trendGood = positiveIsGood ? delta >= 0 : delta <= 0;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-2.5">
      <div className="flex items-center justify-between text-[10px]">
        <span className="font-semibold uppercase text-slate-400">{label}</span>
        <span
          className={`font-mono font-bold ${
            delta === 0 ? 'text-slate-400' : trendGood ? 'text-emerald-400' : 'text-rose-400'
          }`}
        >
          {delta > 0 ? `▲ +${delta}` : delta < 0 ? `▼ ${delta}` : '• 0'}
          {unit}
        </span>
      </div>
      <div className="mt-1 flex items-end justify-between gap-2">
        <span className="font-mono text-sm font-bold text-slate-100">
          {Number(latest.toFixed(1))}
          {unit}
        </span>
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
          <polyline
            fill="none"
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={points}
          />
        </svg>
      </div>
    </div>
  );
};
