import { useState } from 'react';
import money from '../../utils/formatPrice';

const PALETTE = [
  '#2563eb', // blue-600
  '#10b981', // emerald-500
  '#f59e0b', // amber-500
  '#8b5cf6', // violet-500
  '#ef4444', // red-500
  '#06b6d4', // cyan-500
  '#ec4899', // pink-500
];

export function RadialRing({ value = 0, max = 100, color = '#2563eb', size = 56, label }) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="6"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className="absolute text-[11px] font-bold text-slate-700">{label ?? `${pct}%`}</span>
    </div>
  );
}

export function DonutChart({
  title,
  subtitle,
  items = [],
  valueFormatter = (v) => v,
  centerLabel = 'Total',
}) {
  const [hovered, setHovered] = useState(null);
  const clean = items.filter((it) => Number(it.value) > 0);
  const total = clean.reduce((sum, it) => sum + Number(it.value), 0);

  const size = 196;
  const stroke = 26;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  const segments = clean.reduce((acc, item, idx) => {
    const val = Number(item.value);
    const ratio = total > 0 ? val / total : 0;
    const dash = ratio * c;
    const gap = c - dash;
    const prevAccumulated = acc.length ? acc[acc.length - 1].endVal : 0;
    const offset = -(prevAccumulated / (total || 1)) * c;
    return [
      ...acc,
      {
        ...item,
        val,
        endVal: prevAccumulated + val,
        pct: total > 0 ? Math.round(ratio * 100) : 0,
        dash,
        gap,
        offset,
        color: item.color || PALETTE[idx % PALETTE.length],
      },
    ];
  }, []);

  const active = hovered !== null ? segments[hovered] : null;

  return (
    <div className="min-w-0 overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
      <div className="mb-4">
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>

      {!segments.length ? (
        <div className="flex h-48 items-center justify-center rounded-2xl bg-slate-50 text-sm text-slate-400">
          No data available yet
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative flex-shrink-0">
            <svg width={size} height={size} className="-rotate-90">
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="#f1f5f9"
                strokeWidth={stroke}
              />
              {segments.map((seg, i) => (
                <circle
                  key={seg.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hovered === i ? stroke + 5 : stroke}
                  strokeDasharray={`${seg.dash} ${seg.gap}`}
                  strokeDashoffset={seg.offset}
                  onMouseEnter={() => setHovered(i)}
                  onMouseLeave={() => setHovered(null)}
                  className="cursor-pointer transition-all duration-300"
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                {active ? active.label.replaceAll('_', ' ') : centerLabel}
              </span>
              <span className="mt-0.5 text-lg font-extrabold text-slate-900">
                {active ? valueFormatter(active.val) : valueFormatter(total)}
              </span>
              {active && (
                <span className="text-[11px] font-semibold text-blue-600">{active.pct}%</span>
              )}
            </div>
          </div>

          <div className="w-full space-y-2">
            {segments.map((seg, i) => (
              <div
                key={seg.label}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
                className={`flex items-center justify-between rounded-2xl px-3 py-2 text-xs transition cursor-pointer ${
                  hovered === i ? 'bg-slate-100' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-3 w-3 flex-shrink-0 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="truncate font-medium capitalize text-slate-700">
                    {seg.label.replaceAll('_', ' ')}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 font-semibold text-slate-900">
                  <span>{valueFormatter(seg.val)}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">
                    {seg.pct}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function TrendAreaBarChart({ title, subtitle, points = [], metricLabel = 'Revenue' }) {
  const [activeIdx, setActiveIdx] = useState(null);
  const w = 620;
  const h = 230;
  const padL = 24;
  const padR = 24;
  const padT = 20;
  const padB = 34;

  const maxVal = Math.max(...points.map((p) => Number(p.value) || 0), 1);
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const coords = points.map((p, i) => {
    const x = points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
    const y = padT + plotH - ((Number(p.value) || 0) / maxVal) * plotH;
    return { ...p, x, y };
  });

  const linePath = coords.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x} ${padT + plotH} L ${coords[0].x} ${padT + plotH} Z`
      : '';

  const active = activeIdx !== null ? coords[activeIdx] : coords[coords.length - 1];

  return (
    <div className="min-w-0 overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {active && (
          <div className="rounded-2xl bg-blue-50 px-3.5 py-2 text-right">
            <p className="text-[11px] font-medium text-blue-700">{active.label}</p>
            <p className="text-sm font-extrabold text-blue-950">
              {money(active.value)} · {active.count} {metricLabel}
            </p>
          </div>
        )}
      </div>

      {!points.length ? (
        <div className="flex h-52 items-center justify-center rounded-2xl bg-slate-50 text-sm text-slate-400">
          No timeline activity recorded yet
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-56">
            <defs>
              <linearGradient id="adminAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {[0.25, 0.5, 0.75, 1].map((step) => {
              const gy = padT + plotH * (1 - step);
              return (
                <line
                  key={step}
                  x1={padL}
                  x2={w - padR}
                  y1={gy}
                  y2={gy}
                  stroke="#f1f5f9"
                  strokeDasharray="4 4"
                />
              );
            })}

            {coords.length > 1 && <path d={areaPath} fill="url(#adminAreaGrad)" />}
            {coords.length > 1 && (
              <path
                d={linePath}
                fill="none"
                stroke="#2563eb"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {coords.map((pt, i) => {
              const isSelected = activeIdx === i;
              const barH = Math.max(4, padT + plotH - pt.y);
              return (
                <g
                  key={pt.label + i}
                  onMouseEnter={() => setActiveIdx(i)}
                  onMouseLeave={() => setActiveIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={pt.x - 10}
                    y={pt.y}
                    width="20"
                    height={barH}
                    rx="8"
                    fill={isSelected ? '#2563eb' : '#93c5fd'}
                    opacity={isSelected ? 0.4 : 0.2}
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 6 : 4}
                    fill={isSelected ? '#1d4ed8' : '#2563eb'}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <text
                    x={pt.x}
                    y={h - 8}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px] font-medium"
                  >
                    {pt.shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}

export function HorizontalBarList({ title, subtitle, items = [] }) {
  const max = Math.max(...items.map((i) => Number(i.value) || 0), 1);

  return (
    <div className="min-w-0 overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
      <div className="mb-4">
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>

      {!items.length ? (
        <div className="flex h-44 items-center justify-center rounded-2xl bg-slate-50 text-sm text-slate-400">
          No items to display
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item, idx) => {
            const pct = Math.max(4, Math.round(((Number(item.value) || 0) / max) * 100));
            return (
              <div key={item.label + idx} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-slate-800 truncate pr-3">{item.label}</span>
                  <span className="text-xs font-bold text-slate-600 flex-shrink-0">
                    {item.rightText}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: PALETTE[idx % PALETTE.length],
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
