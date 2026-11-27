import React, { useState } from 'react';
import {
  AlertTriangle,
  ClipboardCheck,
  Coffee,
  FastForward,
  Mail,
  MapPin,
  Radio,
  StepForward,
  Tv,
  Users,
} from 'lucide-react';
import { getDailyBrief } from '../../core/narrative';
import { DAY_NAMES, canAdvanceDay, getStaffBriefing } from '../../core/simulation';
import type { GameState, MediaStance } from '../../core/types';

interface AgendaPanelProps {
  state: GameState;
  onResolveInbox: (messageId: string, choiceId: string) => void;
  onResolveMidweek: (choiceId: string) => void;
  onFieldAction: (action: 'sidak' | 'lobby' | 'overtime', provinceId?: string) => void;
  onSetMediaStance: (stance: MediaStance) => void;
  onOpenBroadcast: () => void;
  onSundayRecovery: (mode: 'family' | 'hobby' | 'sleep') => void;
  onAdvanceDay: () => void;
  onFastForward: () => void;
  onJumpTab: (tab: 'cabinet' | 'ideology' | 'map') => void;
}

export const AgendaPanel: React.FC<AgendaPanelProps> = ({
  state,
  onResolveInbox,
  onResolveMidweek,
  onFieldAction,
  onSetMediaStance,
  onOpenBroadcast,
  onSundayRecovery,
  onAdvanceDay,
  onFastForward,
  onJumpTab,
}) => {
  const [sidakProvId, setSidakProvId] = useState<string>(state.map.provinces[0]?.id ?? '');
  const [showBriefing, setShowBriefing] = useState<boolean>(false);
  const advanceCheck = canAdvanceDay(state);
  const briefing = getStaffBriefing(state);
  const dailyBrief = getDailyBrief(state);
  const isMonthlyBriefingWeek = state.week % 4 === 0 && state.day === 1;

  return (
    <div className="space-y-4">
      {/* Dynamic Economic Climate & Policy Context Banner */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/95 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${dailyBrief.climate.badgeClass}`}>
            Iklim Ekonomi: {dailyBrief.climate.label}
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            Inflasi {state.economy.inflation.toFixed(1)}% · GDP {state.economy.gdpGrowth.toFixed(1)}% · Kas {state.economy.treasury.toFixed(0)}M
          </span>
        </div>
        <p className="text-xs leading-relaxed text-slate-300">{dailyBrief.dayNarrative}</p>
        <div className="flex flex-wrap gap-1.5">
          {dailyBrief.policyTags.map((tag) => (
            <span
              key={tag}
              className="rounded border border-slate-700 bg-slate-950/80 px-2 py-0.5 text-[10px] text-slate-300"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Staff Assistant Monthly Briefing */}
      <div className="rounded-xl border border-sky-500/30 bg-sky-950/15 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
            <ClipboardCheck className="h-4 w-4" /> {briefing.headline}
          </div>
          <button
            type="button"
            onClick={() => setShowBriefing((v) => !v)}
            className="text-[11px] font-semibold text-sky-300 hover:underline"
          >
            {showBriefing || isMonthlyBriefingWeek ? 'Sembunyikan' : 'Lihat Analisis Staf'}
          </button>
        </div>
        {(showBriefing || isMonthlyBriefingWeek) && (
          <div className="mt-2.5 space-y-1.5 border-t border-sky-500/20 pt-2 text-xs">
            <div className="text-slate-200">
              <strong className="text-amber-300">Prioritas:</strong> {briefing.topRisk}
            </div>
            <div className="text-slate-300">
              <strong>Wilayah Terpanas:</strong> {briefing.hotProvince.name} (Unrest {briefing.hotProvince.unrest}%)
            </div>
            {briefing.weakestSlot && (
              <div className="text-rose-300">
                <strong>Sorotan Tim:</strong> {briefing.weakestSlot.ministerName} — {briefing.weakestSlot.issue}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onJumpTab('map')}
                className="rounded border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200"
              >
                Tinjau Peta Wilayah →
              </button>
              <button
                type="button"
                onClick={() => onJumpTab('cabinet')}
                className="rounded border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200"
              >
                Evaluasi Tim / Kabinet →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Current Day Header & Controls */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
            Minggu {state.week} · Hari {state.day}/7
          </div>
          <h3 className="text-base font-bold text-slate-100">{DAY_NAMES[state.day]}</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!advanceCheck.ok}
            onClick={onFastForward}
            title="Lewati hari biasa sampai keputusan wajib berikutnya"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <FastForward className="h-3.5 w-3.5" /> Skip ke Agenda Wajib
          </button>
          <button
            type="button"
            disabled={!advanceCheck.ok}
            onClick={onAdvanceDay}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <StepForward className="h-3.5 w-3.5" /> {state.day === 7 ? 'Tutup Minggu' : 'Hari Berikutnya'}
          </button>
        </div>
      </div>

      {!advanceCheck.ok && advanceCheck.reason && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{advanceCheck.reason}</span>
        </div>
      )}

      {state.lastWeeklySummary && state.day === 1 && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          {state.lastWeeklySummary}
        </div>
      )}

      {/* Live Action Reaction Banner ("Denyut Istana") */}
      {state.lastActionReaction && (
        <div
          className={`rounded-xl border px-3 py-2.5 text-xs ${
            state.lastActionReaction.tone === 'positive'
              ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-100'
              : state.lastActionReaction.tone === 'warning'
              ? 'border-amber-500/40 bg-amber-950/20 text-amber-100'
              : state.lastActionReaction.tone === 'crisis'
              ? 'border-rose-500/40 bg-rose-950/25 text-rose-100'
              : 'border-sky-500/35 bg-sky-950/20 text-sky-100'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider opacity-85">
            <span>{state.lastActionReaction.title}</span>
            <span>{state.lastActionReaction.speaker}</span>
          </div>
          <p className="mt-1 leading-relaxed">{state.lastActionReaction.text}</p>
        </div>
      )}

      {/* Optional Interactive Mid-Week Leadership Encounter (Tue/Wed/Fri) */}
      {state.midweekEvent && (state.day === 2 || state.day === 3 || state.day === 5) && (
        <div
          className={`rounded-xl border p-4 ${
            state.midweekEvent.resolved
              ? 'border-slate-800 bg-slate-900/40 opacity-70'
              : 'border-sky-500/40 bg-slate-900/95'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-sky-300">{state.midweekEvent.sender}</span>
            <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] uppercase text-slate-300">
              {state.midweekEvent.resolved ? 'Ditanggapi' : 'Dialog Pimpinan (Opsional)'}
            </span>
          </div>
          <h5 className="mt-1 font-bold text-slate-100">{state.midweekEvent.title}</h5>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">{state.midweekEvent.body}</p>
          {!state.midweekEvent.resolved && (
            <div className="mt-3 space-y-2">
              {state.midweekEvent.choices.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onResolveMidweek(c.id)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/80 p-2.5 text-left transition hover:border-sky-400 hover:bg-slate-800"
                >
                  <div className="text-xs font-semibold text-slate-100">{c.label}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{c.hint}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Day-Specific Action Card */}
      {state.day === 1 && (
        <div className="space-y-3">
          <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Mail className="h-3.5 w-3.5" /> Inbox Istana ({state.inbox.filter((m) => !m.resolved).length} Perlu Keputusan)
          </h4>
          {state.inbox.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-xl border p-4 ${
                msg.resolved
                  ? 'border-slate-800 bg-slate-900/40 opacity-60'
                  : 'border-amber-500/40 bg-slate-900/95'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-amber-300">{msg.sender}</span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] uppercase text-slate-300">
                  {msg.resolved ? 'Selesai' : msg.mandatory ? 'Wajib' : 'Info'}
                </span>
              </div>
              <h5 className="mt-1 font-bold text-slate-100">{msg.title}</h5>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">{msg.body}</p>
              {!msg.resolved && (
                <div className="mt-3 space-y-2">
                  {msg.choices.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onResolveInbox(msg.id, c.id)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950/80 p-2.5 text-left transition hover:border-amber-400 hover:bg-slate-800"
                    >
                      <div className="text-xs font-semibold text-slate-100">{c.label}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{c.hint}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {state.day === 2 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
          <h4 className="flex items-center gap-2 font-semibold text-slate-100">
            <Users className="h-4 w-4 text-sky-400" /> Agenda Selasa: Evaluasi Skuad Menteri
          </h4>
          <p className="mt-1 text-xs text-slate-400">
            Cek moral kabinet, lakukan rapat 1-on-1, *scouting* kandidat baru, atau *reshuffle* menteri bermasalah di tab Kabinet.
          </p>
          <button
            type="button"
            onClick={() => onJumpTab('cabinet')}
            className="mt-3 rounded-lg bg-sky-500/20 border border-sky-400/40 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/30"
          >
            Buka Ruang Rapat Kabinet →
          </button>
        </div>
      )}

      {state.day === 3 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
          <h4 className="font-semibold text-slate-100">Agenda Rabu: Arah Ideologi & National Focus Tree</h4>
          <p className="mt-1 text-xs text-slate-400">
            {state.activeFocus
              ? `Focus aktif sedang berjalan (${state.activeFocus.progressWeeks}/${state.activeFocus.totalWeeks} minggu). Kamu juga bisa atur pajak, subsidi, atau sensor di tab Ideologi.`
              : 'Belum ada National Focus aktif! Pilih node di Focus Tree sekarang agar pembangunan negara terus berjalan.'}
          </p>
          <button
            type="button"
            onClick={() => onJumpTab('ideology')}
            className="mt-3 rounded-lg bg-violet-500/20 border border-violet-400/40 px-3 py-2 text-xs font-semibold text-violet-300 hover:bg-violet-500/30"
          >
            Buka Kompas Ideologi & Focus Tree →
          </button>
        </div>
      )}

      {state.day === 4 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
          <div>
            <h4 className="flex items-center gap-2 font-semibold text-slate-100">
              <MapPin className="h-4 w-4 text-emerald-400" /> Agenda Kamis: Aksi Lapangan Presiden
            </h4>
            <p className="mt-1 text-xs text-slate-400">
              {state.dayActionDone
                ? 'Aksi lapangan hari Kamis sudah dilakukan.'
                : 'Pilih 1 agenda lapangan (menggunakan stamina Presiden):'}
            </p>
          </div>
          {!state.dayActionDone && (
            <div className="space-y-2">
              <div className="rounded-lg border border-slate-700 bg-slate-950/80 p-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-xs font-semibold text-emerald-300">Sidak Langsung ke Provinsi</div>
                    <div className="text-[11px] text-slate-400">
                      Unrest provinsi -15%, Dukungan +8%, Stamina -20
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Pilih provinsi sidak"
                      value={sidakProvId}
                      onChange={(e) => setSidakProvId(e.target.value)}
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                    >
                      {state.map.provinces.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (Unrest {p.unrest}%)
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onFieldAction('sidak', sidakProvId)}
                      className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      Berangkat
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onFieldAction('lobby')}
                className="w-full rounded-lg border border-slate-700 bg-slate-950/80 p-3 text-left hover:border-amber-400"
              >
                <div className="text-xs font-semibold text-amber-300">Lobi Tertutup Elit (Parlemen, Militer, Bisnis)</div>
                <div className="text-[11px] text-slate-400">Parlemen +8, Militer +5, Oligarki +5 · Stamina -15, Stres +10</div>
              </button>

              <button
                type="button"
                onClick={() => onFieldAction('overtime')}
                className="w-full rounded-lg border border-slate-700 bg-slate-950/80 p-3 text-left hover:border-sky-400"
              >
                <div className="text-xs font-semibold text-sky-300">Lembur Maraton di Istana</div>
                <div className="text-[11px] text-slate-400">Percepat progres Focus Tree +0.5 minggu · Stamina -22, Stres +14</div>
              </button>
            </div>
          )}
        </div>
      )}

      {state.day === 5 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
          <h4 className="flex items-center gap-2 font-semibold text-slate-100">
            <Radio className="h-4 w-4 text-rose-400" /> Agenda Jumat: Pilih Gaya Pidato Live Besok
          </h4>
          <p className="text-xs text-slate-400">
            Menyesuaikan gaya komunikasi dengan strategi media akan memberi bonus *Approval* saat Live Broadcast Sabtu.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'populist', label: 'Populis & Merakyat', desc: 'Cocok saat rakyat butuh empati & subsidi' },
                { id: 'technocrat', label: 'Teknokratis & Data', desc: 'Disukai investor & pasar ekonomi' },
                { id: 'firm', label: 'Tegas & Berwibawa', desc: 'Menguatkan dukungan militer & stabilitas' },
                { id: 'satire', label: 'Santai & Satir Meme', desc: 'Tinggi viralitas di media sosial netizen' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSetMediaStance(opt.id)}
                className={`rounded-xl border p-3 text-left transition ${
                  state.mediaStance === opt.id
                    ? 'border-rose-400 bg-rose-500/15'
                    : 'border-slate-800 bg-slate-950/70 hover:border-slate-600'
                }`}
              >
                <div className="text-xs font-bold text-slate-100">{opt.label}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {state.day === 6 && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/20 p-4">
          <h4 className="flex items-center gap-2 font-bold text-rose-300">
            <Tv className="h-4 w-4" /> LIVE BROADCAST & KONFERENSI PERS SABTU
          </h4>
          <p className="mt-1 text-xs text-slate-300">
            {state.broadcast?.completed
              ? `Siaran selesai! Approval ${state.broadcast.totalApprovalGain >= 0 ? '+' : ''}${state.broadcast.totalApprovalGain}%, Viral +${state.broadcast.totalViralGain}.`
              : 'Kamera sudah menyala di podium Istana dan netizen menunggu di kolom Live Chat!'}
          </p>
          {!state.broadcast?.completed && (
            <button
              type="button"
              onClick={onOpenBroadcast}
              className="mt-3 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-rose-500/20 hover:bg-rose-400"
            >
              Masuk Studio Live Broadcast →
            </button>
          )}
        </div>
      )}

      {state.day === 7 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
          <h4 className="flex items-center gap-2 font-semibold text-slate-100">
            <Coffee className="h-4 w-4 text-amber-300" /> Agenda Minggu: Istirahat & Kehidupan Pribadi
          </h4>
          {state.dayActionDone ? (
            <p className="text-xs text-emerald-300">
              Pemulihan Minggu selesai! Klik &ldquo;Tutup Minggu&rdquo; untuk melihat laporan APBN & perkembangan Focus Tree.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => onSundayRecovery('family')}
                className="rounded-xl border border-slate-700 bg-slate-950 p-3 text-left hover:border-amber-400"
              >
                <div className="text-xs font-bold text-amber-200">Makan Malam Keluarga</div>
                <div className="mt-1 text-[11px] text-slate-400">Stamina +25, Stres -32%, Pop +3</div>
              </button>
              <button
                type="button"
                onClick={() => onSundayRecovery('hobby')}
                className="rounded-xl border border-slate-700 bg-slate-950 p-3 text-left hover:border-amber-400"
              >
                <div className="text-xs font-bold text-sky-200">Hobi & Main Game Retro</div>
                <div className="mt-1 text-[11px] text-slate-400">Stamina +28, Stres -24%, Pop +2</div>
              </button>
              <button
                type="button"
                onClick={() => onSundayRecovery('sleep')}
                className="rounded-xl border border-slate-700 bg-slate-950 p-3 text-left hover:border-amber-400"
              >
                <div className="text-xs font-bold text-emerald-200">Tidur Penuh Seharian</div>
                <div className="mt-1 text-[11px] text-slate-400">Stamina +35, Stres -28%</div>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Activity Log */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Catatan Kenegaraan Terbaru
          </h4>
          <button
            type="button"
            onClick={() => onJumpTab('map')}
            className="text-[11px] text-amber-400 hover:underline"
          >
            Lihat Peta Wilayah →
          </button>
        </div>
        <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
          {state.logs.slice(0, 10).map((log) => (
            <div
              key={log.id}
              className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                log.type === 'crisis'
                  ? 'border-rose-500/30 bg-rose-950/30 text-rose-200'
                  : log.type === 'success'
                  ? 'border-emerald-500/30 bg-emerald-950/30 text-emerald-200'
                  : log.type === 'warning'
                  ? 'border-amber-500/30 bg-amber-950/30 text-amber-200'
                  : 'border-slate-800 bg-slate-950/60 text-slate-300'
              }`}
            >
              <span className="mr-1.5 font-mono text-[10px] text-slate-500">
                [W{log.week}·D{log.day}]
              </span>
              {log.text}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
