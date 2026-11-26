import React, { useState } from 'react';
import { Award, Search, Target, UserMinus, UserPlus, AlertCircle } from 'lucide-react';
import { CAREER_TIER_META, IDEOLOGY_META } from '../../core/data';
import { getCabinetSynergy } from '../../core/simulation';
import type { GameState, MinisterOrigin } from '../../core/types';
import { AvatarPreview } from '../AvatarPreview';

interface CabinetPanelProps {
  state: GameState;
  onMinisterAction: (slotId: string, action: 'praise' | 'warn' | 'target') => void;
  onReshuffle: (slotId: string) => void;
  onAppoint: (slotId: string, candidateId: string) => void;
  onAppointRelative: (slotId: string) => void;
  onScout: (origin: MinisterOrigin) => void;
}

const attrColor = (v: number) =>
  v >= 16
    ? 'text-emerald-400 font-bold'
    : v >= 11
    ? 'text-sky-300 font-semibold'
    : v >= 7
    ? 'text-amber-300'
    : 'text-rose-400';

export const CabinetPanel: React.FC<CabinetPanelProps> = ({
  state,
  onMinisterAction,
  onReshuffle,
  onAppoint,
  onAppointRelative,
  onScout,
}) => {
  const [assigningSlotId, setAssigningSlotId] = useState<string | null>(null);
  const synergy = getCabinetSynergy(state.cabinet, state.ideology, state.careerTier);
  const tierMeta = CAREER_TIER_META[state.careerTier];

  return (
    <div className="space-y-4">
      {/* Cabinet Header Metrics */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5">
          <div className="text-[10px] uppercase text-slate-400">Kursi {tierMeta.staffTitle}</div>
          <div className="font-mono text-sm font-bold text-slate-100">
            {state.cabinet.length - synergy.vacantCount}/{state.cabinet.length} Terisi
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5">
          <div className="text-[10px] uppercase text-slate-400">Rata-rata Kinerja</div>
          <div className="font-mono text-sm font-bold text-emerald-400">
            {synergy.avgCompetence} / 20
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5">
          <div className="text-[10px] uppercase text-slate-400">Beban Gaji/Mgg</div>
          <div className="font-mono text-sm font-bold text-amber-300">
            -{synergy.salaryCost}M
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5">
          <div className="text-[10px] uppercase text-slate-400">Konflik / Kosong</div>
          <div
            className={`font-mono text-sm font-bold ${
              synergy.conflictPenalty > 0 ? 'text-rose-400' : 'text-sky-300'
            }`}
          >
            -{synergy.conflictPenalty} Eff
          </div>
        </div>
      </div>

      {/* Cabinet Roster Grid */}
      <div className="grid gap-3 md:grid-cols-2">
        {state.cabinet.map((slot) => {
          const m = slot.minister;
          if (!m) {
            return (
              <div
                key={slot.id}
                className="flex flex-col justify-between rounded-xl border border-dashed border-rose-500/50 bg-rose-950/15 p-3.5"
              >
                <div>
                  <div className="text-xs font-bold text-rose-300">{slot.title} — KOSONG</div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Sektor {slot.sectorLabel} mengalami penalti efisiensi -35% hingga menteri baru dilantik.
                  </p>
                </div>
                <div className="mt-3 flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAssigningSlotId(slot.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Lantik dari Bursa Kandidat
                  </button>
                  <button
                    type="button"
                    onClick={() => onAppointRelative(slot.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-900/40"
                  >
                    Angkat Kerabat (Dinasti · Loyal 19, Heat +12%)
                  </button>
                </div>
              </div>
            );
          }

          const ideoMeta = IDEOLOGY_META[m.ideology];
          return (
            <div
              key={slot.id}
              className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 space-y-3"
            >
              <div className="flex items-start gap-3">
                <AvatarPreview avatar={m.avatar} age={m.age} size={52} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[11px] font-medium text-amber-400">
                      {slot.title}
                    </span>
                    <span className={`rounded border px-1.5 py-0.5 text-[10px] ${ideoMeta.badgeBg}`}>
                      {ideoMeta.short}
                    </span>
                  </div>
                  <h4 className="truncate font-bold text-slate-100">
                    {m.name} <span className="text-xs font-normal text-slate-400">({m.age} thn)</span>
                  </h4>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                    <span className="capitalize">{m.origin}</span>
                    <span>·</span>
                    <span className="text-slate-300">{m.traits.join(', ')}</span>
                    {m.scandalExposed && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-300">
                        <AlertCircle className="h-2.5 w-2.5" /> Skandal
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* 5-Attribute Grid */}
              <div className="grid grid-cols-5 gap-1 rounded-lg bg-slate-950/70 p-2 text-center">
                <div>
                  <div className="text-[9px] text-slate-500">KOMP</div>
                  <div className={`font-mono text-xs ${attrColor(m.attributes.competence)}`}>
                    {m.attributes.competence}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-slate-500">LOYAL</div>
                  <div className={`font-mono text-xs ${attrColor(m.attributes.loyalty)}`}>
                    {m.attributes.loyalty}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-slate-500">KARIS</div>
                  <div className={`font-mono text-xs ${attrColor(m.attributes.charisma)}`}>
                    {m.attributes.charisma}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-slate-500">INTEG</div>
                  <div className={`font-mono text-xs ${attrColor(m.attributes.integrity)}`}>
                    {m.attributes.integrity}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-slate-500">NEGO</div>
                  <div className={`font-mono text-xs ${attrColor(m.attributes.negotiation)}`}>
                    {m.attributes.negotiation}
                  </div>
                </div>
              </div>

              {/* Morale Bar */}
              <div>
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Moral Kerja</span>
                  <span className="font-mono text-slate-200">{m.morale}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full ${
                      m.morale >= 65 ? 'bg-emerald-500' : m.morale >= 35 ? 'bg-amber-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${m.morale}%` }}
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onMinisterAction(slot.id, 'praise')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-emerald-300 hover:border-emerald-400"
                >
                  <Award className="h-3 w-3" /> Puji
                </button>
                <button
                  type="button"
                  onClick={() => onMinisterAction(slot.id, 'warn')}
                  className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-amber-300 hover:border-amber-400"
                >
                  Tegur
                </button>
                <button
                  type="button"
                  onClick={() => onMinisterAction(slot.id, 'target')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-sky-300 hover:border-sky-400"
                >
                  <Target className="h-3 w-3" /> KPI
                </button>
                <button
                  type="button"
                  onClick={() => onReshuffle(slot.id)}
                  className="ml-auto inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-950/40 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-900/60"
                >
                  <UserMinus className="h-3 w-3" /> Pecat
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Scouting Pool */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="flex items-center gap-2 text-sm font-bold text-amber-300">
              <Search className="h-4 w-4" /> Bursa & Scouting Calon Menteri
            </h4>
            <p className="text-[11px] text-slate-400">
              Cari kandidat baru (-5M kas negara) atau lantik langsung ke kursi yang kosong.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onScout('professional')}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] text-sky-300 hover:border-sky-400"
            >
              Scout Profesional (-5M)
            </button>
            <button
              type="button"
              onClick={() => onScout('coalition')}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] text-amber-300 hover:border-amber-400"
            >
              Scout Koalisi (-5M)
            </button>
            <button
              type="button"
              onClick={() => onScout('loyalist')}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] text-emerald-300 hover:border-emerald-400"
            >
              Scout Loyalis (-5M)
            </button>
          </div>
        </div>

        {assigningSlotId && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 flex items-center justify-between">
            <span>Pilih kandidat di bawah untuk dilantik ke kursi yang dipilih.</span>
            <button
              type="button"
              onClick={() => setAssigningSlotId(null)}
              className="underline text-amber-300"
            >
              Batal
            </button>
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          {state.candidatePool.map((cand) => {
            const emptySlot = state.cabinet.find((s) => s.minister === null);
            const targetSlotId = assigningSlotId ?? emptySlot?.id ?? null;

            return (
              <div
                key={cand.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarPreview avatar={cand.avatar} size={38} />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-100">{cand.name}</div>
                    <div className="text-[10px] text-slate-400 capitalize">
                      {cand.origin} · {IDEOLOGY_META[cand.ideology].short} · Komp {cand.attributes.competence} · Integ {cand.attributes.integrity}
                    </div>
                  </div>
                </div>
                {targetSlotId ? (
                  <button
                    type="button"
                    onClick={() => {
                      onAppoint(targetSlotId, cand.id);
                      setAssigningSlotId(null);
                    }}
                    className="shrink-0 rounded-md bg-emerald-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Lantik
                  </button>
                ) : (
                  <span className="shrink-0 text-[10px] text-slate-500">Kabinet Penuh</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
