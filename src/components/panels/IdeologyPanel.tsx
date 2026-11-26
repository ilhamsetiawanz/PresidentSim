import React, { useState } from 'react';
import { CheckCircle2, FileText, Lock, ShieldAlert, Sparkles } from 'lucide-react';
import { FOCUS_TREE_NODES, IDEOLOGY_META, STRATEGIC_BILLS } from '../../core/data';
import type { BillId, FocusBranch, GameState } from '../../core/types';
import { ParliamentHemicycle } from '../ParliamentHemicycle';

interface IdeologyPanelProps {
  state: GameState;
  onStartFocus: (nodeId: string) => void;
  onLobbyParty: (partyId: string, method: 'capital' | 'treasury') => string | undefined;
  onProposeBill: (billId: BillId, bypassByDecree?: boolean) => string | undefined;
  onPolicyChange: (
    kind: 'tax' | 'subsidy' | 'censorship',
    value: string | boolean
  ) => string | undefined;
}

const BRANCH_LABELS: Record<FocusBranch, string> = {
  politics: 'Politik & Ideologi',
  economy: 'Ekonomi & Infrastruktur',
  security: 'Media & Keamanan',
};

export const IdeologyPanel: React.FC<IdeologyPanelProps> = ({
  state,
  onStartFocus,
  onLobbyParty,
  onProposeBill,
  onPolicyChange,
}) => {
  const [policyError, setPolicyError] = useState<string | null>(null);
  const [billError, setBillError] = useState<string | null>(null);
  const [branchTab, setBranchTab] = useState<FocusBranch>('politics');
  const ideoMeta = IDEOLOGY_META[state.ideology];
  const canDecree = state.ideology === 'authoritarian' || state.axis.authority >= 25;

  const handlePolicy = (kind: 'tax' | 'subsidy' | 'censorship', value: string | boolean) => {
    const err = onPolicyChange(kind, value);
    setPolicyError(err ?? null);
  };

  return (
    <div className="space-y-4">
      {/* Ideology Status & 2-Axis Compass */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Ideologi Pemerintahan Saat Ini
            </div>
            <h3 className="text-lg font-bold text-slate-100">{ideoMeta.label}</h3>
          </div>
          <span className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${ideoMeta.badgeBg}`}>
            {state.termLimitRemoved ? 'Tanpa Batas Periode' : `Pemilu Reguler: Minggu ${state.nextRegularElectionWeek}`}
          </span>
        </div>
        <p className="text-xs text-slate-300">{ideoMeta.description}</p>

        <div className="grid gap-3 sm:grid-cols-2 pt-1">
          <div className="rounded-lg bg-slate-950/70 p-2.5">
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>Kebebasan (-100)</span>
              <span className="font-mono text-slate-200">{state.axis.authority}</span>
              <span>Otoritas (+100)</span>
            </div>
            <div className="relative mt-1.5 h-2 rounded-full bg-slate-800">
              <div
                className="absolute top-0 h-2 w-3 -translate-x-1/2 rounded-full bg-amber-400"
                style={{ left: `${((state.axis.authority + 100) / 200) * 100}%` }}
              />
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 p-2.5">
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>Sosialis (-100)</span>
              <span className="font-mono text-slate-200">{state.axis.economy}</span>
              <span>Pasar (+100)</span>
            </div>
            <div className="relative mt-1.5 h-2 rounded-full bg-slate-800">
              <div
                className="absolute top-0 h-2 w-3 -translate-x-1/2 rounded-full bg-emerald-400"
                style={{ left: `${((state.axis.economy + 100) / 200) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Parliament Hemicycle (Seat Distribution & Coalition Lobbying) */}
      <ParliamentHemicycle
        parties={state.parliamentParties}
        politicalCapital={state.president.politicalCapital}
        treasury={state.economy.treasury}
        onLobbyParty={onLobbyParty}
      />

      {/* Strategic Legislative Bills Voting */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
        <h4 className="flex items-center gap-2 text-sm font-bold text-sky-300">
          <FileText className="h-4 w-4" /> Pengajuan & Voting RUU Parlemen
        </h4>
        {billError && <div className="text-xs text-rose-400">{billError}</div>}
        {state.lastBillVote && (
          <div
            className={`rounded-lg border p-2.5 text-xs ${
              state.lastBillVote.passed
                ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200'
                : 'border-rose-500/40 bg-rose-950/20 text-rose-200'
            }`}
          >
            <div className="font-bold">
              Hasil Terakhir: {state.lastBillVote.title} —{' '}
              {state.lastBillVote.passed
                ? state.lastBillVote.bypassedByDecree
                  ? 'DISAHKAN VIA DEKRIT'
                  : `LOLOS (${state.lastBillVote.yeaSeats} vs ${state.lastBillVote.naySeats})`
                : `DITOLAK (${state.lastBillVote.yeaSeats} vs ${state.lastBillVote.naySeats})`}
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5 text-[10px]">
              {state.lastBillVote.breakdown.map((b) => (
                <span
                  key={b.shortName}
                  className={`rounded px-1.5 py-0.5 ${
                    b.vote === 'yea' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {b.shortName} ({b.seats}): {b.vote === 'yea' ? 'Setuju' : 'Tolak'}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          {STRATEGIC_BILLS.map((bill) => {
            const enacted = state.enactedBillIds.includes(bill.id);
            const tierLocked = state.careerTier < bill.minTier;
            return (
              <div
                key={bill.id}
                className={`rounded-xl border p-3 text-xs ${
                  enacted
                    ? 'border-emerald-500/30 bg-emerald-950/15 opacity-75'
                    : 'border-slate-700 bg-slate-950/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-100">{bill.title}</span>
                  <span className="text-[10px] text-amber-300">
                    {enacted ? 'Sah' : `Min T${bill.minTier}`}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{bill.description}</p>
                {!enacted && (
                  <div className="mt-2 flex gap-1.5">
                    <button
                      type="button"
                      disabled={tierLocked}
                      onClick={() => setBillError(onProposeBill(bill.id, false) ?? null)}
                      className="flex-1 rounded-lg bg-sky-500/80 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-40"
                    >
                      {tierLocked ? `Butuh Tier ${bill.minTier}` : 'Ajukan Voting'}
                    </button>
                    {canDecree && !tierLocked && (
                      <button
                        type="button"
                        onClick={() => setBillError(onProposeBill(bill.id, true) ?? null)}
                        className="rounded-lg border border-rose-500/50 bg-rose-950/40 px-2.5 py-1.5 text-[10px] font-semibold text-rose-200 hover:bg-rose-900/60"
                      >
                        Dekrit
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4 Factions Balance of Power */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Keseimbangan Kekuatan (4 Faksi)
        </h4>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              { key: 'public', label: 'Rakyat / Netizen', warn: 'Demo Pemilu Darurat <= 25' },
              { key: 'parliament', label: 'Parlemen', warn: 'Impeachment <= 10 (Demokrasi)' },
              { key: 'military', label: 'Militer / Aparat', warn: 'Kudeta <= 10 (Tier 3-4)' },
              { key: 'oligarch', label: 'Oligarki / Bisnis', warn: 'Lesu jika < 25' },
            ] as const
          ).map((f) => {
            const val = state.factions[f.key];
            return (
              <div key={f.key} className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{f.label}</span>
                  <span
                    className={`font-mono font-bold ${
                      val <= 25 ? 'text-rose-400' : val >= 60 ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {val}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full ${
                      val <= 25 ? 'bg-rose-500' : val >= 60 ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                    style={{ width: `${val}%` }}
                  />
                </div>
                <div className="mt-1 text-[10px] text-slate-500">{f.warn}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Policy Controls */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Kebijakan Fiskal & Kontrol Media
        </h4>
        {policyError && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            <ShieldAlert className="h-4 w-4 shrink-0" /> {policyError}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <div>
            <div className="mb-1 text-slate-400">Tarif Pajak</div>
            <div className="flex gap-1">
              {(['low', 'balanced', 'high'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handlePolicy('tax', lvl)}
                  className={`flex-1 rounded-md border py-1.5 capitalize ${
                    state.economy.taxRate === lvl
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200 font-semibold'
                      : 'border-slate-700 bg-slate-950 text-slate-400'
                  }`}
                >
                  {lvl === 'low' ? 'Rendah' : lvl === 'balanced' ? 'Normal' : 'Tinggi'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 text-slate-400">Subsidi Rakyat</div>
            <div className="flex gap-1">
              {(['minimal', 'moderate', 'generous'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handlePolicy('subsidy', lvl)}
                  className={`flex-1 rounded-md border py-1.5 ${
                    state.economy.subsidyLevel === lvl
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 font-semibold'
                      : 'border-slate-700 bg-slate-950 text-slate-400'
                  }`}
                >
                  {lvl === 'minimal' ? 'Hemat' : lvl === 'moderate' ? 'Sedang' : 'Besar'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 text-slate-400">Sensor Sosmed (Otoriter)</div>
            <button
              type="button"
              onClick={() => handlePolicy('censorship', !state.economy.censorshipActive)}
              className={`w-full rounded-md border py-1.5 font-semibold ${
                state.economy.censorshipActive
                  ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                  : 'border-slate-700 bg-slate-950 text-slate-300'
              }`}
            >
              {state.economy.censorshipActive ? 'Sensor AKTIF (Klik Matikan)' : 'Pers Bebas (Klik Sensor)'}
            </button>
          </div>
        </div>
      </div>

      {/* National Focus Tree */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-2 text-sm font-bold text-amber-300">
            <Sparkles className="h-4 w-4" /> Pohon Fokus Nasional
          </h4>
          {state.activeFocus && (
            <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-0.5 text-xs text-sky-200">
              Berjalan: {FOCUS_TREE_NODES.find((n) => n.id === state.activeFocus?.nodeId)?.title} (
              {state.activeFocus.progressWeeks}/{state.activeFocus.totalWeeks} mgg)
            </span>
          )}
        </div>

        <div className="flex gap-1.5">
          {(['politics', 'economy', 'security'] as FocusBranch[]).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBranchTab(b)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                branchTab === b
                  ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                  : 'border-slate-800 bg-slate-950 text-slate-400'
              }`}
            >
              {BRANCH_LABELS[b]}
            </button>
          ))}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {FOCUS_TREE_NODES.filter((n) => n.branch === branchTab).map((node) => {
            const done = state.completedFocusIds.includes(node.id);
            const active = state.activeFocus?.nodeId === node.id;
            const tierOk = state.careerTier >= node.minTier;
            const unlocked = tierOk && node.prerequisites.every((p) => state.completedFocusIds.includes(p));
            const canStart = !done && !active && unlocked && !state.activeFocus;

            return (
              <div
                key={node.id}
                className={`rounded-xl border p-3 ${
                  done
                    ? 'border-emerald-500/40 bg-emerald-950/20'
                    : active
                    ? 'border-sky-400 bg-sky-950/30'
                    : unlocked
                    ? 'border-slate-700 bg-slate-950/80'
                    : 'border-slate-800/70 bg-slate-950/40 opacity-60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-bold text-slate-100">{node.title}</div>
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : !unlocked ? (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  ) : (
                    <span className="shrink-0 font-mono text-[10px] text-amber-300">
                      {node.durationWeeks} mgg
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{node.description}</p>
                {node.ideologyBias && (
                  <div className="mt-1.5 text-[10px] text-slate-300">
                    Arah: {IDEOLOGY_META[node.ideologyBias].label}
                  </div>
                )}
                {!done && !active && (
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={() => onStartFocus(node.id)}
                    className="mt-2.5 w-full rounded-lg bg-amber-500/90 py-1.5 text-[11px] font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    {!tierOk
                      ? `Butuh Jabatan Tier ${node.minTier}`
                      : !unlocked
                      ? 'Prasyarat Belum Selesai'
                      : state.activeFocus
                      ? 'Menunggu Focus Lain Selesai'
                      : 'Jalankan Focus Ini'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
