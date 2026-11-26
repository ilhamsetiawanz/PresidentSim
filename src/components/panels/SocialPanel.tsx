import React, { useRef, useState } from 'react';
import { Bot, Download, Flame, Heart, MessageSquare, ShieldOff, Upload, Video } from 'lucide-react';
import { exportSaveJson, importSaveJson } from '../../core/save';
import type { GameState } from '../../core/types';

interface SocialPanelProps {
  state: GameState;
  onCreateShortClip: (angle: 'clarify' | 'aesthetic' | 'satire') => string | undefined;
  onDeployBuzzer: () => string | undefined;
  onImportSave: (newState: GameState) => void;
  onResetGame: () => void;
}

export const SocialPanel: React.FC<SocialPanelProps> = ({
  state,
  onCreateShortClip,
  onDeployBuzzer,
  onImportSave,
  onResetGame,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sosmedError, setSosmedError] = useState<string | null>(null);

  const handleExport = () => {
    const json = exportSaveJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.countryName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-w${state.week}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = importSaveJson(String(reader.result));
        onImportSave(imported);
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Gagal membaca file save.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
          <div className="text-[10px] uppercase text-slate-400">Popularitas Pribadi</div>
          <div className="font-mono text-base font-bold text-amber-300">
            {state.president.personalPopularity}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
          <div className="text-[10px] uppercase text-slate-400">Skor Viralitas</div>
          <div className="flex items-center gap-1 font-mono text-base font-bold text-rose-400">
            <Flame className="h-4 w-4" /> {state.totalViralScore}
          </div>
        </div>
        <div className="col-span-2 rounded-xl border border-slate-800 bg-slate-900/90 p-3 sm:col-span-1">
          <div className="text-[10px] uppercase text-slate-400">Status Pers</div>
          <div className="text-xs font-semibold text-slate-200">
            {state.economy.censorshipActive ? 'Disensor Istana' : 'Bebas & Riuh'}
          </div>
        </div>
      </div>

      {/* Modern Short-Video / Reels + Buzzer Ops */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="flex items-center gap-2 text-sm font-bold text-amber-300">
            <Video className="h-4 w-4" /> Studio Konten Pendek (FYP / Reels) & Operasi Narasi
          </h4>
        </div>

        {sosmedError && <div className="text-xs text-rose-400">{sosmedError}</div>}

        <div className="grid gap-2 sm:grid-cols-3">
          {(
            [
              { id: 'clarify', title: 'Klip Klarifikasi Data', hint: 'Approval +4%, Viral +12' },
              { id: 'aesthetic', title: 'POV Sidak Estetik', hint: 'Approval +3%, Viral +18' },
              { id: 'satire', title: 'Reels Satir & Meme', hint: 'Approval +2%, Viral +24' },
            ] as const
          ).map((clip) => (
            <button
              key={clip.id}
              type="button"
              disabled={state.weeklyClipCreated}
              onClick={() => setSosmedError(onCreateShortClip(clip.id) ?? null)}
              className="rounded-xl border border-slate-700 bg-slate-950/80 p-2.5 text-left text-xs transition hover:border-sky-400 disabled:opacity-45"
            >
              <div className="font-bold text-slate-100">{clip.title}</div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                {state.weeklyClipCreated ? 'Sudah upload minggu ini' : `${clip.hint} (Stamina -8)`}
              </div>
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-rose-500/30 bg-rose-950/15 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-rose-300">
              <Bot className="h-4 w-4" /> Sewa Tim Buzzer & Counter-Narasi (-12M)
            </div>
            <p className="text-[11px] text-slate-400">
              Turunkan Unrest -6% & balikkan tagar minggu ini. Risiko terbongkar media:{' '}
              {state.economy.censorshipActive ? '8%' : '24%'}.
            </p>
          </div>
          <button
            type="button"
            disabled={state.buzzerOpsActive}
            onClick={() => setSosmedError(onDeployBuzzer() ?? null)}
            className="shrink-0 rounded-lg bg-rose-500/80 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-40"
          >
            {state.buzzerOpsActive ? 'Aktif Minggu Ini' : 'Jalankan Operasi (-12M)'}
          </button>
        </div>
      </div>

      {/* Live Netizen Feed */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <MessageSquare className="h-4 w-4 text-sky-400" /> Linimasa Netizen {state.countryName}
          </h4>
          {state.economy.censorshipActive && (
            <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-2 py-0.5 text-[10px] text-rose-300">
              <ShieldOff className="h-3 w-3" /> Sensor Aktif
            </span>
          )}
        </div>

        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {state.netizenFeed.map((post) => (
            <div
              key={post.id}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-sky-300">{post.handle}</span>
                <span className="font-mono text-slate-500">
                  Mgg {post.week} · H{post.day}
                </span>
              </div>
              <p className="mt-1 text-slate-200 leading-relaxed">{post.text}</p>
              <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                <span className="inline-flex items-center gap-1 text-rose-400">
                  <Heart className="h-3 w-3" /> {post.likes.toLocaleString('id-ID')}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 ${
                    post.sentiment === 'positive'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : post.sentiment === 'negative'
                      ? 'bg-rose-500/15 text-rose-300'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {post.sentiment === 'positive'
                    ? 'Pro'
                    : post.sentiment === 'negative'
                    ? 'Kritis'
                    : 'Satir'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* PWA Save Management */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-2.5">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Penyimpanan Offline PWA & Cadangan
        </h4>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-200 hover:border-amber-400"
          >
            <Download className="h-3.5 w-3.5" /> Export Save (.json)
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-200 hover:border-sky-400"
          >
            <Upload className="h-3.5 w-3.5" /> Import Save
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Mulai negara baru dari awal? Progres aktif akan diganti.')) {
                onResetGame();
              }
            }}
            className="ml-auto rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-300 hover:bg-rose-900/50"
          >
            Negara Baru
          </button>
        </div>
      </div>
    </div>
  );
};
