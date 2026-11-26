import React, { useState } from 'react';
import {
  AlertOctagon,
  Award,
  Check,
  Copy,
  Mic,
  RotateCcw,
  ShieldAlert,
  Vote,
} from 'lucide-react';
import { CAREER_TIER_META, IDEOLOGY_META } from '../core/data';
import type { CabinetSizeOption, GameState } from '../core/types';
import { AvatarPreview } from './AvatarPreview';

interface ElectionAndGameOverModalProps {
  state: GameState;
  onAnswerDebate: (optionId: string) => void;
  onResolveElection: (choice: 'accept' | 'rig_or_refuse', cabinetSize?: CabinetSizeOption) => void;
  onRestart: () => void;
}

export const ElectionAndGameOverModal: React.FC<ElectionAndGameOverModalProps> = ({
  state,
  onAnswerDebate,
  onResolveElection,
  onRestart,
}) => {
  const [chosenSeats, setChosenSeats] = useState<CabinetSizeOption>(state.cabinetSize);
  const [debateMode, setDebateMode] = useState(false);
  const [copied, setCopied] = useState(false);

  if (state.gameOver) {
    const go = state.gameOver;
    const isGraceful =
      go.reason === 'election_lost' || go.reason === 'retired_or_deceased';

    const shareSummary = [
      `=== KARTU LEGACY PRESIDENT SIM ===`,
      `Negara: ${state.countryName} (Seed #${state.seed})`,
      `Pemimpin: ${state.president.name} (${go.finalAge} thn)`,
      `Julukan Sejarawan: "${go.epithet}"`,
      `Puncak Karir: ${CAREER_TIER_META[go.highestTier].title}`,
      `Bertahan: ${go.yearsServed} Thn (${go.weeksSurvived} Minggu)`,
      `Ideologi Akhir: ${IDEOLOGY_META[state.ideology].label}`,
      `Skor Viral: ${state.totalViralScore} · Approval: ${state.president.approval}%`,
      `Akhir: ${go.title}`,
    ].join('\n');

    const handleCopy = () => {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(shareSummary).catch(() => {});
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/90 p-4 backdrop-blur-md">
        <div
          className={`w-full max-w-lg rounded-2xl border p-5 shadow-2xl space-y-4 ${
            isGraceful ? 'border-sky-500/50 bg-slate-900' : 'border-rose-500/60 bg-slate-900'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`rounded-xl p-3 ${
                isGraceful ? 'bg-sky-500/20 text-sky-300' : 'bg-rose-500/20 text-rose-400'
              }`}
            >
              <AlertOctagon className="h-7 w-7" />
            </div>
            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-slate-400">
                ARSIP SEJARAH {state.countryName.toUpperCase()} · {state.currentYear}
              </div>
              <h2 className="text-xl font-extrabold text-slate-100">{go.title}</h2>
            </div>
          </div>

          {/* Shareable Legacy Card */}
          <div className="rounded-2xl border border-amber-500/40 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-4 space-y-3">
            <div className="flex items-center gap-3">
              <AvatarPreview avatar={state.president.avatar} age={go.finalAge} size={56} />
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                  <Award className="h-3 w-3" /> {go.epithet}
                </div>
                <h3 className="mt-1 truncate font-bold text-slate-100">
                  {state.president.name} · {CAREER_TIER_META[go.highestTier].title}
                </h3>
                <div className="font-mono text-[11px] text-slate-400">
                  Seed #{state.seed} · {IDEOLOGY_META[state.ideology].label}
                </div>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-slate-300">{go.summary}</p>

            <div className="grid grid-cols-4 gap-1.5 text-center">
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <div className="text-[10px] text-slate-400">Mengabdi</div>
                <div className="font-mono text-xs font-bold text-amber-300">
                  {go.yearsServed}t ({go.weeksSurvived}m)
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <div className="text-[10px] text-slate-400">Usia</div>
                <div className="font-mono text-xs font-bold text-emerald-300">{go.finalAge}th</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <div className="text-[10px] text-slate-400">Approval</div>
                <div className="font-mono text-xs font-bold text-sky-300">{state.president.approval}%</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <div className="text-[10px] text-slate-400">Viral</div>
                <div className="font-mono text-xs font-bold text-rose-300">{state.totalViralScore}</div>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-xs font-semibold text-slate-200 hover:border-amber-400"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Kartu Tersalin!' : 'Salin Kartu Legacy & Seed'}
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-3 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" /> Mulai Karir Baru
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state.election && !state.election.resolved) {
    const el = state.election;
    const isSnap = el.type === 'snap_protest';
    const isPromo = el.type === 'promotion_campaign';
    const ascendingToPresident = isPromo && el.targetTier === 4 && el.projectedVoteShare >= 50;
    const activeRound = el.debateRounds[el.debateRoundIndex];

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/90 p-4 backdrop-blur-md">
        <div className="w-full max-w-xl rounded-2xl border border-amber-500/60 bg-slate-900 p-5 shadow-2xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-500/20 p-3 text-amber-300">
              {isSnap ? <ShieldAlert className="h-6 w-6" /> : <Vote className="h-6 w-6" />}
            </div>
            <div>
              <div className="text-xs font-mono uppercase text-amber-400">
                {isPromo
                  ? 'KAMPANYE PROMOSI JABATAN'
                  : isSnap
                  ? 'PEMILU DARURAT (AKIBAT DEMO MASSA)'
                  : 'PEMILU REGULER'}
              </div>
              <h2 className="text-lg font-extrabold text-slate-100">
                Ujian Mandat {state.countryName} · {state.currentYear}
              </h2>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-300">{el.reason}</p>

          {/* Rival Candidate Card + Live Vote Projection */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3">
              <AvatarPreview avatar={el.rival.avatar} age={el.rival.age} size={46} />
              <div className="min-w-0">
                <div className="text-[10px] uppercase text-rose-400 font-bold">Kandidat Rival</div>
                <div className="truncate text-xs font-bold text-slate-100">
                  {el.rival.name} ({el.rival.age}th)
                </div>
                <div className="truncate text-[10px] text-slate-400">
                  {el.rival.partyName} · Celah: <span className="text-amber-300">{el.rival.weakness}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-center">
              <div className="text-[10px] uppercase text-slate-400">Survei Elektabilitas Anda</div>
              <div
                className={`font-mono text-2xl font-extrabold ${
                  el.projectedVoteShare >= 50 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {el.projectedVoteShare}%
              </div>
              <div className="text-[10px] text-slate-400">
                {el.projectedVoteShare >= 50 ? 'Unggul di atas 50%!' : 'Tertinggal — ikut Debat untuk naikkan suara!'}
              </div>
            </div>
          </div>

          {/* 3-Round Interactive Debate Mini-Game */}
          {debateMode && !el.debateCompleted && activeRound ? (
            <div className="rounded-xl border border-sky-500/40 bg-slate-950/90 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 font-bold text-sky-300">
                  <Mic className="h-3.5 w-3.5" /> Debat Ronde {activeRound.round}/3: {activeRound.topic}
                </span>
              </div>
              <p className="rounded-lg bg-slate-900 p-2.5 text-xs italic text-rose-200">
                {activeRound.rivalAttack}
              </p>
              {el.lastCrowdReaction && (
                <div className="rounded bg-emerald-950/40 px-2.5 py-1.5 text-[11px] text-emerald-300">
                  Reaksi Studio: {el.lastCrowdReaction}
                </div>
              )}
              <div className="space-y-1.5">
                {activeRound.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onAnswerDebate(opt.id)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2.5 text-left text-xs text-slate-100 hover:border-amber-400"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {el.debateCompleted && el.lastCrowdReaction && (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
                  <strong>Debat 3 Ronde Selesai!</strong> {el.lastCrowdReaction}
                </div>
              )}

              {!el.debateCompleted && (
                <button
                  type="button"
                  onClick={() => setDebateMode(true)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-400/50 bg-sky-500/15 px-4 py-2.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
                >
                  <Mic className="h-4 w-4" /> Ikuti Debat Live 3 Ronde Lawan {el.rival.name} (Dongkrak Suara!)
                </button>
              )}

              {ascendingToPresident && (
                <div className="rounded-xl border border-sky-500/40 bg-sky-950/20 p-3 text-xs space-y-2">
                  <div className="font-semibold text-sky-300">
                    Tentukan Formasi Kursi Kabinet Nasional Anda:
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {([4, 6, 8] as CabinetSizeOption[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setChosenSeats(sz)}
                        className={`rounded-lg border py-1.5 font-semibold ${
                          chosenSeats === sz
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 bg-slate-900 text-slate-300'
                        }`}
                      >
                        {sz} Kursi
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setDebateMode(false);
                    onResolveElection('accept', ascendingToPresident ? chosenSeats : undefined);
                  }}
                  className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  {isPromo
                    ? 'Gelarkan Pemungutan Suara Sekarang'
                    : 'Gelarkan Pemilu Secara Demokratis (Terima Apapun Hasilnya)'}
                </button>
                {!isPromo && (
                  <button
                    type="button"
                    onClick={() => {
                      setDebateMode(false);
                      onResolveElection('rig_or_refuse');
                    }}
                    className="w-full rounded-xl border border-rose-500/60 bg-rose-950/50 px-4 py-3 text-xs font-bold text-rose-200 hover:bg-rose-900/60"
                  >
                    Tolak Pemilu & Terbitkan Dekrit Darurat! (Risiko Tinggi Revolusi / Otoriter)
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return null;
};
