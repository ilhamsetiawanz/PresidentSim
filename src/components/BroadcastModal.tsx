import React from 'react';
import { MessageSquareQuote, Radio, X } from 'lucide-react';
import { getEconomicClimate } from '../core/narrative';
import type { GameState } from '../core/types';
import { AvatarPreview } from './AvatarPreview';

interface BroadcastModalProps {
  state: GameState;
  onSelectOption: (optionId: string) => void;
  onClose: () => void;
}

export const BroadcastModal: React.FC<BroadcastModalProps> = ({
  state,
  onSelectOption,
  onClose,
}) => {
  const session = state.broadcast;
  if (!session) return null;

  const q = session.questions[session.currentIndex];
  const climate = getEconomicClimate(state);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-rose-500/50 bg-slate-900 shadow-2xl">
        {/* Live Studio Banner */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-rose-950/40 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white animate-pulse">
              <Radio className="h-3 w-3" /> ON AIR
            </span>
            <span className="text-sm font-bold text-slate-100">
              Wawancara & Siaran Langsung — Minggu {state.week}
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${climate.badgeClass}`}>
              {climate.label}
            </span>
          </div>
          {session.completed && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="grid gap-4 p-4 sm:grid-cols-12">
          {/* Main Q&A Column */}
          <div className="space-y-3 sm:col-span-8">
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <AvatarPreview avatar={state.president.avatar} age={state.president.age} size={48} />
              <div>
                <div className="text-xs font-bold text-amber-300">{state.president.name}</div>
                <div className="text-[11px] text-slate-400">
                  Strategi: <span className="uppercase text-slate-200">{state.mediaStance}</span> · Stres {state.president.stress}% · Pajak {state.economy.taxRate} · Subsidi {state.economy.subsidyLevel}
                </div>
              </div>
            </div>

            {session.lastFeedback && (
              <div
                className={`rounded-xl border p-3 text-xs space-y-1 ${
                  session.lastFeedback.isBlunder
                    ? 'border-rose-500/50 bg-rose-950/30 text-rose-200'
                    : 'border-sky-500/30 bg-sky-950/25 text-sky-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  <span className="inline-flex items-center gap-1">
                    <MessageSquareQuote className="h-3.5 w-3.5" /> Reaksi Studio ({session.lastFeedback.outlet})
                  </span>
                  <span className="font-mono">
                    Approval {session.lastFeedback.approvalDelta >= 0 ? '+' : ''}
                    {session.lastFeedback.approvalDelta}% · Viral +{session.lastFeedback.viralDelta}
                  </span>
                </div>
                {session.lastFeedback.hostReaction && (
                  <p className="text-[11px] text-amber-100/95">{session.lastFeedback.hostReaction}</p>
                )}
                <p className="text-[11px] text-slate-300 italic">
                  Live Chat: &ldquo;{session.lastFeedback.netizenReply}&rdquo;
                </p>
              </div>
            )}

            {session.completed || !q ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-4 text-center space-y-2">
                <h4 className="text-base font-bold text-emerald-300">Siaran Langsung Selesai!</h4>
                <p className="text-xs text-slate-300">
                  Total perubahan Approval: {session.totalApprovalGain >= 0 ? '+' : ''}
                  {session.totalApprovalGain}% · Viralitas: +{session.totalViralGain}
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  Kembali ke Ruang Kerja →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-700 bg-slate-950/80 p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="text-[11px] font-semibold text-sky-400">
                      Pertanyaan {session.currentIndex + 1}/{session.questions.length} · {q.reporter} ({q.outlet})
                    </div>
                    {q.topicTag && (
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                        {q.topicTag}
                      </span>
                    )}
                  </div>
                  {q.contextNote && (
                    <div className="text-[10px] font-mono text-slate-400">Sorotan: {q.contextNote}</div>
                  )}
                  <p className="text-sm font-medium text-slate-100 leading-relaxed">
                    &ldquo;{q.question}&rdquo;
                  </p>
                </div>

                <div className="space-y-2">
                  {q.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectOption(opt.id)}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        opt.isBlunder
                          ? 'border-rose-500/50 bg-rose-950/30 hover:border-rose-400'
                          : 'border-slate-700 bg-slate-800/80 hover:border-amber-400'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-100">{opt.label}</div>
                      <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-slate-400">
                        <span className="uppercase text-amber-300">Gaya: {opt.tone}</span>
                        {opt.isBlunder && (
                          <span className="font-bold text-rose-400">BLUNDER AKIBAT STRES TINGGI!</span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Live Netizen Chat Sidebar */}
          <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-950/90 p-3 sm:col-span-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
              Live Chat Penonton
            </div>
            <div className="mt-2 flex-1 space-y-2 overflow-y-auto max-h-64 text-[11px]">
              {state.netizenFeed.slice(0, 6).map((post) => (
                <div key={post.id} className="rounded bg-slate-900/90 p-2">
                  <span className="font-bold text-sky-400">{post.handle}: </span>
                  <span className="text-slate-300">{post.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
