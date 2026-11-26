import React, { useState } from 'react';
import { Check, Handshake } from 'lucide-react';
import type { ParliamentParty } from '../core/types';

interface ParliamentHemicycleProps {
  parties: ParliamentParty[];
  politicalCapital: number;
  treasury: number;
  onLobbyParty: (partyId: string, method: 'capital' | 'treasury') => string | undefined;
}

/**
 * Interactive SVG semi-circle parliament chamber showing 100 seats across parties
 * and coalition lobbying controls.
 */
export const ParliamentHemicycle: React.FC<ParliamentHemicycleProps> = ({
  parties,
  politicalCapital,
  treasury,
  onLobbyParty,
}) => {
  const [error, setError] = useState<string | null>(null);
  const coalitionSeats = parties
    .filter((p) => p.inCoalition)
    .reduce((s, p) => s + p.seats, 0);

  // Arrange 100 seats in 4 concentric arcs (total 100 dots)
  const seatColors: string[] = [];
  const sortedForArc = [...parties].sort((a, b) => Number(b.inCoalition) - Number(a.inCoalition));
  for (const p of sortedForArc) {
    for (let i = 0; i < p.seats; i++) {
      seatColors.push(p.color);
    }
  }

  const rows = [16, 22, 28, 34]; // sums to 100
  const dots: Array<{ x: number; y: number; color: string }> = [];
  let cursor = 0;
  rows.forEach((count, rowIdx) => {
    const radius = 44 + rowIdx * 14;
    for (let i = 0; i < count; i++) {
      const angle = Math.PI - (i / (count - 1)) * Math.PI;
      dots.push({
        x: 110 + Math.cos(angle) * radius,
        y: 102 - Math.sin(angle) * radius,
        color: seatColors[cursor++] ?? '#64748b',
      });
    }
  });

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Komposisi Kursi Parlemen / DPRD (100 Kursi)
          </h4>
          <p className="text-[11px] text-slate-400">
            Butuh &ge; 50 kursi koalisi untuk meloloskan kebijakan di sistem Demokrasi.
          </p>
        </div>
        <div
          className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-bold ${
            coalitionSeats >= 50
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
          }`}
        >
          Koalisi: {coalitionSeats}/100 Kursi
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <svg viewBox="0 0 220 112" className="w-56 shrink-0">
          {dots.map((d, idx) => (
            <circle key={idx} cx={d.x} cy={d.y} r={3.2} fill={d.color} />
          ))}
          <text x="110" y="96" textAnchor="middle" fill="#e2e8f0" fontSize="14" fontWeight="bold">
            {coalitionSeats}%
          </text>
        </svg>

        <div className="flex-1 w-full space-y-1.5">
          {error && <div className="text-[11px] text-rose-400">{error}</div>}
          {parties.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-[11px]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                <span className="truncate font-semibold text-slate-200">
                  {p.shortName} ({p.seats})
                </span>
                {p.inCoalition ? (
                  <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                    <Check className="h-2.5 w-2.5" /> Koalisi
                  </span>
                ) : (
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                    Oposisi · Rel {p.relation}%
                  </span>
                )}
              </div>

              {!p.inCoalition && (
                <div className="flex gap-1">
                  <button
                    type="button"
                    disabled={politicalCapital < 8}
                    onClick={() => {
                      const err = onLobbyParty(p.id, 'capital');
                      setError(err ?? null);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-violet-300 hover:border-violet-400 disabled:opacity-40"
                  >
                    <Handshake className="h-2.5 w-2.5" /> Lobi (8 MP)
                  </button>
                  <button
                    type="button"
                    disabled={treasury < 10}
                    onClick={() => {
                      const err = onLobbyParty(p.id, 'treasury');
                      setError(err ?? null);
                    }}
                    className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-amber-300 hover:border-amber-400 disabled:opacity-40"
                  >
                    Deal (-10M)
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
