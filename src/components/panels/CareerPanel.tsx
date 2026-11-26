import React, { useState } from 'react';
import {
  ArrowUpCircle,
  Banknote,
  Camera,
  Flame,
  Globe,
  HeartPulse,
  History,
  Home,
  Lock,
  TrendingUp,
} from 'lucide-react';
import { BACKGROUND_META, CAREER_TIER_META, DIPLOMACY_ACTIONS, LIFESTYLE_META } from '../../core/data';
import { getAgeModifiers, getPromotionStatus, getTenureModifiers } from '../../core/simulation';
import type { DiplomacyActionId, GameState } from '../../core/types';
import { AvatarPreview } from '../AvatarPreview';
import { SparklineChart } from '../SparklineChart';

interface CareerPanelProps {
  state: GameState;
  onStartPromotion: () => void;
  onTakeLoan: (amount: number) => void;
  onRepayDebt: (amount: number) => void;
  onUpgradeLifestyle: () => string | undefined;
  onFlexSosmed: () => void;
  onDiplomacy: (actionId: DiplomacyActionId) => string | undefined;
}

export const CareerPanel: React.FC<CareerPanelProps> = ({
  state,
  onStartPromotion,
  onTakeLoan,
  onRepayDebt,
  onUpgradeLifestyle,
  onFlexSosmed,
  onDiplomacy,
}) => {
  const [lifeErr, setLifeErr] = useState<string | null>(null);
  const [dipErr, setDipErr] = useState<string | null>(null);

  const tierMeta = CAREER_TIER_META[state.careerTier];
  const ageMods = getAgeModifiers(state.president.age);
  const tenureMods = getTenureModifiers(state);
  const promo = getPromotionStatus(state);
  const lifeMeta = LIFESTYLE_META[state.president.lifestyleLevel];
  const nextLife = state.president.lifestyleLevel < 3 ? LIFESTYLE_META[(state.president.lifestyleLevel + 1) as 2 | 3] : null;

  return (
    <div className="space-y-4">
      {/* Politician Profile Header */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
        <div className="flex items-start gap-3.5">
          <AvatarPreview avatar={state.president.avatar} age={state.president.age} size={64} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-100">{state.president.name}</h3>
              <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300 border border-amber-500/30">
                Tier {state.careerTier}: {tierMeta.title}
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-300">
              Usia: <strong className="text-amber-300">{state.president.age} thn</strong> ({ageMods.label}) ·
              Latar: {BACKGROUND_META[state.president.background].label}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              Tahun {state.currentYear} (Mgg {state.weekOfYear}/52) · Menjabat di posisi ini: <strong>{state.tenureInCurrentTier} thn</strong> · Total karir: <strong>{state.totalYearsServed} thn</strong>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-emerald-300">
            <HeartPulse className="h-3 w-3" /> Kesehatan {state.president.health}%
          </span>
          <span className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-sky-300">
            Modal Politik: {state.president.politicalCapital}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 ${
              state.investigationHeat >= 65
                ? 'border-rose-500/50 bg-rose-950/30 text-rose-300'
                : 'border-slate-700 bg-slate-950 text-amber-300'
            }`}
          >
            <Flame className="h-3 w-3" /> Heat Investigasi: {state.investigationHeat}%
          </span>
          <span className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-emerald-300">
            Pengalaman: +{tenureMods.experienceBonus}
          </span>
          {tenureMods.honeymoonActive && (
            <span className="rounded-md border border-emerald-500/40 bg-emerald-950/30 px-2 py-1 text-emerald-300">
              Bulan Madu (Unrest -2/mgg)
            </span>
          )}
          {tenureMods.incumbentFatigue && (
            <span className="rounded-md border border-rose-500/40 bg-rose-950/30 px-2 py-1 text-rose-300">
              Kejenuhan Publik (5+ Thn)
            </span>
          )}
        </div>

        <div className="grid grid-cols-4 gap-2 rounded-lg bg-slate-950/70 p-2.5 text-center">
          <div>
            <div className="text-[10px] text-slate-400">KEPEMIMPINAN</div>
            <div className="font-mono text-sm font-bold text-amber-300">{state.president.skills.leadership}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">RETORIKA</div>
            <div className="font-mono text-sm font-bold text-sky-300">{state.president.skills.rhetoric}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">EKONOMI</div>
            <div className="font-mono text-sm font-bold text-emerald-300">{state.president.skills.economics}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">INTRIK</div>
            <div className="font-mono text-sm font-bold text-rose-300">{state.president.skills.intrigue}</div>
          </div>
        </div>
      </div>

      {/* Personal Wealth & Lifestyle (Life Sim) */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Home className="h-4 w-4" /> Kehidupan Pribadi & Gaya Hidup (Lv.{state.president.lifestyleLevel}/3)
          </h4>
          <span className="font-mono text-xs font-bold text-emerald-300">
            Saldo Pribadi: {state.president.personalWealth.toFixed(1)}M
          </span>
        </div>
        <p className="text-xs text-slate-300">
          <strong>{lifeMeta.label}</strong> — {lifeMeta.desc}
        </p>
        {lifeErr && <div className="text-xs text-rose-400">{lifeErr}</div>}
        <div className="flex flex-wrap gap-2">
          {nextLife && (
            <button
              type="button"
              onClick={() => setLifeErr(onUpgradeLifestyle() ?? null)}
              className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              Upgrade ke {nextLife.label} (-{nextLife.upgradeCost}M Pribadi)
            </button>
          )}
          <button
            type="button"
            onClick={onFlexSosmed}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-sky-300 hover:border-sky-400"
          >
            <Camera className="h-3.5 w-3.5" /> Bagikan Gaya Hidup di Sosmed
          </button>
        </div>
      </div>

      {/* Career Promotion Ladder */}
      <div className="rounded-xl border border-amber-500/40 bg-slate-900/90 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="flex items-center gap-2 text-sm font-bold text-amber-300">
            <ArrowUpCircle className="h-4 w-4" /> Tangga Karir & Promosi Jabatan
          </h4>
          {!promo.isTopTier && (
            <span className="text-xs font-semibold text-slate-200">
              Target: {promo.nextTitle}
            </span>
          )}
        </div>

        {promo.isTopTier ? (
          <p className="text-xs text-emerald-300">
            Anda sudah berada di puncak kekuasaan sebagai Presiden Republik! Pertahankan mandat selama mungkin dari pemilu, revolusi, kudeta, skandal, dan faktor usia.
          </p>
        ) : (
          <>
            {promo.reasons.length > 0 ? (
              <div className="space-y-1 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300">
                <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <Lock className="h-3.5 w-3.5 text-amber-400" /> Syarat Naik ke {promo.nextTitle}:
                </div>
                {promo.reasons.map((r) => (
                  <div key={r} className="text-[11px] text-rose-300">• {r}</div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-emerald-300">
                Semua syarat terpenuhi! Anda siap mendaftar kampanye pemilihan untuk naik menjadi {promo.nextTitle}.
              </p>
            )}
            <button
              type="button"
              disabled={!promo.canAttempt}
              onClick={onStartPromotion}
              className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
            >
              {promo.canAttempt
                ? `Daftar Kampanye ${promo.nextTitle} (-${tierMeta.requiredPoliticalCapital} Modal Politik) →`
                : 'Penuhi Syarat di Atas untuk Naik Jabatan'}
            </button>
          </>
        )}
      </div>

      {/* Weekly Trends */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-2.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Analitik Tren Mingguan ({state.historySnapshots.length} Minggu Terakhir)
        </h4>
        <div className="grid grid-cols-2 gap-2">
          <SparklineChart
            label="Approval"
            values={state.historySnapshots.map((s) => s.approval)}
            unit="%"
            strokeColor="#38bdf8"
            positiveIsGood
          />
          <SparklineChart
            label="Kas"
            values={state.historySnapshots.map((s) => s.treasury)}
            unit="M"
            strokeColor="#f59e0b"
            positiveIsGood
          />
          <SparklineChart
            label="Inflasi"
            values={state.historySnapshots.map((s) => s.inflation)}
            unit="%"
            strokeColor="#f43f5e"
            positiveIsGood={false}
          />
          <SparklineChart
            label="Unrest"
            values={state.historySnapshots.map((s) => s.unrest)}
            unit="%"
            strokeColor="#ef4444"
            positiveIsGood={false}
          />
        </div>
      </div>

      {/* Debt & Active Diplomacy */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-2.5">
          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <Banknote className="h-4 w-4 text-emerald-400" /> Obligasi & Utang ({tierMeta.jurisdictionLabel})
          </h4>
          <div className="flex justify-between text-xs">
            <span className="text-slate-400">Total Utang:</span>
            <span className={`font-mono font-bold ${state.economy.debt > 150 ? 'text-rose-400' : 'text-amber-300'}`}>
              {state.economy.debt.toFixed(1)}M (Bunga {state.economy.interestRate}%/thn)
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => onTakeLoan(25)}
              className="rounded-lg border border-slate-700 bg-slate-950 py-1.5 text-[11px] font-semibold text-amber-300 hover:border-amber-400"
            >
              Pinjam +25M
            </button>
            <button
              type="button"
              disabled={state.economy.debt <= 0 || state.economy.treasury < 25}
              onClick={() => onRepayDebt(25)}
              className="rounded-lg border border-slate-700 bg-slate-950 py-1.5 text-[11px] font-semibold text-emerald-300 hover:border-emerald-400 disabled:opacity-40"
            >
              Cicil -25M
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-2">
          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <Globe className="h-4 w-4 text-sky-400" /> Geopolitik & Diplomasi Aktif
          </h4>
          <div className="flex justify-between text-[11px]">
            <span className="text-sky-300">Barat {state.geopolitics.west}%</span>
            <span className="text-rose-300">Timur {state.geopolitics.east}%</span>
            <span className="text-emerald-300">Regional {state.geopolitics.regional}%</span>
          </div>
          {state.careerTier < 3 ? (
            <p className="text-[11px] text-slate-400">
              Misi diplomasi luar negeri terbuka mulai Tier 3 (Gubernur / Presiden).
            </p>
          ) : (
            <div className="space-y-1.5 pt-1">
              {dipErr && <div className="text-[11px] text-rose-400">{dipErr}</div>}
              {DIPLOMACY_ACTIONS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  disabled={state.diplomacyDoneThisWeek}
                  onClick={() => setDipErr(onDiplomacy(d.id) ?? null)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/80 p-2 text-left text-[11px] hover:border-sky-400 disabled:opacity-45"
                >
                  <div className="flex justify-between font-semibold text-slate-100">
                    <span>{d.title}</span>
                    <span className="text-[10px] text-amber-300">{d.costLabel}</span>
                  </div>
                  <div className="text-[10px] text-slate-400">{d.effectLabel}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Career History Timeline */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-2">
        <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
          <History className="h-3.5 w-3.5" /> Rekam Jejak Karir Politik
        </h4>
        <div className="space-y-1.5">
          {state.careerHistory.map((h, i) => (
            <div
              key={`${h.tier}-${i}`}
              className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
            >
              <div>
                <div className="font-semibold text-slate-100">{h.roleTitle}</div>
                <div className="text-[11px] text-slate-400">{h.jurisdictionName}</div>
              </div>
              <div className="text-right font-mono text-[11px]">
                <div className="text-amber-300">
                  {h.startYear} – {h.endYear ?? 'Sekarang'}
                </div>
                <div className="text-[10px] uppercase text-slate-500 flex items-center justify-end gap-1">
                  <TrendingUp className="h-2.5 w-2.5" /> {h.outcome}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
