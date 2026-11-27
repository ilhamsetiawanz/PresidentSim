import React, { useEffect, useState } from 'react';
import {
  Activity,
  Briefcase,
  Calendar,
  Compass,
  Coins,
  Map as MapIcon,
  MessageCircle,
  TrendingUp,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { BroadcastModal } from './components/BroadcastModal';
import { CountrySetup } from './components/CountrySetup';
import { ElectionAndGameOverModal } from './components/ElectionAndGameOverModal';
import { PixelOfficeCanvas } from './components/PixelOfficeCanvas';
import { ProceduralMapView } from './components/ProceduralMapView';
import { AgendaPanel } from './components/panels/AgendaPanel';
import { CabinetPanel } from './components/panels/CabinetPanel';
import { CareerPanel } from './components/panels/CareerPanel';
import { IdeologyPanel } from './components/panels/IdeologyPanel';
import { SocialPanel } from './components/panels/SocialPanel';
import { isAudioMuted, playSfx, setAudioMuted } from './core/audio';
import { CAREER_TIER_META, IDEOLOGY_META } from './core/data';
import { getBreakingNewsTicker } from './core/narrative';
import { recordHallOfFameEntry } from './core/hallOfFame';
import { clearSavedGame, loadGameFromStorage, saveGameToStorage } from './core/save';
import {
  DAY_SHORT,
  advanceDay,
  answerBroadcastOption,
  answerDebateRound,
  appointMinister,
  appointRelativeToCabinet,
  buildProvinceProject,
  createNewGame,
  createShortClip,
  deployBuzzerOperation,
  enactPolicyChange,
  fastForwardToDecision,
  flexLifestyleOnSosmed,
  getAverageUnrest,
  getPromotionStatus,
  lobbyParliamentParty,
  manageMinisterAction,
  performDiplomacyAction,
  performFieldAction,
  performSundayRecovery,
  proposeAndVoteBill,
  repayDebt,
  reshuffleMinister,
  resolveElectionChoice,
  resolveInboxChoice,
  resolveMidweekChoice,
  scoutNewCandidates,
  setMediaStance,
  startFocusNode,
  startPromotionCampaign,
  takeLoan,
  upgradeLifestyle,
} from './core/simulation';
import type { CountrySetupInput, DayOfWeek, GameState } from './core/types';

type DashboardTab = 'agenda' | 'career' | 'map' | 'cabinet' | 'ideology' | 'social';

export function App() {
  const [savedSnapshot, setSavedSnapshot] = useState<GameState | null>(() => {
    const loaded = loadGameFromStorage();
    return loaded.state;
  });
  const [game, setGame] = useState<GameState | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>('agenda');
  const [selectedProvId, setSelectedProvId] = useState<string | null>(null);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => isAudioMuted());
  const [tickerIdx, setTickerIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTickerIdx((v) => v + 1);
    }, 6000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (game) {
      saveGameToStorage(game);
      if (game.gameOver) {
        recordHallOfFameEntry(game);
      }
    }
  }, [game]);

  useEffect(() => {
    if (game && game.day === 6 && game.broadcast && !game.broadcast.completed) {
      setBroadcastOpen(true);
      playSfx('broadcast');
    }
  }, [game?.week, game?.day, game?.broadcast?.completed]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setAudioMuted(next);
    if (!next) playSfx('click');
  };

  const handleStartNew = (input: CountrySetupInput) => {
    playSfx('gavel');
    const created = createNewGame(input);
    setGame(created);
    setSavedSnapshot(created);
    setSelectedProvId(created.homeProvinceId);
    setActiveTab('agenda');
  };

  const handleResumeSaved = () => {
    if (!savedSnapshot) return;
    playSfx('click');
    setGame(savedSnapshot);
    setSelectedProvId(savedSnapshot.homeProvinceId ?? savedSnapshot.map.provinces[0]?.id ?? null);
  };

  const handleResetGame = () => {
    playSfx('click');
    clearSavedGame();
    setSavedSnapshot(null);
    setGame(null);
    setBroadcastOpen(false);
  };

  if (!game) {
    return (
      <CountrySetup
        hasSavedGame={Boolean(savedSnapshot)}
        onResumeSaved={handleResumeSaved}
        onStartNew={handleStartNew}
      />
    );
  }

  const avgUnrest = getAverageUnrest(game);
  const ideoMeta = IDEOLOGY_META[game.ideology];
  const tierMeta = CAREER_TIER_META[game.careerTier];
  const promoStatus = getPromotionStatus(game);

  const tabs: Array<{ id: DashboardTab; label: string; icon: React.ReactNode; badge?: number }> = [
    {
      id: 'agenda',
      label: 'Agenda',
      icon: <Calendar className="h-4 w-4" />,
      badge: game.day === 1 ? game.inbox.filter((m) => m.mandatory && !m.resolved).length : 0,
    },
    {
      id: 'career',
      label: 'Karir',
      icon: <Briefcase className="h-4 w-4" />,
      badge: promoStatus.canAttempt ? 1 : 0,
    },
    { id: 'map', label: 'Peta', icon: <MapIcon className="h-4 w-4" /> },
    {
      id: 'cabinet',
      label: game.careerTier === 4 ? 'Kabinet' : 'Tim',
      icon: <Users className="h-4 w-4" />,
      badge: game.cabinet.filter((s) => s.minister === null).length,
    },
    { id: 'ideology', label: 'Ideologi', icon: <Compass className="h-4 w-4" /> },
    { id: 'social', label: 'Sosmed', icon: <MessageCircle className="h-4 w-4" /> },
  ];

  return (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      {/* Top Country, Career Tier, Year, Age & Audio Mute Bar */}
      <header className="safe-pt shrink-0 border-b border-slate-800 bg-slate-900/95 px-3 py-2">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-9 shrink-0 flex-col overflow-hidden rounded border border-slate-700">
              <div className="h-1/2" style={{ backgroundColor: game.flag.primaryColor }} />
              <div className="h-1/2" style={{ backgroundColor: game.flag.secondaryColor }} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-bold text-slate-100">{game.countryName}</span>
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 border border-amber-500/30">
                  {tierMeta.title}
                </span>
                <span className={`hidden md:inline-block rounded border px-1.5 py-0.5 text-[10px] ${ideoMeta.badgeBg}`}>
                  {ideoMeta.short}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {game.president.name} ({game.president.age} thn) · Thn {game.currentYear} · Mgg {game.weekOfYear}/52 ({DAY_SHORT[game.day]})
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono">
            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1">
              <Coins className="h-3.5 w-3.5 text-amber-400" />
              <span className={game.economy.treasury < 15 ? 'text-rose-400 font-bold' : 'text-amber-300'}>
                {game.economy.treasury.toFixed(0)}M
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-emerald-300">{game.economy.gdpGrowth}%</span>
            </div>
            <div className="hidden md:flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1">
              <span className="text-slate-400">MP:</span>
              <span className="text-violet-300">{game.president.politicalCapital}</span>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1">
              <Activity className="h-3.5 w-3.5 text-sky-400" />
              <span className={game.president.approval < 35 ? 'text-rose-400 font-bold' : 'text-sky-300'}>
                {game.president.approval}%
              </span>
            </div>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
              className="rounded-lg border border-slate-800 bg-slate-950 p-1.5 text-slate-300 hover:border-amber-400"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-slate-500" /> : <Volume2 className="h-3.5 w-3.5 text-amber-300" />}
            </button>
          </div>
        </div>
      </header>

      {/* Live Breaking News Ticker */}
      {(() => {
        const tickerItems = getBreakingNewsTicker(game);
        const currentHeadline = tickerItems[tickerIdx % tickerItems.length];
        return (
          <button
            type="button"
            onClick={() => setTickerIdx((v) => v + 1)}
            title="Klik untuk berita berikutnya"
            className="shrink-0 border-b border-slate-800/80 bg-slate-950 px-3 py-1 text-left transition hover:bg-slate-900/90"
          >
            <div className="mx-auto flex max-w-7xl items-center gap-2 text-[11px]">
              <span className="shrink-0 rounded bg-rose-600/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                LIVE NEWS
              </span>
              <span className="truncate text-slate-300">{currentHeadline}</span>
            </div>
          </button>
        );
      })()}

      {/* Main Split Workspace */}
      <main className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col gap-3 p-2.5 lg:grid lg:grid-cols-12 lg:p-4">
        <section className="flex shrink-0 flex-col gap-2.5 lg:col-span-5 lg:h-full">
          <div className="h-44 w-full sm:h-56 lg:h-72">
            <PixelOfficeCanvas
              avatar={game.president.avatar}
              age={game.president.age}
              flag={game.flag}
              day={game.day}
              stress={game.president.stress}
              approval={game.president.approval}
              avgUnrest={avgUnrest}
              officeTier={game.president.officeTier}
              isLiveBroadcast={game.day === 6 && !game.broadcast?.completed}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-900/90 p-2.5 text-xs">
            <div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span className="flex items-center gap-1">
                  <Zap className="h-3 w-3 text-emerald-400" /> Stamina
                </span>
                <span className="font-mono text-slate-200">
                  {game.president.stamina}/{game.president.maxStamina}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${Math.min(100, (game.president.stamina / game.president.maxStamina) * 100)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>Stres</span>
                <span
                  className={`font-mono ${
                    game.president.stress >= 80 ? 'text-rose-400 font-bold' : 'text-slate-200'
                  }`}
                >
                  {game.president.stress}%
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all ${
                    game.president.stress >= 80 ? 'bg-rose-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${game.president.stress}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>Unrest</span>
                <span
                  className={`font-mono ${
                    avgUnrest >= 70 ? 'text-rose-400 font-bold' : 'text-slate-200'
                  }`}
                >
                  {avgUnrest}%
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all ${
                    avgUnrest >= 70 ? 'bg-rose-500' : 'bg-sky-400'
                  }`}
                  style={{ width: `${avgUnrest}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 rounded-xl border border-slate-800 bg-slate-900/70 p-1.5">
            {([1, 2, 3, 4, 5, 6, 7] as DayOfWeek[]).map((d) => {
              const active = game.day === d;
              const passed = game.day > d;
              return (
                <div
                  key={d}
                  className={`rounded-lg py-1 text-center text-[10px] font-semibold transition ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : passed
                      ? 'bg-slate-800/80 text-slate-400'
                      : 'bg-slate-950/60 text-slate-500'
                  }`}
                >
                  {DAY_SHORT[d]}
                </div>
              );
            })}
          </div>
        </section>

        {/* Right/Bottom Dashboard Panel */}
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-800 bg-slate-900/60 lg:col-span-7">
          <div className="hidden shrink-0 gap-1 border-b border-slate-800 p-2 lg:flex">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playSfx('click');
                  setActiveTab(t.id);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  activeTab === t.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
                {t.badge ? (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] text-white">
                    {t.badge}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
            {activeTab === 'agenda' && (
              <AgendaPanel
                state={game}
                onResolveInbox={(msgId, chId) => {
                  playSfx('inbox');
                  setGame((g) => (g ? resolveInboxChoice(g, msgId, chId) : g));
                }}
                onResolveMidweek={(chId) => {
                  playSfx('inbox');
                  setGame((g) => (g ? resolveMidweekChoice(g, chId) : g));
                }}
                onFieldAction={(act, provId) => {
                  playSfx('success');
                  setGame((g) => (g ? performFieldAction(g, act, provId) : g));
                }}
                onSetMediaStance={(stance) => {
                  playSfx('click');
                  setGame((g) => (g ? setMediaStance(g, stance) : g));
                }}
                onOpenBroadcast={() => {
                  playSfx('broadcast');
                  setBroadcastOpen(true);
                }}
                onSundayRecovery={(mode) => {
                  playSfx('success');
                  setGame((g) => (g ? performSundayRecovery(g, mode) : g));
                }}
                onAdvanceDay={() => {
                  playSfx('click');
                  setGame((g) => (g ? advanceDay(g) : g));
                }}
                onFastForward={() => {
                  playSfx('click');
                  setGame((g) => (g ? fastForwardToDecision(g) : g));
                }}
                onJumpTab={(t) => {
                  playSfx('click');
                  setActiveTab(t);
                }}
              />
            )}

            {activeTab === 'career' && (
              <CareerPanel
                state={game}
                onStartPromotion={() => {
                  playSfx('gavel');
                  setGame((g) => (g ? startPromotionCampaign(g) : g));
                }}
                onTakeLoan={(amt) => {
                  playSfx('alert');
                  setGame((g) => (g ? takeLoan(g, amt) : g));
                }}
                onRepayDebt={(amt) => {
                  playSfx('success');
                  setGame((g) => (g ? repayDebt(g, amt) : g));
                }}
                onUpgradeLifestyle={() => {
                  if (!game) return undefined;
                  const res = upgradeLifestyle(game);
                  if (!res.blockedReason) {
                    playSfx('success');
                    setGame(res.state);
                  } else {
                    playSfx('alert');
                  }
                  return res.blockedReason;
                }}
                onFlexSosmed={() => {
                  playSfx('camera');
                  setGame((g) => (g ? flexLifestyleOnSosmed(g) : g));
                }}
                onDiplomacy={(actId) => {
                  if (!game) return undefined;
                  const res = performDiplomacyAction(game, actId);
                  if (!res.blockedReason) {
                    playSfx('success');
                    setGame(res.state);
                  } else {
                    playSfx('alert');
                  }
                  return res.blockedReason;
                }}
              />
            )}

            {activeTab === 'map' && (
              <ProceduralMapView
                map={game.map}
                selectedProvinceId={selectedProvId}
                homeProvinceId={game.homeProvinceId}
                careerTier={game.careerTier}
                onSelectProvince={(id) => {
                  playSfx('click');
                  setSelectedProvId(id);
                }}
                onBuildProject={(provId, projType) => {
                  if (!game) return undefined;
                  const res = buildProvinceProject(game, provId, projType);
                  if (!res.blockedReason) {
                    playSfx('success');
                    setGame(res.state);
                  } else {
                    playSfx('alert');
                  }
                  return res.blockedReason;
                }}
              />
            )}

            {activeTab === 'cabinet' && (
              <CabinetPanel
                state={game}
                onMinisterAction={(slotId, act) => {
                  playSfx('click');
                  setGame((g) => (g ? manageMinisterAction(g, slotId, act) : g));
                }}
                onReshuffle={(slotId) => {
                  playSfx('alert');
                  setGame((g) => (g ? reshuffleMinister(g, slotId) : g));
                }}
                onAppoint={(slotId, candId) => {
                  playSfx('gavel');
                  setGame((g) => (g ? appointMinister(g, slotId, candId) : g));
                }}
                onAppointRelative={(slotId) => {
                  playSfx('alert');
                  setGame((g) => (g ? appointRelativeToCabinet(g, slotId) : g));
                }}
                onScout={(origin) => {
                  playSfx('click');
                  setGame((g) => (g ? scoutNewCandidates(g, origin) : g));
                }}
              />
            )}

            {activeTab === 'ideology' && (
              <IdeologyPanel
                state={game}
                onStartFocus={(nodeId) => {
                  playSfx('success');
                  setGame((g) => (g ? startFocusNode(g, nodeId) : g));
                }}
                onLobbyParty={(partyId, method) => {
                  if (!game) return undefined;
                  const res = lobbyParliamentParty(game, partyId, method);
                  if (!res.blockedReason) {
                    playSfx('success');
                    setGame(res.state);
                  } else {
                    playSfx('alert');
                  }
                  return res.blockedReason;
                }}
                onProposeBill={(billId, bypass) => {
                  if (!game) return undefined;
                  const res = proposeAndVoteBill(game, billId, bypass);
                  if (!res.blockedReason) {
                    playSfx(res.voteResult?.passed ? 'gavel' : 'alert');
                    setGame(res.state);
                  } else {
                    playSfx('alert');
                  }
                  return res.blockedReason;
                }}
                onPolicyChange={(kind, val) => {
                  if (!game) return undefined;
                  const res = enactPolicyChange(game, kind, val);
                  if (!res.blockedReason) {
                    playSfx('gavel');
                    setGame(res.state);
                  } else {
                    playSfx('alert');
                  }
                  return res.blockedReason;
                }}
              />
            )}

            {activeTab === 'social' && (
              <SocialPanel
                state={game}
                onCreateShortClip={(angle) => {
                  if (!game) return undefined;
                  const res = createShortClip(game, angle);
                  if (!res.blockedReason) {
                    playSfx('camera');
                    setGame(res.state);
                  } else {
                    playSfx('alert');
                  }
                  return res.blockedReason;
                }}
                onDeployBuzzer={() => {
                  if (!game) return undefined;
                  const res = deployBuzzerOperation(game);
                  if (!res.blockedReason) {
                    playSfx(res.state.buzzerExposureCount > game.buzzerExposureCount ? 'alert' : 'click');
                    setGame(res.state);
                  } else {
                    playSfx('alert');
                  }
                  return res.blockedReason;
                }}
                onImportSave={(imported) => {
                  playSfx('success');
                  setGame(imported);
                  setSelectedProvId(imported.homeProvinceId ?? imported.map.provinces[0]?.id ?? null);
                  setActiveTab('agenda');
                }}
                onResetGame={handleResetGame}
              />
            )}
          </div>
        </section>
      </main>

      {/* Mobile Bottom Thumb Navigation */}
      <nav className="safe-pb shrink-0 border-t border-slate-800 bg-slate-900/95 px-1.5 pt-1.5 lg:hidden">
        <div className="grid grid-cols-6 gap-0.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                playSfx('click');
                setActiveTab(t.id);
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium ${
                activeTab === t.id ? 'bg-amber-500/20 text-amber-300 font-bold' : 'text-slate-400'
              }`}
            >
              {t.icon}
              <span className="truncate">{t.label}</span>
              {t.badge ? (
                <span className="absolute top-1 right-1.5 h-2 w-2 rounded-full bg-rose-500" />
              ) : null}
            </button>
          ))}
        </div>
      </nav>

      {/* Modals */}
      {broadcastOpen && game.broadcast && (
        <BroadcastModal
          state={game}
          onSelectOption={(optId) => {
            playSfx('camera');
            setGame((g) => (g ? answerBroadcastOption(g, optId) : g));
          }}
          onClose={() => {
            playSfx('click');
            setBroadcastOpen(false);
          }}
        />
      )}

      <ElectionAndGameOverModal
        state={game}
        onAnswerDebate={(optId) => {
          playSfx('camera');
          setGame((g) => (g ? answerDebateRound(g, optId) : g));
        }}
        onResolveElection={(choice, seats) => {
          playSfx('gavel');
          setGame((g) => (g ? resolveElectionChoice(g, choice, seats) : g));
        }}
        onRestart={handleResetGame}
      />
    </div>
  );
}

export default App;
