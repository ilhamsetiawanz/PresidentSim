import {
  BACKGROUND_META,
  CABINET_PORTFOLIOS,
  CAREER_TIER_META,
  computeLegacyEpithet,
  createParliamentParties,
  createRandomAvatar,
  FOCUS_TREE_NODES,
  generateMinister,
  generateRivalAndDebate,
  IDEOLOGY_META,
  LIFESTYLE_META,
  LOCAL_STAFF_PORTFOLIOS,
  PROVINCE_PROJECTS,
  STRATEGIC_BILLS,
} from './data';
import {
  buildBroadcastQuestions,
  buildMidweekEvent,
  buildWeeklyInbox,
  deriveHostReaction,
  generateDailyPulse,
} from './narrative';
import { generateProceduralMap } from './mapGen';
import { SeededRNG } from './rng';
import { SAVE_VERSION } from './save';
import type {
  BillId,
  BillVoteResult,
  CabinetSizeOption,
  CabinetSlot,
  CareerTier,
  CountrySetupInput,
  DayOfWeek,
  DiplomacyActionId,
  ElectionState,
  Factions,
  GameOverState,
  GameState,
  Geopolitics,
  IdeologyAxis,
  IdeologyId,
  InboxChoice,
  InboxMessage,
  LifestyleLevel,
  MediaStance,
  Minister,
  MinisterOrigin,
  NetizenPost,
  OfficeTier,
  ProvinceProjectType,
  WeeklyLogEntry,
} from './types';

export const DAY_NAMES: Record<DayOfWeek, string> = {
  1: 'Senin — Briefing & Inbox',
  2: 'Selasa — Manajemen Tim / Kabinet',
  3: 'Rabu — Ideologi & Focus Tree',
  4: 'Kamis — Sidak & Lapangan',
  5: 'Jumat — Strategi Media',
  6: 'Sabtu — Live Broadcast & Pers',
  7: 'Minggu — Pemulihan & Rekap',
};

export const DAY_SHORT: Record<DayOfWeek, string> = {
  1: 'Sen',
  2: 'Sel',
  3: 'Rab',
  4: 'Kam',
  5: 'Jum',
  6: 'Sab',
  7: 'Min',
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function getAgeModifiers(age: number): {
  label: string;
  maxStamina: number;
  stressMultiplier: number;
  viralMultiplier: number;
  negotiationBonus: number;
  elderRespect: number;
} {
  if (age < 35) {
    return {
      label: 'Muda & Enerjik',
      maxStamina: 110,
      stressMultiplier: 0.9,
      viralMultiplier: 1.25,
      negotiationBonus: 0,
      elderRespect: -5,
    };
  }
  if (age < 55) {
    return {
      label: 'Usia Prima',
      maxStamina: 100,
      stressMultiplier: 1.0,
      viralMultiplier: 1.0,
      negotiationBonus: 1,
      elderRespect: 2,
    };
  }
  if (age < 70) {
    return {
      label: 'Senior Berwibawa',
      maxStamina: 85,
      stressMultiplier: 1.25,
      viralMultiplier: 0.9,
      negotiationBonus: 3,
      elderRespect: 6,
    };
  }
  return {
    label: 'Sepuh (Rawan Kesehatan)',
    maxStamina: 70,
    stressMultiplier: 1.45,
    viralMultiplier: 0.85,
    negotiationBonus: 4,
    elderRespect: 8,
  };
}

export function getTenureModifiers(state: GameState): {
  experienceBonus: number;
  honeymoonActive: boolean;
  incumbentFatigue: boolean;
} {
  return {
    experienceBonus: Math.min(4, Math.floor(state.totalYearsServed / 2)),
    honeymoonActive: state.tenureInCurrentTier === 0,
    incumbentFatigue: state.tenureInCurrentTier >= 5 && state.ideology === 'reformist',
  };
}

export function getPromotionStatus(state: GameState): {
  canAttempt: boolean;
  isTopTier: boolean;
  nextTier: CareerTier | null;
  nextTitle: string;
  reasons: string[];
} {
  if (state.careerTier >= 4) {
    return {
      canAttempt: false,
      isTopTier: true,
      nextTier: null,
      nextTitle: 'Puncak Kekuasaan',
      reasons: [],
    };
  }

  const nextTier = (state.careerTier + 1) as CareerTier;
  const currMeta = CAREER_TIER_META[state.careerTier];
  const nextMeta = CAREER_TIER_META[nextTier];
  const reasons: string[] = [];

  if (state.president.age < nextMeta.minAgeForPromotion) {
    reasons.push(`Usia minimal ${nextMeta.minAgeForPromotion} thn (saat ini ${state.president.age} thn)`);
  }
  if (state.tenureInCurrentTier < currMeta.minTenureYears) {
    reasons.push(
      `Menjabat minimal ${currMeta.minTenureYears} thn di posisi ini (saat ini ${state.tenureInCurrentTier} thn)`
    );
  }
  if (state.president.politicalCapital < currMeta.requiredPoliticalCapital) {
    reasons.push(
      `Modal Politik minimal ${currMeta.requiredPoliticalCapital} (saat ini ${state.president.politicalCapital})`
    );
  }
  if (state.president.approval < currMeta.requiredApproval) {
    reasons.push(
      `Approval minimal ${currMeta.requiredApproval}% (saat ini ${state.president.approval}%)`
    );
  }

  return {
    canAttempt: reasons.length === 0 && !state.election && !state.gameOver,
    isTopTier: false,
    nextTier,
    nextTitle: nextMeta.title,
    reasons,
  };
}

export function deriveIdeologyFromAxis(axis: IdeologyAxis): IdeologyId {
  if (axis.authority >= 25) return 'authoritarian';
  if (axis.authority <= -20 && Math.abs(axis.economy) < 40) return 'reformist';
  if (axis.economy <= -25) return 'socialist';
  if (axis.economy >= 25) return 'technocrat';
  return 'reformist';
}

export function getAverageUnrest(state: GameState): number {
  if (state.careerTier <= 2) {
    const home = state.map.provinces.find((p) => p.id === state.homeProvinceId) ?? state.map.provinces[0];
    return home.unrest;
  }
  const total = state.map.provinces.reduce((sum, p) => sum + p.unrest, 0);
  return Math.round(total / Math.max(1, state.map.provinces.length));
}

export function getCabinetSynergy(
  cabinet: CabinetSlot[],
  presidentIdeology: IdeologyId,
  careerTier: CareerTier = 4
): {
  avgCompetence: number;
  conflictPenalty: number;
  vacantCount: number;
  salaryCost: number;
} {
  const filled = cabinet.filter((c) => c.minister !== null).map((c) => c.minister!);
  const vacantCount = cabinet.length - filled.length;
  if (filled.length === 0) {
    return { avgCompetence: 1, conflictPenalty: 25, vacantCount, salaryCost: 0 };
  }
  const avgCompetence =
    filled.reduce((s, m) => s + m.attributes.competence * (0.65 + (m.morale / 100) * 0.35), 0) /
    cabinet.length;

  let clashes = 0;
  for (const m of filled) {
    if (
      (presidentIdeology === 'reformist' && m.ideology === 'authoritarian') ||
      (presidentIdeology === 'authoritarian' && m.ideology === 'reformist') ||
      (presidentIdeology === 'socialist' && m.ideology === 'technocrat') ||
      (presidentIdeology === 'technocrat' && m.ideology === 'socialist')
    ) {
      clashes += 1;
    }
  }
  const perStaffCost = 0.6 + careerTier * 0.4;
  const salaryCost = Number((filled.length * perStaffCost).toFixed(1));
  return {
    avgCompetence: Number(avgCompetence.toFixed(1)),
    conflictPenalty: clashes * 4 + vacantCount * 6,
    vacantCount,
    salaryCost,
  };
}

function appendLog(
  logs: WeeklyLogEntry[],
  week: number,
  day: DayOfWeek,
  text: string,
  type: WeeklyLogEntry['type'] = 'info'
): WeeklyLogEntry[] {
  const entry: WeeklyLogEntry = {
    id: `log-${week}-${day}-${logs.length + 1}`,
    week,
    day,
    text,
    type,
  };
  return [entry, ...logs].slice(0, 45);
}

function appendPost(
  feed: NetizenPost[],
  week: number,
  day: DayOfWeek,
  handle: string,
  text: string,
  sentiment: NetizenPost['sentiment'],
  likes = 120
): NetizenPost[] {
  const post: NetizenPost = {
    id: `post-${week}-${day}-${feed.length + 1}-${Math.floor(Math.random() * 999)}`,
    handle,
    text,
    sentiment,
    likes,
    week,
    day,
  };
  return [post, ...feed].slice(0, 35);
}

function applyFactions(f: Factions, delta?: Partial<Factions>): Factions {
  if (!delta) return f;
  return {
    public: clamp(f.public + (delta.public ?? 0), 0, 100),
    parliament: clamp(f.parliament + (delta.parliament ?? 0), 0, 100),
    military: clamp(f.military + (delta.military ?? 0), 0, 100),
    oligarch: clamp(f.oligarch + (delta.oligarch ?? 0), 0, 100),
  };
}

function applyGeopolitics(g: Geopolitics, delta?: Partial<Geopolitics>): Geopolitics {
  if (!delta) return g;
  return {
    west: clamp(g.west + (delta.west ?? 0), 0, 100),
    east: clamp(g.east + (delta.east ?? 0), 0, 100),
    regional: clamp(g.regional + (delta.regional ?? 0), 0, 100),
  };
}

function buildStaffForTier(
  tier: CareerTier,
  cabinetSize: CabinetSizeOption,
  rng: SeededRNG
): CabinetSlot[] {
  const portfolios =
    tier === 4 ? CABINET_PORTFOLIOS[cabinetSize] : LOCAL_STAFF_PORTFOLIOS[tier];

  return portfolios.map((p, idx) => {
    const origin: MinisterOrigin =
      idx % 3 === 0 ? 'coalition' : idx % 3 === 1 ? 'professional' : 'loyalist';
    return {
      id: p.id,
      title: p.title,
      sectorLabel: p.sectorLabel,
      minister: generateMinister(rng.fork(`cab-${tier}-${idx}`), origin, `min-t${tier}-${idx}`),
    };
  });
}

export function createNewGame(input: CountrySetupInput): GameState {
  const rng = new SeededRNG(input.mapSeed);
  const map = generateProceduralMap(input.mapSeed, 7);
  const meta = IDEOLOGY_META[input.startingIdeology];
  const bgMeta = BACKGROUND_META[input.background];
  const tierMeta = CAREER_TIER_META[input.startingTier];
  const ageMods = getAgeModifiers(input.startingAge);

  const homeProvince =
    map.provinces[clamp(input.startingProvinceIndex, 0, map.provinces.length - 1)] ??
    map.provinces[0];

  const cabinet = buildStaffForTier(input.startingTier, input.cabinetSize, rng);
  const candidatePool: Minister[] = [
    generateMinister(rng.fork('pool-0'), 'professional', 'cand'),
    generateMinister(rng.fork('pool-1'), 'coalition', 'cand'),
    generateMinister(rng.fork('pool-2'), 'loyalist', 'cand'),
    generateMinister(rng.fork('pool-3'), 'professional', 'cand'),
  ];

  const initialFactions: Factions = {
    public: clamp(
      (input.startingIdeology === 'socialist' ? 60 : 54) + bgMeta.factionMods.public,
      15,
      90
    ),
    parliament: clamp(
      (input.startingIdeology === 'reformist' ? 58 : 52) +
        bgMeta.factionMods.parliament +
        ageMods.elderRespect,
      15,
      90
    ),
    military: clamp(
      (input.startingIdeology === 'authoritarian' ? 62 : 50) +
        bgMeta.factionMods.military +
        ageMods.elderRespect,
      15,
      90
    ),
    oligarch: clamp(
      (input.startingIdeology === 'technocrat' ? 62 : 50) + bgMeta.factionMods.oligarch,
      15,
      90
    ),
  };

  const baseTreasuryRaw =
    input.startingTier === 4
      ? (input.cabinetSize === 4 ? 120 : input.cabinetSize === 6 ? 105 : 95) + bgMeta.treasuryBonus
      : tierMeta.baseTreasury + Math.round(bgMeta.treasuryBonus * 0.5);

  const scenario = input.scenario ?? 'normal';
  const baseTreasury =
    scenario === 'inflation_crisis'
      ? Math.round(baseTreasuryRaw * 0.7)
      : scenario === 'corrupt_legacy'
      ? baseTreasuryRaw + 20
      : baseTreasuryRaw;
  const startingInflation = scenario === 'inflation_crisis' ? 11.2 : 3.4;
  const startingHeat = scenario === 'corrupt_legacy' ? 45 : 8;

  if (scenario === 'inflation_crisis') {
    for (const p of map.provinces) {
      p.unrest = clamp(p.unrest + 12, 0, 100);
    }
  }
  if (scenario === 'corrupt_legacy') {
    initialFactions.public = clamp(initialFactions.public + 8, 15, 95);
    for (const s of cabinet) {
      if (s.minister && s.minister.attributes.integrity > 7) {
        s.minister.attributes.integrity = 6;
      }
    }
  }

  const baseState: GameState = {
    version: SAVE_VERSION,
    countryName: input.countryName.trim() || 'Republik Nusantara Baru',
    flag: input.flag,
    seed: input.mapSeed,
    scenario,
    week: 1,
    weekOfYear: 1,
    currentYear: input.startingYear || 2026,
    totalYearsServed: 0,
    tenureInCurrentTier: 0,
    careerTier: input.startingTier,
    homeProvinceId: homeProvince.id,
    day: 1,
    dayActionDone: false,
    weeklyClipCreated: false,
    buzzerOpsActive: false,
    buzzerExposureCount: 0,
    diplomacyDoneThisWeek: false,
    investigationHeat: startingHeat,
    termLimitRemoved: false,
    enactedBillIds: [],
    lastBillVote: null,
    president: {
      name: input.presidentName.trim() || 'Arya Wijaya',
      age: input.startingAge,
      startingAge: input.startingAge,
      background: input.background,
      stamina: ageMods.maxStamina,
      maxStamina: ageMods.maxStamina,
      stress: 15,
      health: clamp(100 - Math.max(0, input.startingAge - 45), 65, 100),
      charisma: 55 + Math.round(bgMeta.skills.rhetoric / 2),
      approval: 56,
      personalPopularity: input.background === 'activist' ? 62 : 50,
      politicalCapital: 12 + bgMeta.pcBonus + (scenario === 'inflation_crisis' ? 15 : 0),
      personalWealth: input.background === 'tycoon' ? 45 : 18,
      lifestyleLevel: 1,
      dynastyCount: 0,
      skills: { ...bgMeta.skills },
      officeTier: input.startingTier as OfficeTier,
      avatar: input.avatar,
    },
    ideology: input.startingIdeology,
    axis: { ...meta.initialAxis },
    factions: initialFactions,
    parliamentParties: createParliamentParties(input.startingIdeology),
    geopolitics: {
      west: input.startingIdeology === 'reformist' ? 64 : input.startingIdeology === 'authoritarian' ? 40 : 52,
      east: input.startingIdeology === 'socialist' ? 62 : 50,
      regional: 58,
    },
    economy: {
      treasury: baseTreasury,
      debt: 0,
      interestRate: 5.0,
      gdpGrowth: input.startingIdeology === 'technocrat' ? 4.8 : 3.9,
      inflation: startingInflation,
      taxRate: 'balanced',
      subsidyLevel: input.startingIdeology === 'socialist' ? 'generous' : 'moderate',
      censorshipActive: false,
    },
    cabinetSize: input.cabinetSize,
    cabinet,
    candidatePool,
    map,
    completedFocusIds: [],
    activeFocus: null,
    inbox: [],
    mediaStance: 'populist',
    broadcast: null,
    netizenFeed: [
      {
        id: 'init-post-1',
        handle: '@warga_net62',
        sentiment: 'satire',
        text: `Selamat menjabat sebagai ${tierMeta.title} di ${input.startingTier === 4 ? input.countryName : homeProvince.name}, ${input.presidentName || 'Pak/Bu'} (Usia ${input.startingAge} thn)!`,
        likes: 980,
        week: 1,
        day: 1,
      },
    ],
    logs: [
      {
        id: 'log-init',
        week: 1,
        day: 1,
        text: `Tahun ${input.startingYear || 2026}: ${input.presidentName || 'Arya'} (${input.startingAge} thn, ${bgMeta.label}) memulai karir sebagai ${tierMeta.title} di ${homeProvince.name}.`,
        type: 'success',
      },
    ],
    historySnapshots: [
      {
        week: 1,
        approval: 56,
        treasury: baseTreasury,
        inflation: 3.4,
        unrest: Math.round(
          map.provinces.reduce((s, p) => s + p.unrest, 0) / Math.max(1, map.provinces.length)
        ),
        debt: 0,
      },
    ],
    careerHistory: [
      {
        tier: input.startingTier,
        roleTitle: tierMeta.title,
        jurisdictionName: input.startingTier === 4 ? input.countryName : homeProvince.name,
        startYear: input.startingYear || 2026,
        endYear: null,
        outcome: 'active',
      },
    ],
    nextRegularElectionWeek: 52,
    election: null,
    gameOver: null,
    highStressWeeks: 0,
    totalViralScore: 0,
    lastWeeklySummary: null,
    recentStoryIds: [],
    recentBroadcastIds: [],
    storyFlags: [],
    midweekEvent: null,
    lastActionReaction: {
      title: 'Hari Pertama Menjabat',
      speaker: `Sekretariat ${tierMeta.title}`,
      text: `Selamat datang, ${input.presidentName || 'Arya'}. Berkas perdana sudah menanti di meja Inbox Senin.`,
      tone: 'info',
    },
  };

  baseState.inbox = buildWeeklyInbox(baseState, rng.fork('week-1-inbox'));
  baseState.recentStoryIds = baseState.inbox
    .map((m) => m.templateId)
    .filter((id): id is string => Boolean(id));
  return baseState;
}

export function canAdvanceDay(state: GameState): { ok: boolean; reason?: string } {
  if (state.gameOver) return { ok: false, reason: 'Permainan sudah berakhir.' };
  if (state.election && !state.election.resolved) {
    return { ok: false, reason: 'Selesaikan Pemilu / Kampanye Promosi terlebih dahulu!' };
  }
  if (state.day === 1 && state.inbox.some((m) => m.mandatory && !m.resolved)) {
    return { ok: false, reason: 'Selesaikan pesan Inbox wajib hari Senin dulu.' };
  }
  if (state.day === 6 && (!state.broadcast || !state.broadcast.completed)) {
    return { ok: false, reason: 'Selesaikan sesi Live Broadcast & Konferensi Pers hari Sabtu!' };
  }
  return { ok: true };
}

function pushStoryFlag(flags: string[] | undefined, flag: string): string[] {
  const existing = flags ?? [];
  return [...existing.filter((f) => f !== flag), flag].slice(-8);
}

function applyMessageChoice(
  state: GameState,
  msg: InboxMessage,
  choice: InboxChoice
): GameState {
  const ef = choice.effects;
  const ageMods = getAgeModifiers(state.president.age);
  const newAxis: IdeologyAxis = {
    authority: clamp(state.axis.authority + (ef.authority ?? 0), -100, 100),
    economy: clamp(state.axis.economy + (ef.economy ?? 0), -100, 100),
  };

  const provinces = state.map.provinces.map((p) => {
    if (ef.targetProvinceId && p.id === ef.targetProvinceId) {
      return {
        ...p,
        unrest: clamp(p.unrest + (ef.provinceUnrest ?? 0), 0, 100),
        support: clamp(p.support + (ef.provinceSupport ?? 0), 0, 100),
      };
    }
    if (ef.unrestAll) {
      return { ...p, unrest: clamp(p.unrest + ef.unrestAll, 0, 100) };
    }
    return p;
  });

  const cabinet = ef.cabinetMorale
    ? state.cabinet.map((slot) =>
        slot.minister
          ? {
              ...slot,
              minister: { ...slot.minister, morale: clamp(slot.minister.morale + ef.cabinetMorale!, 0, 100) },
            }
          : slot
      )
    : state.cabinet;

  const stressGain = ef.stress ? Math.round(ef.stress * ageMods.stressMultiplier) : 0;
  const isCoverUp = choice.id === 'cover-up' || choice.id === 'wink-deal';
  const isAudit = choice.id === 'audit-open';
  const heatDelta = isCoverUp ? 18 : isAudit ? -14 : 0;

  let nextFlags = state.storyFlags ?? [];
  if (isCoverUp) nextFlags = pushStoryFlag(nextFlags, 'coverup_done');
  if (isAudit) nextFlags = pushStoryFlag(nextFlags, 'audit_done');
  if (choice.id === 'sincere-apology') {
    nextFlags = nextFlags.filter((f) => f !== 'blunder_done');
  }

  return {
    ...state,
    storyFlags: nextFlags,
    investigationHeat: clamp(state.investigationHeat + heatDelta, 0, 100),
    axis: newAxis,
    ideology: deriveIdeologyFromAxis(newAxis),
    economy: {
      ...state.economy,
      treasury: Math.round((state.economy.treasury + (ef.treasury ?? 0)) * 10) / 10,
      debt: Math.max(0, state.economy.debt + (ef.debt ?? 0)),
    },
    president: {
      ...state.president,
      approval: clamp(state.president.approval + (ef.approval ?? 0), 0, 100),
      stamina: clamp(state.president.stamina + (ef.stamina ?? 0), 0, state.president.maxStamina),
      stress: clamp(state.president.stress + stressGain, 0, 100),
      health: clamp(state.president.health + (ef.health ?? 0), 0, 100),
      politicalCapital: Math.max(0, state.president.politicalCapital + (ef.politicalCapital ?? 0)),
    },
    factions: applyFactions(state.factions, ef.factions),
    cabinet,
    map: { ...state.map, provinces },
    logs: appendLog(state.logs, state.week, state.day, ef.logText, 'info'),
    netizenFeed: appendPost(
      state.netizenFeed,
      state.week,
      state.day,
      '@netizen_berisik',
      ef.netizenReaction,
      (ef.approval ?? 0) >= 0 ? 'positive' : 'satire',
      380 + state.week * 25
    ),
    lastActionReaction: {
      title: msg.title,
      speaker: msg.sender,
      text: `${ef.logText} · Warganet: "${ef.netizenReaction}"`,
      tone: (ef.approval ?? 0) >= 0 ? 'positive' : 'warning',
    },
  };
}

export function resolveInboxChoice(state: GameState, messageId: string, choiceId: string): GameState {
  const msg = state.inbox.find((m) => m.id === messageId);
  if (!msg || msg.resolved) return state;
  const choice = msg.choices.find((c) => c.id === choiceId);
  if (!choice) return state;

  const updated = applyMessageChoice(state, msg, choice);
  return evaluateTriggers({
    ...updated,
    inbox: updated.inbox.map((m) => (m.id === messageId ? { ...m, resolved: true } : m)),
  });
}

export function resolveMidweekChoice(state: GameState, choiceId: string): GameState {
  const msg = state.midweekEvent;
  if (!msg || msg.resolved) return state;
  const choice = msg.choices.find((c) => c.id === choiceId);
  if (!choice) return state;

  const updated = applyMessageChoice(state, msg, choice);
  return evaluateTriggers({
    ...updated,
    midweekEvent: { ...msg, resolved: true },
  });
}

export function manageMinisterAction(
  state: GameState,
  slotId: string,
  action: 'praise' | 'warn' | 'target'
): GameState {
  if (state.dayActionDone && state.day === 2) return state;
  const slot = state.cabinet.find((s) => s.id === slotId);
  if (!slot || !slot.minister) return state;

  const m = slot.minister;
  let moraleDelta = 0;
  let loyaltyDelta = 0;
  let targetActive = m.targetActive;
  let logText = '';

  if (action === 'praise') {
    moraleDelta = 12;
    loyaltyDelta = 1;
    logText = `Rapat 1-on-1: memuji kinerja ${m.name} (${slot.title}).`;
  } else if (action === 'warn') {
    moraleDelta = -10;
    loyaltyDelta = m.attributes.loyalty < 8 ? -1 : 1;
    logText = `Rapat 1-on-1: memberi teguran keras kepada ${m.name}.`;
  } else {
    targetActive = true;
    moraleDelta = -4;
    logText = `Menetapkan target KPI khusus minggu ini untuk ${m.name}.`;
  }

  return {
    ...state,
    dayActionDone: state.day === 2 ? true : state.dayActionDone,
    president: {
      ...state.president,
      stamina: clamp(state.president.stamina - 8, 0, state.president.maxStamina),
      politicalCapital: state.president.politicalCapital + (action === 'praise' ? 1 : 0),
    },
    cabinet: state.cabinet.map((s) =>
      s.id === slotId && s.minister
        ? {
            ...s,
            minister: {
              ...s.minister,
              morale: clamp(s.minister.morale + moraleDelta, 0, 100),
              targetActive,
              attributes: {
                ...s.minister.attributes,
                loyalty: clamp(s.minister.attributes.loyalty + loyaltyDelta, 1, 20),
              },
            },
          }
        : s
    ),
    logs: appendLog(state.logs, state.week, state.day, logText, 'info'),
  };
}

export function reshuffleMinister(state: GameState, slotId: string): GameState {
  const slot = state.cabinet.find((s) => s.id === slotId);
  if (!slot || !slot.minister) return state;
  const fired = slot.minister;
  const isPartai = fired.origin === 'coalition' || fired.traits.includes('Anak Emas Partai');
  const parlPenalty = isPartai ? -12 : -4;

  return evaluateTriggers({
    ...state,
    storyFlags: pushStoryFlag(state.storyFlags, 'reshuffle_done'),
    cabinet: state.cabinet.map((s) => (s.id === slotId ? { ...s, minister: null } : s)),
    factions: applyFactions(state.factions, { parliament: parlPenalty, public: 3 }),
    logs: appendLog(
      state.logs,
      state.week,
      state.day,
      `RESHUFFLE: ${fired.name} diberhentikan dari ${slot.title} (Parlemen ${parlPenalty}).`,
      'warning'
    ),
    netizenFeed: appendPost(
      state.netizenFeed,
      state.week,
      state.day,
      '@gosip_istana',
      `BREAKING: ${fired.name} resmi dicopot! Kursi ${slot.title} sementara kosong.`,
      'satire',
      910
    ),
    lastActionReaction: {
      title: `Reshuffle ${slot.title}`,
      speaker: 'Ruang Rapat Istana',
      text: `${fired.name} resmi diberhentikan. Publik menanti pengganti yang lebih bertenaga sementara koalisi berhitung ulang.`,
      tone: 'warning',
    },
  });
}

export function appointMinister(state: GameState, slotId: string, candidateId: string): GameState {
  const candidate = state.candidatePool.find((c) => c.id === candidateId);
  const slot = state.cabinet.find((s) => s.id === slotId);
  if (!candidate || !slot) return state;

  const parlDelta = candidate.origin === 'coalition' ? 6 : candidate.origin === 'professional' ? -3 : 0;
  const pubDelta = candidate.origin === 'professional' ? 4 : -1;

  const rng = new SeededRNG(state.seed + state.week * 31 + state.candidatePool.length * 7);
  const replacement = generateMinister(rng, candidate.origin, `cand-w${state.week}`);

  return {
    ...state,
    cabinet: state.cabinet.map((s) => (s.id === slotId ? { ...s, minister: candidate } : s)),
    candidatePool: state.candidatePool.map((c) => (c.id === candidateId ? replacement : c)),
    factions: applyFactions(state.factions, { parliament: parlDelta, public: pubDelta }),
    logs: appendLog(
      state.logs,
      state.week,
      state.day,
      `${candidate.name} (${candidate.age} thn) dilantik sebagai ${slot.title}.`,
      'success'
    ),
  };
}

export function scoutNewCandidates(state: GameState, origin: MinisterOrigin): GameState {
  if (state.economy.treasury < 5) return state;
  const rng = new SeededRNG(state.seed + state.week * 101 + state.day * 17 + state.logs.length * 13);
  const pool = [
    generateMinister(rng.fork('s1'), origin, `scout-${state.week}`),
    generateMinister(rng.fork('s2'), origin, `scout-${state.week}`),
    ...state.candidatePool.slice(0, 2),
  ];

  return {
    ...state,
    economy: { ...state.economy, treasury: state.economy.treasury - 5 },
    candidatePool: pool,
    logs: appendLog(
      state.logs,
      state.week,
      state.day,
      `Tim scouting merekrut kandidat baru jalur ${origin} (-5M).`,
      'info'
    ),
  };
}

export function startFocusNode(state: GameState, nodeId: string): GameState {
  if (state.activeFocus) return state;
  if (state.completedFocusIds.includes(nodeId)) return state;
  const node = FOCUS_TREE_NODES.find((n) => n.id === nodeId);
  if (!node) return state;
  if (state.careerTier < node.minTier) return state;
  const prereqsOk = node.prerequisites.every((p) => state.completedFocusIds.includes(p));
  if (!prereqsOk) return state;

  return {
    ...state,
    activeFocus: {
      nodeId: node.id,
      progressWeeks: 0,
      totalWeeks: node.durationWeeks,
    },
    logs: appendLog(
      state.logs,
      state.week,
      state.day,
      `Focus Tree aktif: "${node.title}" (${node.durationWeeks} minggu).`,
      'info'
    ),
  };
}

export function enactPolicyChange(
  state: GameState,
  kind: 'tax' | 'subsidy' | 'censorship',
  value: string | boolean
): { state: GameState; blockedReason?: string } {
  if (state.ideology === 'reformist' && state.factions.parliament < 45 && kind !== 'censorship') {
    return {
      state,
      blockedReason: 'Di sistem Demokrasi, Parlemen/DPRD (<45%) menolak mengesahkan perubahan anggaran ini!',
    };
  }
  if (kind === 'censorship') {
    const canCensor = state.ideology === 'authoritarian' || state.axis.authority >= 25;
    if (!canCensor) {
      return {
        state,
        blockedReason: 'Sensor media terkunci! Butuh ideologi Otoriter atau Sumbu Otoritas >= +25.',
      };
    }
    const active = Boolean(value);
    return {
      state: {
        ...state,
        storyFlags: pushStoryFlag(state.storyFlags, 'censor_toggled'),
        economy: { ...state.economy, censorshipActive: active },
        factions: applyFactions(state.factions, {
          public: active ? -8 : 6,
          military: active ? 4 : -2,
        }),
        logs: appendLog(
          state.logs,
          state.week,
          state.day,
          active ? 'Sensor media sosial diaktifkan.' : 'Sensor media sosial dicabut.',
          active ? 'warning' : 'success'
        ),
        lastActionReaction: {
          title: active ? 'Sensor Media Diaktifkan' : 'Sensor Media Dicabut',
          speaker: 'Komunikasi & Siber',
          text: active
            ? 'Algoritma platform dibatasi. Aktivis mulai beralih ke kanal terenkripsi.'
            : 'Ruang komentar publik kembali terbuka bebas; redaksi pers menyambut positif.',
          tone: active ? 'warning' : 'positive',
        },
      },
    };
  }

  if (kind === 'tax') {
    const taxRate = value as GameState['economy']['taxRate'];
    const oligDelta = taxRate === 'high' ? -9 : taxRate === 'low' ? 8 : 0;
    const pubDelta = taxRate === 'high' ? 3 : taxRate === 'low' ? -2 : 0;
    return {
      state: {
        ...state,
        storyFlags: pushStoryFlag(state.storyFlags, 'tax_changed'),
        economy: { ...state.economy, taxRate },
        factions: applyFactions(state.factions, { oligarch: oligDelta, public: pubDelta }),
        logs: appendLog(state.logs, state.week, state.day, `Tarif pajak diubah ke level: ${taxRate}.`),
        lastActionReaction: {
          title: `Tarif Pajak -> ${taxRate.toUpperCase()}`,
          speaker: 'Pasar & Wajib Pajak',
          text:
            taxRate === 'high'
              ? 'Pelaku usaha besar memprotes kenaikan pajak, sementara serikat buruh mendukung keadilan fiskal.'
              : taxRate === 'low'
              ? 'Sentimen bisnis menguat dengan pajak ringan, namun pengamat menyoroti ruang kas.'
              : 'Tarif pajak dikembalikan ke posisi berimbang.',
          tone: 'info',
        },
      },
    };
  }

  const subsidyLevel = value as GameState['economy']['subsidyLevel'];
  const pubDelta = subsidyLevel === 'generous' ? 8 : subsidyLevel === 'minimal' ? -8 : 0;
  return {
    state: {
      ...state,
      storyFlags:
        subsidyLevel === 'minimal'
          ? pushStoryFlag(state.storyFlags, 'subsidy_cut')
          : state.storyFlags,
      economy: { ...state.economy, subsidyLevel },
      factions: applyFactions(state.factions, { public: pubDelta }),
      logs: appendLog(state.logs, state.week, state.day, `Level subsidi diubah ke: ${subsidyLevel}.`),
      lastActionReaction: {
        title: `Kebijakan Subsidi -> ${subsidyLevel.toUpperCase()}`,
        speaker: 'Warga & Pasar',
        text:
          subsidyLevel === 'generous'
            ? 'Warga bersorak atas perluasan subsidi, meski bendahara mengingatkan beban kas.'
            : subsidyLevel === 'minimal'
            ? 'Pemangkasan subsidi memicu keluhan tajam soal ongkos hidup dan harga pangan.'
            : 'Subsidi disetel moderat untuk menjaga keseimbangan daya beli dan kas.',
        tone: subsidyLevel === 'minimal' ? 'warning' : 'positive',
      },
    },
  };
}

export function buildProvinceProject(
  state: GameState,
  provinceId: string,
  projectType: ProvinceProjectType
): { state: GameState; blockedReason?: string } {
  const proj = PROVINCE_PROJECTS[projectType];
  if (state.economy.treasury < proj.cost) {
    return { state, blockedReason: `Kas tidak cukup (butuh ${proj.cost}M).` };
  }
  const prov = state.map.provinces.find((p) => p.id === provinceId);
  if (!prov) return { state, blockedReason: 'Provinsi tidak ditemukan.' };
  if (state.careerTier <= 2 && prov.id !== state.homeProvinceId) {
    return {
      state,
      blockedReason: 'Di jabatan daerah, kamu hanya bisa membangun proyek di wilayahmu sendiri!',
    };
  }
  if (prov.projectsBuilt.includes(projectType)) {
    return { state, blockedReason: `Proyek ${proj.label} sudah dibangun di ${prov.name}.` };
  }

  const provinces = state.map.provinces.map((p) =>
    p.id === provinceId
      ? {
          ...p,
          gdpOutput: p.gdpOutput + proj.gdpGain,
          unrest: clamp(p.unrest - proj.unrestDrop, 0, 100),
          support: clamp(p.support + proj.supportGain, 0, 100),
          infrastructureLevel: Math.min(5, p.infrastructureLevel + 1),
          projectsBuilt: [...p.projectsBuilt, projectType],
        }
      : p
  );

  return {
    state: {
      ...state,
      economy: {
        ...state.economy,
        treasury: Math.round((state.economy.treasury - proj.cost) * 10) / 10,
      },
      president: {
        ...state.president,
        politicalCapital: state.president.politicalCapital + 4,
      },
      map: { ...state.map, provinces },
      logs: appendLog(
        state.logs,
        state.week,
        state.day,
        `PROYEK WILAYAH: ${proj.label} selesai dibangun di ${prov.name} (-${proj.cost}M, +4 Modal Politik).`,
        'success'
      ),
    },
  };
}

export function takeLoan(state: GameState, amount: number): GameState {
  if (amount <= 0) return state;
  const maxDebt = state.careerTier * 100;
  if (state.economy.debt + amount > maxDebt) return state;

  return {
    ...state,
    storyFlags: pushStoryFlag(state.storyFlags, 'loan_taken'),
    economy: {
      ...state.economy,
      treasury: Math.round((state.economy.treasury + amount) * 10) / 10,
      debt: state.economy.debt + amount,
      interestRate: Number((state.economy.interestRate + 0.5).toFixed(1)),
    },
    factions: applyFactions(state.factions, { oligarch: -2, public: -2 }),
    logs: appendLog(
      state.logs,
      state.week,
      state.day,
      `Mengambil pinjaman obligasi +${amount}M (Total utang: ${state.economy.debt + amount}M).`,
      'warning'
    ),
    lastActionReaction: {
      title: `Obligasi Utang +${amount}M`,
      speaker: 'Pasar Obligasi & Dewan',
      text: `Dana segar ${amount}M masuk ke kas, tetapi parlemen dan pengamat mulai menanyakan rencana pengembaliannya.`,
      tone: 'warning',
    },
  };
}

export function repayDebt(state: GameState, amount: number): GameState {
  const pay = Math.min(amount, state.economy.debt, Math.max(0, state.economy.treasury));
  if (pay <= 0) return state;
  return {
    ...state,
    economy: {
      ...state.economy,
      treasury: Math.round((state.economy.treasury - pay) * 10) / 10,
      debt: Math.round((state.economy.debt - pay) * 10) / 10,
      interestRate: Math.max(3.5, Number((state.economy.interestRate - 0.3).toFixed(1))),
    },
    factions: applyFactions(state.factions, { oligarch: 3 }),
    logs: appendLog(state.logs, state.week, state.day, `Membayar cicilan utang ${pay}M.`, 'success'),
  };
}

export function performFieldAction(
  state: GameState,
  action: 'sidak' | 'lobby' | 'overtime',
  provinceId?: string
): GameState {
  if (state.dayActionDone) return state;
  const ageMods = getAgeModifiers(state.president.age);

  if (action === 'sidak') {
    const targetId =
      state.careerTier <= 2 ? state.homeProvinceId : provinceId ?? state.homeProvinceId;
    const prov = state.map.provinces.find((p) => p.id === targetId) ?? state.map.provinces[0];
    const provinces = state.map.provinces.map((p) =>
      p.id === prov.id
        ? {
            ...p,
            unrest: clamp(p.unrest - 15, 0, 100),
            support: clamp(p.support + 8, 0, 100),
          }
        : p
    );
    return evaluateTriggers({
      ...state,
      dayActionDone: true,
      storyFlags: pushStoryFlag(state.storyFlags, 'sidak_done'),
      president: {
        ...state.president,
        stamina: clamp(state.president.stamina - 20, 0, state.president.maxStamina),
        stress: clamp(state.president.stress + Math.round(8 * ageMods.stressMultiplier), 0, 100),
        approval: clamp(state.president.approval + 3, 0, 100),
        politicalCapital: state.president.politicalCapital + 3,
      },
      factions: applyFactions(state.factions, { public: 5 }),
      map: { ...state.map, provinces },
      logs: appendLog(
        state.logs,
        state.week,
        state.day,
        `Turun langsung SIDAK ke ${prov.name} (Unrest -15%, Dukungan +8%, Modal Politik +3).`,
        'success'
      ),
      netizenFeed: appendPost(
        state.netizenFeed,
        state.week,
        state.day,
        '@warga_lokal',
        `${state.president.name} beneran turun ke ${prov.name}! Foto dulu lur!`,
        'positive',
        720
      ),
      lastActionReaction: {
        title: `Sidak Langsung di ${prov.name}`,
        speaker: `Warga ${prov.name}`,
        text: `Kehadiranmu di pasar dan jalanan ${prov.name} meredakan ketegangan (-15% unrest) dan mendongkrak dukungan warga.`,
        tone: 'positive',
      },
    });
  }

  if (action === 'lobby') {
    const negoBonus = Math.floor((state.president.skills.intrigue + ageMods.negotiationBonus) / 6);
    return evaluateTriggers({
      ...state,
      dayActionDone: true,
      president: {
        ...state.president,
        stamina: clamp(state.president.stamina - 15, 0, state.president.maxStamina),
        stress: clamp(state.president.stress + Math.round(10 * ageMods.stressMultiplier), 0, 100),
        politicalCapital: state.president.politicalCapital + 5 + negoBonus,
      },
      factions: applyFactions(state.factions, {
        parliament: 7 + negoBonus,
        military: 4,
        oligarch: 4,
      }),
      logs: appendLog(
        state.logs,
        state.week,
        state.day,
        `Lobi elit sukses (+${5 + negoBonus} Modal Politik, hubungan Parlemen & Aparat naik).`,
        'info'
      ),
      lastActionReaction: {
        title: 'Lobi Tertutup Elit',
        speaker: 'Pimpinan Fraksi & Aparat',
        text: `Pertemuan tertutup menghasilkan komitmen dukungan parlemen (+${7 + negoBonus}) dan modal politik tambahan.`,
        tone: 'info',
      },
    });
  }

  let activeFocus = state.activeFocus;
  if (activeFocus) {
    activeFocus = {
      ...activeFocus,
      progressWeeks: Math.min(activeFocus.totalWeeks, activeFocus.progressWeeks + 0.5),
    };
  }
  return evaluateTriggers({
    ...state,
    dayActionDone: true,
    activeFocus,
    president: {
      ...state.president,
      stamina: clamp(state.president.stamina - 22, 0, state.president.maxStamina),
      stress: clamp(state.president.stress + Math.round(14 * ageMods.stressMultiplier), 0, 100),
      health: clamp(state.president.health - (state.president.age >= 60 ? 3 : 1), 0, 100),
    },
    logs: appendLog(
      state.logs,
      state.week,
      state.day,
      'Lembur maraton: progres Focus Tree dipercepat +50% minggu ini.',
      'info'
    ),
    lastActionReaction: {
      title: 'Lembur Maraton Istana',
      speaker: 'Sekretaris Pribadi',
      text: activeFocus
        ? 'Berkas Focus Tree berhasil dikebut hingga larut malam, namun stres tubuhmu ikut meningkat.'
        : 'Kamu meninjau ratusan laporan kerja hingga malam untuk mempercepat koordinasi.',
      tone: 'warning',
    },
  });
}

export function setMediaStance(state: GameState, stance: MediaStance): GameState {
  return {
    ...state,
    mediaStance: stance,
    dayActionDone: state.day === 5 ? true : state.dayActionDone,
    logs: appendLog(state.logs, state.week, state.day, `Strategi pidato Sabtu disetel ke gaya: ${stance}.`),
  };
}

export function answerBroadcastOption(state: GameState, optionId: string): GameState {
  if (!state.broadcast || state.broadcast.completed) return state;
  const q = state.broadcast.questions[state.broadcast.currentIndex];
  const opt = q?.options.find((o) => o.id === optionId);
  if (!opt) return state;

  const ageMods = getAgeModifiers(state.president.age);
  const viralGain = Math.round(opt.viralDelta * ageMods.viralMultiplier);
  const nextIdx = state.broadcast.currentIndex + 1;
  const completed = nextIdx >= state.broadcast.questions.length;

  const nextCabinet = state.cabinet.map((slot) =>
    slot.minister
      ? {
          ...slot,
          minister: {
            ...slot.minister,
            morale: clamp(slot.minister.morale + opt.cabinetMoraleDelta, 0, 100),
          },
        }
      : slot
  );

  const hostReaction = deriveHostReaction(q, opt);
  const nextFlags = opt.isBlunder
    ? pushStoryFlag(state.storyFlags, 'blunder_done')
    : state.storyFlags;

  return evaluateTriggers({
    ...state,
    storyFlags: nextFlags,
    dayActionDone: completed ? true : state.dayActionDone,
    president: {
      ...state.president,
      approval: clamp(state.president.approval + opt.approvalDelta, 0, 100),
      stress: clamp(state.president.stress + Math.round(opt.stressDelta * ageMods.stressMultiplier), 0, 100),
      personalPopularity: clamp(state.president.personalPopularity + Math.round(viralGain / 5), 0, 100),
      politicalCapital: Math.max(0, state.president.politicalCapital + (opt.politicalCapitalDelta ?? 0)),
    },
    factions: applyFactions(state.factions, opt.factionsDelta),
    cabinet: nextCabinet,
    totalViralScore: state.totalViralScore + viralGain,
    broadcast: {
      ...state.broadcast,
      currentIndex: nextIdx,
      completed,
      totalApprovalGain: state.broadcast.totalApprovalGain + opt.approvalDelta,
      totalViralGain: state.broadcast.totalViralGain + viralGain,
      lastFeedback: {
        reporter: q.reporter,
        outlet: q.outlet,
        optionLabel: opt.label,
        netizenReply: opt.netizenReply,
        hostReaction,
        approvalDelta: opt.approvalDelta,
        viralDelta: viralGain,
        isBlunder: opt.isBlunder,
      },
    },
    lastActionReaction: completed
      ? {
          title: 'Siaran Langsung Selesai',
          speaker: q.outlet,
          text: `Total dampak wawancara: Approval ${state.broadcast.totalApprovalGain + opt.approvalDelta >= 0 ? '+' : ''}${state.broadcast.totalApprovalGain + opt.approvalDelta}%, Viral +${state.broadcast.totalViralGain + viralGain}.`,
          tone: state.broadcast.totalApprovalGain + opt.approvalDelta >= 0 ? 'positive' : 'crisis',
        }
      : state.lastActionReaction,
    netizenFeed: appendPost(
      state.netizenFeed,
      state.week,
      state.day,
      opt.isBlunder ? '@klip_blunder_tv' : '@live_penonton',
      opt.netizenReply,
      opt.approvalDelta >= 0 ? 'positive' : 'negative',
      viralGain * 80
    ),
    logs: appendLog(
      state.logs,
      state.week,
      state.day,
      `Live Broadcast (${q.outlet}): Approval ${opt.approvalDelta >= 0 ? '+' : ''}${opt.approvalDelta}%, Viral +${viralGain}.`,
      opt.isBlunder ? 'crisis' : 'info'
    ),
  });
}

export function performSundayRecovery(
  state: GameState,
  mode: 'family' | 'hobby' | 'sleep'
): GameState {
  if (state.day !== 7 || state.dayActionDone) return state;
  const lifeBonus = LIFESTYLE_META[state.president.lifestyleLevel];
  const gain =
    mode === 'sleep'
      ? { stam: 35 + lifeBonus.sundayStaminaBonus, stress: -(28 + lifeBonus.sundayStressRelief), health: 4, pop: 0 }
      : mode === 'family'
      ? { stam: 25 + lifeBonus.sundayStaminaBonus, stress: -(32 + lifeBonus.sundayStressRelief), health: 3, pop: 3 }
      : { stam: 28 + lifeBonus.sundayStaminaBonus, stress: -(24 + lifeBonus.sundayStressRelief), health: 2, pop: 2 };

  const reflection =
    mode === 'family'
      ? `Makan malam hangat bersama keluarga membuat beban politik minggu ${state.week} terasa jauh lebih ringan.`
      : mode === 'hobby'
      ? `Menghabiskan sore dengan hobi dan permainan retro mengembalikan fokus serta kreativitasmu.`
      : `Tidur pulas tanpa gangguan panggilan darurat memulihkan tenaga untuk menghadapi pekan depan.`;

  return {
    ...state,
    dayActionDone: true,
    president: {
      ...state.president,
      stamina: clamp(state.president.stamina + gain.stam, 0, state.president.maxStamina),
      stress: clamp(state.president.stress + gain.stress, 0, 100),
      health: clamp(state.president.health + gain.health, 0, 100),
      personalPopularity: clamp(state.president.personalPopularity + gain.pop, 0, 100),
    },
    logs: appendLog(
      state.logs,
      state.week,
      state.day,
      `Istirahat Minggu (${mode}): Stamina +${gain.stam}, Stres ${gain.stress}%, Kesehatan +${gain.health}%.`,
      'success'
    ),
    lastActionReaction: {
      title: 'Refleksi Akhir Pekan',
      speaker: `${state.president.name} (${state.president.age} Thn)`,
      text: reflection,
      tone: 'positive',
    },
  };
}

export function upgradeLifestyle(state: GameState): { state: GameState; blockedReason?: string } {
  if (state.president.lifestyleLevel >= 3) {
    return { state, blockedReason: 'Gaya hidup sudah di level maksimal.' };
  }
  const nextLvl = (state.president.lifestyleLevel + 1) as LifestyleLevel;
  const meta = LIFESTYLE_META[nextLvl];
  if (state.president.personalWealth < meta.upgradeCost) {
    return { state, blockedReason: `Saldo pribadi tidak cukup (butuh ${meta.upgradeCost}M pribadi).` };
  }
  return {
    state: {
      ...state,
      president: {
        ...state.president,
        personalWealth: Number((state.president.personalWealth - meta.upgradeCost).toFixed(1)),
        lifestyleLevel: nextLvl,
      },
      logs: appendLog(
        state.logs,
        state.week,
        state.day,
        `GAYA HIDUP NAIK: Memindahkan hunian ke ${meta.label} (-${meta.upgradeCost}M pribadi).`,
        'success'
      ),
    },
  };
}

export function flexLifestyleOnSosmed(state: GameState): GameState {
  const highInflation = state.economy.inflation >= 4.5 || state.president.lifestyleLevel >= 2;
  if (highInflation) {
    return evaluateTriggers({
      ...state,
      totalViralScore: state.totalViralScore + 18,
      investigationHeat: clamp(state.investigationHeat + 14, 0, 100),
      president: {
        ...state.president,
        approval: clamp(state.president.approval - 6, 0, 100),
      },
      factions: applyFactions(state.factions, { public: -8 }),
      netizenFeed: appendPost(
        state.netizenFeed,
        state.week,
        state.day,
        '@warga_net62',
        `Lagi inflasi ${state.economy.inflation.toFixed(1)}% malah pamer gaya hidup mewah di sosmed?! #FlexingPejabat`,
        'negative',
        3900
      ),
      logs: appendLog(
        state.logs,
        state.week,
        state.day,
        'BLUNDER FLEXING: Pamer kemewahan menuai kecaman publik (-6% Approval, +14% Heat Investigasi).',
        'crisis'
      ),
    });
  }

  return {
    ...state,
    totalViralScore: state.totalViralScore + 14,
    president: {
      ...state.president,
      personalPopularity: clamp(state.president.personalPopularity + 4, 0, 100),
    },
    netizenFeed: appendPost(
      state.netizenFeed,
      state.week,
      state.day,
      '@netizen_santai',
      `Kehidupan pribadi ${state.president.name} kelihatan sederhana & membumi banget.`,
      'positive',
      1100
    ),
  };
}

export function appointRelativeToCabinet(state: GameState, slotId: string): GameState {
  const slot = state.cabinet.find((s) => s.id === slotId);
  if (!slot) return state;

  const rng = new SeededRNG(state.seed + state.week * 43 + state.president.dynastyCount * 11);
  const rel = generateMinister(rng, 'loyalist', `dyn-${state.week}`);
  rel.name = `${rel.name.split(' ')[0]} ${state.president.name.split(' ').slice(-1)[0]}`;
  rel.attributes.loyalty = 19;
  rel.attributes.integrity = Math.min(8, rel.attributes.integrity);
  rel.traits = ['Kerabat Dinasti'];
  rel.avatar = createRandomAvatar(rng.fork('rel-av'));

  return evaluateTriggers({
    ...state,
    investigationHeat: clamp(state.investigationHeat + 12, 0, 100),
    president: {
      ...state.president,
      dynastyCount: state.president.dynastyCount + 1,
      approval: clamp(state.president.approval - 4, 0, 100),
    },
    factions: applyFactions(state.factions, { public: -8, parliament: -3 }),
    cabinet: state.cabinet.map((s) => (s.id === slotId ? { ...s, minister: rel } : s)),
    netizenFeed: appendPost(
      state.netizenFeed,
      state.week,
      state.day,
      '@pengamat_politik',
      `POLITIK DINASTI: Kerabat ${rel.name} langsung dilantik ke kursi ${slot.title}! Netizen ramai bahas nepotisme.`,
      'negative',
      2800
    ),
    logs: appendLog(
      state.logs,
      state.week,
      state.day,
      `DINASTI POLITIK: Kerabat ${rel.name} diangkat ke ${slot.title} (Loyalitas 19, Heat +12%, Rakyat -8).`,
      'warning'
    ),
  });
}

export function proposeAndVoteBill(
  state: GameState,
  billId: BillId,
  bypassByDecree = false
): { state: GameState; blockedReason?: string; voteResult?: BillVoteResult } {
  const bill = STRATEGIC_BILLS.find((b) => b.id === billId);
  if (!bill) return { state, blockedReason: 'RUU tidak ditemukan.' };
  if (state.careerTier < bill.minTier) {
    return { state, blockedReason: `RUU ini butuh minimal jabatan Tier ${bill.minTier}.` };
  }
  if (state.enactedBillIds.includes(billId)) {
    return { state, blockedReason: `${bill.title} sudah disahkan sebelumnya.` };
  }

  if (bypassByDecree) {
    const canDecree = state.ideology === 'authoritarian' || state.axis.authority >= 25;
    if (!canDecree) {
      return { state, blockedReason: 'Dekrit paksa hanya tersedia jika Otoriter atau Sumbu Otoritas >= +25!' };
    }
  }

  let yeaSeats = 0;
  let naySeats = 0;
  const breakdown: BillVoteResult['breakdown'] = state.parliamentParties.map((p) => {
    const ideolMatch = bill.favoredIdeologies.includes(p.ideology);
    const supportScore =
      (p.inCoalition ? 35 : 0) + p.relation * 0.5 + (ideolMatch ? 25 : -12);
    const vote: 'yea' | 'nay' = supportScore >= 52 ? 'yea' : 'nay';
    if (vote === 'yea') yeaSeats += p.seats;
    else naySeats += p.seats;
    return { shortName: p.shortName, seats: p.seats, vote };
  });

  const passed = bypassByDecree || yeaSeats >= 50;
  const voteResult: BillVoteResult = {
    billId,
    title: bill.title,
    passed,
    yeaSeats,
    naySeats,
    bypassedByDecree: bypassByDecree && yeaSeats < 50,
    breakdown,
  };

  if (!passed) {
    return {
      state: {
        ...state,
        lastBillVote: voteResult,
        logs: appendLog(
          state.logs,
          state.week,
          state.day,
          `RUU DITOLAK PARLEMEN: "${bill.title}" hanya meraih ${yeaSeats}/100 suara.`,
          'warning'
        ),
      },
      voteResult,
    };
  }

  // Apply Bill Effects
  let nextState: GameState = {
    ...state,
    enactedBillIds: [...state.enactedBillIds, billId],
    lastBillVote: voteResult,
    factions: bypassByDecree
      ? applyFactions(state.factions, { public: -8, parliament: -12 })
      : state.factions,
  };

  if (billId === 'bill-wealth-tax') {
    nextState = {
      ...nextState,
      economy: { ...nextState.economy, treasury: nextState.economy.treasury + 28 },
      axis: { ...nextState.axis, economy: clamp(nextState.axis.economy - 15, -100, 100) },
      factions: applyFactions(nextState.factions, { public: 7, oligarch: -10 }),
    };
  } else if (billId === 'bill-press-freedom') {
    nextState = {
      ...nextState,
      investigationHeat: clamp(nextState.investigationHeat - 18, 0, 100),
      axis: { ...nextState.axis, authority: clamp(nextState.axis.authority - 15, -100, 100) },
      economy: { ...nextState.economy, censorshipActive: false },
      factions: applyFactions(nextState.factions, { public: 10 }),
    };
  } else if (billId === 'bill-term-extension') {
    nextState = {
      ...nextState,
      termLimitRemoved: true,
      axis: { ...nextState.axis, authority: clamp(nextState.axis.authority + 25, -100, 100) },
      factions: applyFactions(nextState.factions, { public: -10, parliament: -5 }),
    };
  } else if (billId === 'bill-cabinet-shrink' || billId === 'bill-cabinet-expand') {
    const newSize: CabinetSizeOption = billId === 'bill-cabinet-shrink' ? 4 : 8;
    const portfolios = CABINET_PORTFOLIOS[newSize];
    const rng = new SeededRNG(nextState.seed + nextState.week * 13);
    const updatedCabinet = portfolios.map((p, idx) => {
      const existing = nextState.cabinet[idx]?.minister ?? null;
      return {
        id: p.id,
        title: p.title,
        sectorLabel: p.sectorLabel,
        minister: existing ?? generateMinister(rng.fork(`exp-${idx}`), 'coalition', `min-r${nextState.week}`),
      };
    });
    nextState = {
      ...nextState,
      cabinetSize: newSize,
      cabinet: updatedCabinet,
    };
  }

  nextState.ideology = deriveIdeologyFromAxis(nextState.axis);
  nextState.logs = appendLog(
    nextState.logs,
    nextState.week,
    nextState.day,
    `RUU DISAHKAN (${bypassByDecree ? 'Dekrit Darurat' : `${yeaSeats}/100 suara`}): "${bill.title}".`,
    'success'
  );

  return { state: evaluateTriggers(nextState), voteResult };
}

export function performDiplomacyAction(
  state: GameState,
  actionId: DiplomacyActionId
): { state: GameState; blockedReason?: string } {
  if (state.careerTier < 3) {
    return { state, blockedReason: 'Diplomasi internasional terbuka mulai Tier 3 (Gubernur / Presiden).' };
  }
  if (state.diplomacyDoneThisWeek) {
    return { state, blockedReason: 'Misi diplomasi minggu ini sudah dijalankan.' };
  }

  if (actionId === 'summit_west') {
    if (state.economy.treasury < 10) return { state, blockedReason: 'Kas tidak cukup (butuh 10M).' };
    return {
      state: {
        ...state,
        diplomacyDoneThisWeek: true,
        economy: {
          ...state.economy,
          treasury: state.economy.treasury - 10,
          gdpGrowth: Number((state.economy.gdpGrowth + 0.3).toFixed(1)),
        },
        president: { ...state.president, stamina: clamp(state.president.stamina - 12, 0, state.president.maxStamina) },
        geopolitics: applyGeopolitics(state.geopolitics, { west: 12 }),
        factions: applyFactions(state.factions, { public: 3 }),
        logs: appendLog(state.logs, state.week, state.day, 'KTT Blok Barat sukses: Investasi masuk (+0.3% GDP, Barat +12).', 'success'),
      },
    };
  }

  if (actionId === 'summit_east') {
    if (state.economy.treasury < 10) return { state, blockedReason: 'Kas tidak cukup (butuh 10M).' };
    return {
      state: {
        ...state,
        diplomacyDoneThisWeek: true,
        economy: { ...state.economy, treasury: state.economy.treasury + 8 }, // -10 + 18 grant
        president: { ...state.president, stamina: clamp(state.president.stamina - 12, 0, state.president.maxStamina) },
        geopolitics: applyGeopolitics(state.geopolitics, { east: 12, west: -4 }),
        logs: appendLog(state.logs, state.week, state.day, 'KTT Blok Timur sukses: Hibah infrastruktur bersih +8M (Timur +12).', 'success'),
      },
    };
  }

  if (actionId === 'regional_trade') {
    if (state.president.politicalCapital < 5) return { state, blockedReason: 'Butuh 5 Modal Politik.' };
    return {
      state: {
        ...state,
        diplomacyDoneThisWeek: true,
        president: { ...state.president, politicalCapital: state.president.politicalCapital - 5 },
        economy: { ...state.economy, gdpGrowth: Number((state.economy.gdpGrowth + 0.4).toFixed(1)) },
        geopolitics: applyGeopolitics(state.geopolitics, { regional: 12 }),
        factions: applyFactions(state.factions, { oligarch: 6, public: -3 }),
        logs: appendLog(state.logs, state.week, state.day, 'Pakta Dagang Regional diteken (+0.4% GDP, Regional +12).', 'info'),
      },
    };
  }

  // imf_loan
  return {
    state: evaluateTriggers({
      ...state,
      diplomacyDoneThisWeek: true,
      economy: {
        ...state.economy,
        treasury: state.economy.treasury + 60,
        debt: state.economy.debt + 60,
        interestRate: Math.max(2.5, Number((state.economy.interestRate - 0.8).toFixed(1))),
        subsidyLevel: 'minimal',
      },
      factions: applyFactions(state.factions, { public: -10 }),
      logs: appendLog(
        state.logs,
        state.week,
        state.day,
        'PINJAMAN GLOBAL +60M: Kas terisi, bunga turun, tetapi subsidi wajib dipangkas ke Hemat!',
        'warning'
      ),
    }),
  };
}

export function getStaffBriefing(state: GameState): {
  headline: string;
  hotProvince: { id: string; name: string; unrest: number };
  weakestSlot: { slotId: string; ministerName: string; issue: string } | null;
  topRisk: string;
} {
  const hotProv = [...state.map.provinces].sort((a, b) => b.unrest - a.unrest)[0];
  let weakest: { slotId: string; ministerName: string; issue: string } | null = null;
  for (const s of state.cabinet) {
    if (!s.minister) {
      weakest = { slotId: s.id, ministerName: s.title, issue: 'Kursi kosong (-35% efisiensi)' };
      break;
    }
    if (s.minister.morale < 50 || s.minister.attributes.integrity <= 6) {
      weakest = {
        slotId: s.id,
        ministerName: s.minister.name,
        issue:
          s.minister.attributes.integrity <= 6
            ? `Integritas rendah (${s.minister.attributes.integrity}/20) — rawan skandal`
            : `Moral kerja drop (${s.minister.morale}%)`,
      };
      break;
    }
  }

  const topRisk =
    state.investigationHeat >= 65
      ? `Heat Investigasi Media kritis (${state.investigationHeat}%) — risiko Istana Leaks!`
      : state.economy.treasury < 15
      ? `Kas menipis (${state.economy.treasury.toFixed(0)}M) — pertimbangkan Audit atau Obligasi.`
      : hotProv.unrest >= 60
      ? `Gejolak tinggi di ${hotProv.name} (${hotProv.unrest}%) — butuh Sidak atau Proyek.`
      : 'Situasi terkendali; fokus kumpulkan Modal Politik & jalankan Focus Tree.';

  return {
    headline: `Briefing Staf Bulan ${Math.ceil(state.weekOfYear / 4)} (${state.currentYear})`,
    hotProvince: { id: hotProv.id, name: hotProv.name, unrest: hotProv.unrest },
    weakestSlot: weakest,
    topRisk,
  };
}

export function getCoalitionSeats(state: GameState): number {
  return state.parliamentParties
    .filter((p) => p.inCoalition)
    .reduce((sum, p) => sum + p.seats, 0);
}

export function lobbyParliamentParty(
  state: GameState,
  partyId: string,
  method: 'capital' | 'treasury'
): { state: GameState; blockedReason?: string } {
  const party = state.parliamentParties.find((p) => p.id === partyId);
  if (!party) return { state, blockedReason: 'Partai tidak ditemukan.' };

  if (method === 'capital' && state.president.politicalCapital < 8) {
    return { state, blockedReason: 'Modal Politik tidak cukup (butuh 8 MP).' };
  }
  if (method === 'treasury' && state.economy.treasury < 10) {
    return { state, blockedReason: 'Kas tidak cukup untuk proyek koalisi (butuh 10M).' };
  }

  const relGain = method === 'treasury' ? 20 : 14;
  const nextParties = state.parliamentParties.map((p) => {
    if (p.id !== partyId) return p;
    const nextRel = clamp(p.relation + relGain, 0, 100);
    return {
      ...p,
      relation: nextRel,
      inCoalition: p.inCoalition || nextRel >= 58 || method === 'treasury',
    };
  });

  const coalitionSeats = nextParties
    .filter((p) => p.inCoalition)
    .reduce((sum, p) => sum + p.seats, 0);

  return {
    state: {
      ...state,
      parliamentParties: nextParties,
      economy: {
        ...state.economy,
        treasury:
          method === 'treasury'
            ? Math.round((state.economy.treasury - 10) * 10) / 10
            : state.economy.treasury,
      },
      president: {
        ...state.president,
        politicalCapital:
          method === 'capital'
            ? state.president.politicalCapital - 8
            : state.president.politicalCapital,
      },
      factions: {
        ...state.factions,
        parliament: clamp(Math.max(state.factions.parliament + 6, coalitionSeats), 0, 100),
      },
      logs: appendLog(
        state.logs,
        state.week,
        state.day,
        `LOBI PARLEMEN: ${party.name} (${party.seats} kursi) merapat ke koalisi (Total Koalisi: ${coalitionSeats}/100 kursi).`,
        'success'
      ),
    },
  };
}

export function createShortClip(
  state: GameState,
  angle: 'clarify' | 'aesthetic' | 'satire'
): { state: GameState; blockedReason?: string } {
  if (state.weeklyClipCreated) {
    return { state, blockedReason: 'Klip pendek minggu ini sudah diunggah!' };
  }
  if (state.president.stamina < 8) {
    return { state, blockedReason: 'Stamina terlalu rendah untuk syuting klip pendek.' };
  }

  const ageMods = getAgeModifiers(state.president.age);
  const cfg =
    angle === 'clarify'
      ? { approval: 4, viral: 12, pub: 4, text: `Upload klip klarifikasi data: "${state.president.name} jelaskan arah kas & harga pangan."` }
      : angle === 'aesthetic'
      ? { approval: 3, viral: 18, pub: 5, text: `POV Sidak Estetik FYP! Video ${state.president.name} meninjau warga tembus trending.` }
      : { approval: 2, viral: 24, pub: 6, text: `Reels satir #KerjaSantai: gaya santai ${state.president.name} bikin netizen ngakak!` };

  const viralGain = Math.round(cfg.viral * ageMods.viralMultiplier);

  return {
    state: {
      ...state,
      weeklyClipCreated: true,
      totalViralScore: state.totalViralScore + viralGain,
      president: {
        ...state.president,
        stamina: clamp(state.president.stamina - 8, 0, state.president.maxStamina),
        approval: clamp(state.president.approval + cfg.approval, 0, 100),
        personalPopularity: clamp(state.president.personalPopularity + 3, 0, 100),
      },
      factions: applyFactions(state.factions, { public: cfg.pub }),
      netizenFeed: appendPost(
        state.netizenFeed,
        state.week,
        state.day,
        '@fyp_republik',
        cfg.text,
        'positive',
        viralGain * 110
      ),
      logs: appendLog(
        state.logs,
        state.week,
        state.day,
        `KONTEN PENDEK: Viral +${viralGain}, Approval +${cfg.approval}%.`,
        'info'
      ),
    },
  };
}

export function deployBuzzerOperation(state: GameState): { state: GameState; blockedReason?: string } {
  if (state.buzzerOpsActive) {
    return { state, blockedReason: 'Operasi Buzzer minggu ini sudah berjalan.' };
  }
  if (state.economy.treasury < 12) {
    return { state, blockedReason: 'Dana taktis tidak cukup (butuh 12M).' };
  }

  const rng = new SeededRNG(state.seed + state.week * 137 + state.buzzerExposureCount * 19);
  const leakChance = state.economy.censorshipActive ? 0.08 : 0.24;
  const leaked = rng.next() < leakChance;

  if (leaked) {
    return {
      state: evaluateTriggers({
        ...state,
        buzzerOpsActive: true,
        buzzerExposureCount: state.buzzerExposureCount + 1,
        investigationHeat: clamp(state.investigationHeat + 26, 0, 100),
        economy: { ...state.economy, treasury: Math.round((state.economy.treasury - 12) * 10) / 10 },
        president: {
          ...state.president,
          approval: clamp(state.president.approval - 9, 0, 100),
          stress: clamp(state.president.stress + 12, 0, 100),
        },
        factions: applyFactions(state.factions, { public: -12, parliament: -6 }),
        netizenFeed: appendPost(
          state.netizenFeed,
          state.week,
          state.day,
          '@investigasi_sipil',
          `SKANDAL #BuzzerIstana! Dokumen aliran dana 12M untuk pasukan bot sosial media bocor ke publik!`,
          'negative',
          5400
        ),
        logs: appendLog(
          state.logs,
          state.week,
          state.day,
          'KEBOCORAN BUZZER: Operasi pengalihan isu terbongkar media (-9% Approval, -12 Rakyat)!',
          'crisis'
        ),
      }),
    };
  }

  const provinces = state.map.provinces.map((p) => ({
    ...p,
    unrest: clamp(p.unrest - 6, 0, 100),
  }));

  return {
    state: {
      ...state,
      buzzerOpsActive: true,
      investigationHeat: clamp(state.investigationHeat + 14, 0, 100),
      economy: { ...state.economy, treasury: Math.round((state.economy.treasury - 12) * 10) / 10 },
      totalViralScore: state.totalViralScore + 18,
      factions: applyFactions(state.factions, { public: 6 }),
      map: { ...state.map, provinces },
      netizenFeed: appendPost(
        state.netizenFeed,
        state.week,
        state.day,
        '@trending_nasional',
        `Tagar #DukungKerjaNyata mendadak memuncaki trending topic malam ini!`,
        'satire',
        2600
      ),
      logs: appendLog(
        state.logs,
        state.week,
        state.day,
        'OPERASI NARASI: Tren tagar berhasil dibalikkan (-12M, Unrest -6%).',
        'warning'
      ),
    },
  };
}

export function startPromotionCampaign(state: GameState): GameState {
  const status = getPromotionStatus(state);
  if (!status.canAttempt || !status.nextTier) return state;

  const nextMeta = CAREER_TIER_META[status.nextTier];
  const currMeta = CAREER_TIER_META[state.careerTier];
  const avgSupport =
    state.map.provinces.reduce((s, p) => s + p.support, 0) / Math.max(1, state.map.provinces.length);
  const projected = clamp(
    Math.round(
      state.president.approval * 0.45 +
        state.factions.public * 0.25 +
        avgSupport * 0.15 +
        Math.min(15, state.president.skills.rhetoric)
    ),
    20,
    92
  );
  const rng = new SeededRNG(state.seed + state.week * 89 + status.nextTier);
  const { rival, debateRounds } = generateRivalAndDebate(state, rng);

  return {
    ...state,
    president: {
      ...state.president,
      politicalCapital: state.president.politicalCapital - currMeta.requiredPoliticalCapital,
    },
    election: {
      active: true,
      type: 'promotion_campaign',
      targetTier: status.nextTier,
      reason: `KAMPANYE NAIK JABATAN: Anda mencalonkan diri menjadi ${nextMeta.title} melawan ${rival.name}!`,
      projectedVoteShare: projected,
      rival,
      debateRounds,
      debateRoundIndex: 0,
      debateCompleted: false,
      lastCrowdReaction: null,
      resolved: false,
    },
  };
}

export function answerDebateRound(state: GameState, optionId: string): GameState {
  if (!state.election || state.election.debateCompleted || state.election.resolved) return state;
  const round = state.election.debateRounds[state.election.debateRoundIndex];
  const opt = round?.options.find((o) => o.id === optionId);
  if (!opt) return state;

  const nextIdx = state.election.debateRoundIndex + 1;
  const completed = nextIdx >= state.election.debateRounds.length;
  const nextVote = clamp(state.election.projectedVoteShare + opt.voteDelta, 8, 95);

  return {
    ...state,
    totalViralScore: state.totalViralScore + opt.viralDelta,
    president: {
      ...state.president,
      stress: clamp(state.president.stress + opt.stressDelta, 0, 100),
    },
    election: {
      ...state.election,
      projectedVoteShare: nextVote,
      debateRoundIndex: nextIdx,
      debateCompleted: completed,
      lastCrowdReaction: opt.crowdReaction,
    },
    netizenFeed: appendPost(
      state.netizenFeed,
      state.week,
      state.day,
      '@debat_live',
      opt.crowdReaction,
      opt.voteDelta >= 4 ? 'positive' : 'satire',
      opt.viralDelta * 90
    ),
  };
}

export function resolveElectionChoice(
  state: GameState,
  choice: 'accept' | 'rig_or_refuse',
  chosenCabinetSize?: CabinetSizeOption
): GameState {
  if (!state.election || state.election.resolved) return state;

  const won = state.election.projectedVoteShare >= 50;

  // Handle promotion campaign election
  if (state.election.type === 'promotion_campaign' && state.election.targetTier) {
    const targetTier = state.election.targetTier;
    const nextMeta = CAREER_TIER_META[targetTier];
    const homeProv =
      state.map.provinces.find((p) => p.id === state.homeProvinceId) ?? state.map.provinces[0];

    if (choice === 'accept' && won) {
      const rng = new SeededRNG(state.seed + state.week * 59 + targetTier);
      const finalCabinetSize = chosenCabinetSize ?? state.cabinetSize;
      const newStaff = buildStaffForTier(targetTier, finalCabinetSize, rng);

      const updatedHistory = state.careerHistory.map((h) =>
        h.outcome === 'active'
          ? { ...h, endYear: state.currentYear, outcome: 'promoted' as const }
          : h
      );
      updatedHistory.push({
        tier: targetTier,
        roleTitle: nextMeta.title,
        jurisdictionName: targetTier === 4 ? state.countryName : homeProv.name,
        startYear: state.currentYear,
        endYear: null,
        outcome: 'active',
      });

      return {
        ...state,
        careerTier: targetTier,
        cabinetSize: finalCabinetSize,
        tenureInCurrentTier: 0,
        nextRegularElectionWeek: state.week + 52,
        election: null,
        cabinet: newStaff,
        economy: {
          ...state.economy,
          treasury: state.economy.treasury + (targetTier === 4 ? 50 : 25),
        },
        president: {
          ...state.president,
          officeTier: targetTier as OfficeTier,
          approval: clamp(state.president.approval + 6, 0, 100),
          politicalCapital: state.president.politicalCapital + 15,
        },
        careerHistory: updatedHistory,
        logs: appendLog(
          state.logs,
          state.week,
          state.day,
          `PROMOSI BERHASIL! Tahun ${state.currentYear}, Anda resmi dilantik menjadi ${nextMeta.title} (${state.election.projectedVoteShare}% suara)!`,
          'success'
        ),
        netizenFeed: appendPost(
          state.netizenFeed,
          state.week,
          state.day,
          '@berita_nasional',
          `SEJARAH BARU: ${state.president.name} resmi naik pangkat menjadi ${nextMeta.title} di usia ${state.president.age} tahun!`,
          'positive',
          4100
        ),
      };
    }

    if (choice === 'accept' && !won) {
      return {
        ...state,
        election: null,
        factions: applyFactions(state.factions, { public: -4, parliament: -4 }),
        logs: appendLog(
          state.logs,
          state.week,
          state.day,
          `Kalah dalam pencalonan ${nextMeta.title} (${state.election.projectedVoteShare}% suara). Anda tetap melanjutkan jabatan saat ini untuk membangun kekuatan lagi.`,
          'warning'
        ),
      };
    }
  }

  if (choice === 'accept') {
    if (won) {
      const provinces = state.map.provinces.map((p) => ({
        ...p,
        unrest: clamp(p.unrest - 22, 0, 100),
        support: clamp(p.support + 8, 0, 100),
      }));
      return {
        ...state,
        election: null,
        nextRegularElectionWeek: state.week + 52,
        president: {
          ...state.president,
          approval: clamp(state.president.approval + 10, 0, 100),
        },
        factions: applyFactions(state.factions, { public: 15, parliament: 12 }),
        map: { ...state.map, provinces },
        logs: appendLog(
          state.logs,
          state.week,
          state.day,
          `MENANG PEMILU (${state.election.projectedVoteShare}% suara)! Mandat diperpanjang dan demo mereda.`,
          'success'
        ),
        netizenFeed: appendPost(
          state.netizenFeed,
          state.week,
          state.day,
          '@kpu_fiktif',
          `HASIL RESMI: ${state.president.name} memenangkan Pemilu dengan ${state.election.projectedVoteShare}% suara sah!`,
          'positive',
          3200
        ),
      };
    }

    return {
      ...state,
      election: { ...state.election, resolved: true },
      gameOver: buildGameOver(
        state,
        'election_lost',
        'KALAH PEMILU — TURUN TERHORMAT',
        `${state.president.name} Menyerahkan Jabatan Secara Damai`,
        `Dalam ${state.election.type === 'snap_protest' ? 'Pemilu Darurat akibat tekanan massa' : 'Pemilu Reguler'}, perolehan suara hanya ${state.election.projectedVoteShare}%. Anda mundur secara terhormat di usia ${state.president.age} tahun setelah ${state.totalYearsServed} tahun mengabdi.`
      ),
    };
  }

  // Refuse election / declare emergency
  const rng = new SeededRNG(state.seed + state.week * 19);
  const militarySupport = state.factions.military;
  const newAxis: IdeologyAxis = {
    authority: clamp(state.axis.authority + 45, -100, 100),
    economy: state.axis.economy,
  };

  if (militarySupport < 40 || rng.next() > 0.65) {
    return {
      ...state,
      election: { ...state.election, resolved: true },
      gameOver: buildGameOver(
        state,
        'revolution',
        'DIGULINGKAN REVOLUSI RAKYAT!',
        `Penolakan Pemilu Memicu Kebangkitan Massa di ${state.countryName}`,
        `Setelah menolak Pemilu dan mendeklarasikan keadaan darurat, massa mengepung kantor kekuasaan. Karir berakhir di minggu ke-${state.week} (usia ${state.president.age} thn).`
      ),
    };
  }

  const provinces = state.map.provinces.map((p) => ({
    ...p,
    unrest: clamp(p.unrest + 15, 0, 100),
  }));

  return {
    ...state,
    election: null,
    axis: newAxis,
    ideology: deriveIdeologyFromAxis(newAxis),
    economy: { ...state.economy, censorshipActive: true },
    factions: applyFactions(state.factions, { public: -25, parliament: -30, military: 8 }),
    map: { ...state.map, provinces },
    logs: appendLog(
      state.logs,
      state.week,
      state.day,
      'DEKRIT DARURAT: Pemilu dibatalkan dengan dukungan aparat! Ideologi bergeser ke Otoriter.',
      'crisis'
    ),
  };
}

export function advanceDay(state: GameState): GameState {
  const check = canAdvanceDay(state);
  if (!check.ok) return state;

  const next: GameState = { ...state, dayActionDone: false, midweekEvent: null };

  if (state.day < 7) {
    const nextDay = (state.day + 1) as DayOfWeek;
    next.day = nextDay;

    if (nextDay === 6) {
      const rng = new SeededRNG(state.seed + state.week * 47 + 6);
      const questions = buildBroadcastQuestions(next, rng);
      const addedBroadcastIds = questions
        .map((q) => q.templateId)
        .filter((id): id is string => Boolean(id));
      next.recentBroadcastIds = [...(state.recentBroadcastIds ?? []), ...addedBroadcastIds].slice(-18);
      next.broadcast = {
        questions,
        currentIndex: 0,
        completed: false,
        totalApprovalGain: 0,
        totalViralGain: 0,
        lastFeedback: null,
      };
    } else {
      const pulseRng = new SeededRNG(state.seed + state.week * 59 + nextDay * 17);
      const pulse = generateDailyPulse(next, pulseRng);
      if (pulse.log) {
        next.logs = appendLog(next.logs, next.week, nextDay, pulse.log.text, pulse.log.type);
      }
      if (pulse.post) {
        next.netizenFeed = appendPost(
          next.netizenFeed,
          next.week,
          nextDay,
          pulse.post.handle,
          pulse.post.text,
          pulse.post.sentiment,
          pulse.post.likes
        );
      }
      if (nextDay === 2 || nextDay === 3 || nextDay === 5) {
        next.midweekEvent = buildMidweekEvent(
          next,
          nextDay,
          new SeededRNG(state.seed + state.week * 89 + nextDay * 23)
        );
      }
    }
    return evaluateTriggers(next);
  }

  return processWeeklyRollover(next);
}

export function fastForwardToDecision(state: GameState): GameState {
  let curr = state;
  for (let guard = 0; guard < 7; guard++) {
    const check = canAdvanceDay(curr);
    if (!check.ok) break;
    curr = advanceDay(curr);
    if (curr.day === 1 || curr.day === 6 || curr.election || curr.gameOver) {
      break;
    }
  }
  return curr;
}

function processWeeklyRollover(state: GameState): GameState {
  const nextWeek = state.week + 1;
  const nextWeekOfYear = ((nextWeek - 1) % 52) + 1;
  const isNewYear = nextWeekOfYear === 1;
  const rng = new SeededRNG(state.seed + nextWeek * 73);
  const synergy = getCabinetSynergy(state.cabinet, state.ideology, state.careerTier);
  const tenureMods = getTenureModifiers(state);

  // Annual aging & tenure progression (every 52 weeks)
  let currentYear = state.currentYear;
  let age = state.president.age;
  let totalYearsServed = state.totalYearsServed;
  let tenureInCurrentTier = state.tenureInCurrentTier;
  let health = state.president.health;
  let skills = { ...state.president.skills };
  let logs = [...state.logs];

  if (isNewYear) {
    currentYear += 1;
    age += 1;
    totalYearsServed += 1;
    tenureInCurrentTier += 1;
    skills = {
      leadership: Math.min(20, skills.leadership + 1),
      rhetoric: Math.min(20, skills.rhetoric + (state.totalViralScore > 80 ? 1 : 0)),
      economics: Math.min(20, skills.economics + (state.economy.gdpGrowth >= 4 ? 1 : 0)),
      intrigue: skills.intrigue,
    };
    if (age >= 65 && state.president.stress >= 70) {
      health = clamp(health - 8, 0, 100);
    }
    logs = appendLog(
      logs,
      nextWeek,
      1,
      `TAHUN BARU ${currentYear}: Usia kini ${age} thn · Total mengabdi ${totalYearsServed} thn (+1 Kepemimpinan).`,
      'info'
    );
  }

  const ageMods = getAgeModifiers(age);

  // 1. Focus Tree progress
  let activeFocus = state.activeFocus ? { ...state.activeFocus } : null;
  const completedFocusIds = [...state.completedFocusIds];
  let axis = { ...state.axis };
  let treasury = state.economy.treasury;
  let gdpGrowth = state.economy.gdpGrowth;
  let inflation = state.economy.inflation;
  let approval = state.president.approval;
  let politicalCapital = state.president.politicalCapital;
  let factions = { ...state.factions };
  let geopolitics = { ...state.geopolitics };
  let provinces = state.map.provinces.map((p) => ({ ...p }));

  if (activeFocus) {
    activeFocus.progressWeeks += 1;
    if (activeFocus.progressWeeks >= activeFocus.totalWeeks) {
      const node = FOCUS_TREE_NODES.find((n) => n.id === activeFocus!.nodeId);
      if (node) {
        completedFocusIds.push(node.id);
        const ef = node.effects;
        axis = {
          authority: clamp(axis.authority + (ef.authorityDelta ?? 0), -100, 100),
          economy: clamp(axis.economy + (ef.economyDelta ?? 0), -100, 100),
        };
        treasury += ef.treasuryDelta ?? 0;
        gdpGrowth += ef.gdpDelta ?? 0;
        inflation += ef.inflationDelta ?? 0;
        approval = clamp(approval + (ef.approvalDelta ?? 0), 0, 100);
        politicalCapital += ef.politicalCapitalDelta ?? 0;
        factions = applyFactions(factions, ef.factions);
        geopolitics = applyGeopolitics(geopolitics, ef.geopolitics);
        if (ef.unrestDelta) {
          provinces = provinces.map((p) => ({ ...p, unrest: clamp(p.unrest + ef.unrestDelta!, 0, 100) }));
        }
        logs = appendLog(logs, nextWeek, 1, `FOCUS SELESAI: "${node.title}"`, 'success');
      }
      activeFocus = null;
    }
  }

  // 2. Economy tick + Debt interest + Tenure bonus
  const tierScale = state.careerTier * 0.35 + 0.35;
  const taxIncome =
    (state.economy.taxRate === 'high' ? 20 : state.economy.taxRate === 'balanced' ? 14 : 9) * tierScale;
  const subCost =
    (state.economy.subsidyLevel === 'generous' ? 13 : state.economy.subsidyLevel === 'moderate' ? 7 : 3) *
    tierScale;
  const techBonus = state.ideology === 'technocrat' ? 1.15 : 1.0;
  const cabinetOutput =
    ((synergy.avgCompetence + tenureMods.experienceBonus) / 12) * techBonus;
  const interestCost = (state.economy.debt * (state.economy.interestRate / 100)) / 52;
  const netBudget = taxIncome + 4 * cabinetOutput * tierScale - subCost - synergy.salaryCost - interestCost;
  treasury = Math.round((treasury + netBudget) * 10) / 10;

  if (state.economy.subsidyLevel === 'generous' && treasury < 15) {
    inflation = clamp(Number((inflation + 0.4).toFixed(1)), 0.5, 25);
  } else if (cabinetOutput > 1.05) {
    inflation = clamp(Number((inflation - 0.1).toFixed(1)), 0.5, 25);
  }

  // 3. Minister aging, retirement, chemistry & scandals
  const nextCabinet = state.cabinet.map((slot) => {
    if (!slot.minister) return slot;
    const m = { ...slot.minister };
    if (isNewYear) {
      m.age += 1;
      if (m.age >= 68 && rng.next() < 0.35) {
        logs = appendLog(
          logs,
          nextWeek,
          1,
          `PENSIUN USIA: ${m.name} (${m.age} thn) pensiun terhormat dari ${slot.title}.`,
          'warning'
        );
        return { ...slot, minister: null };
      }
    }

    const ideologyClash =
      (state.ideology === 'reformist' && m.ideology === 'authoritarian') ||
      (state.ideology === 'socialist' && m.ideology === 'technocrat');

    m.morale = clamp(m.morale + (ideologyClash ? -5 : 1), 0, 100);

    const hasAntiGraft = completedFocusIds.includes('sec-anti-graft');
    if (m.attributes.integrity <= 6 && !m.scandalExposed) {
      const chance = hasAntiGraft ? 0.04 : 0.08;
      if (rng.next() < chance) {
        m.scandalExposed = true;
        approval = clamp(approval - 7, 0, 100);
        factions = applyFactions(factions, { public: -8, parliament: -5 });
        logs = appendLog(
          logs,
          nextWeek,
          1,
          `SKANDAL KORUPSI: ${m.name} (${slot.title}) tertangkap media bermain proyek!`,
          'crisis'
        );
      }
    }

    if (m.attributes.loyalty <= 4 && m.morale <= 25 && rng.next() < 0.3) {
      approval = clamp(approval - 5, 0, 100);
      logs = appendLog(
        logs,
        nextWeek,
        1,
        `PEMBELOTAN: ${m.name} membocorkan dokumen rahasia lalu mundur!`,
        'crisis'
      );
      return { ...slot, minister: null };
    }

    m.targetActive = false;
    return { ...slot, minister: m };
  });

  // 4. Province unrest drift (affected by honeymoon vs incumbent fatigue!)
  const unrestDrift =
    (inflation > 6 ? 4 : -1) +
    (state.economy.subsidyLevel === 'minimal' ? 3 : state.economy.subsidyLevel === 'generous' ? -3 : 0) +
    (state.ideology === 'authoritarian' && gdpGrowth < 3 ? 3 : 0) +
    (state.economy.censorshipActive ? -2 : 0) +
    (synergy.vacantCount > 0 ? 2 : 0) +
    (tenureMods.honeymoonActive ? -2 : 0) +
    (tenureMods.incumbentFatigue && approval < 60 ? 2 : 0);

  provinces = provinces.map((p) => ({
    ...p,
    unrest: clamp(p.unrest + unrestDrift + rng.int(-2, 2), 0, 100),
    support: clamp(p.support + (approval >= 55 ? 1 : -2), 0, 100),
  }));

  const highStressWeeks = state.president.stress >= 90 ? state.highStressWeeks + 1 : 0;
  const newIdeology = deriveIdeologyFromAxis(axis);

  // Weekly personal salary & Lifestyle/Health upkeep
  const weeklySalary = state.careerTier === 4 ? 8 : state.careerTier === 3 ? 5 : state.careerTier === 2 ? 3 : 1.5;
  const personalWealth = Number((state.president.personalWealth + weeklySalary).toFixed(1));
  if (state.president.lifestyleLevel === 3 && age >= 60) {
    health = clamp(health + 1, 0, 100);
  }

  // Geopolitical trade sanction check at Tier 4
  if (state.careerTier === 4 && (geopolitics.west < 20 || geopolitics.east < 20)) {
    gdpGrowth = Math.max(-3, Number((gdpGrowth - 0.3).toFixed(1)));
    inflation = clamp(Number((inflation + 0.2).toFixed(1)), 0.5, 25);
    logs = appendLog(
      logs,
      nextWeek,
      1,
      'TEKANAN GEOPOLITIK: Relasi blok asing sangat rendah (<20%), ekspor melambat!',
      'warning'
    );
  }

  // Investigation Heat decay or "Istana Leaks" explosion
  let investigationHeat = clamp(
    state.investigationHeat - (state.economy.censorshipActive ? 1 : 4),
    0,
    100
  );
  if (investigationHeat >= 85) {
    investigationHeat = 35;
    approval = clamp(approval - 12, 0, 100);
    factions = applyFactions(factions, { public: -14, parliament: -10 });
    logs = appendLog(
      logs,
      nextWeek,
      1,
      'ISTANA LEAKS! Media investigasi membocorkan dokumen rahasia (-12% Approval, -14 Rakyat)!',
      'crisis'
    );
  }

  const nextState: GameState = {
    ...state,
    week: nextWeek,
    weekOfYear: nextWeekOfYear,
    currentYear,
    totalYearsServed,
    tenureInCurrentTier,
    day: 1,
    dayActionDone: false,
    weeklyClipCreated: false,
    buzzerOpsActive: false,
    diplomacyDoneThisWeek: false,
    investigationHeat,
    ideology: newIdeology,
    axis,
    factions,
    geopolitics,
    economy: {
      ...state.economy,
      treasury,
      gdpGrowth: Number(gdpGrowth.toFixed(1)),
      inflation,
    },
    president: {
      ...state.president,
      age,
      health,
      personalWealth,
      maxStamina: ageMods.maxStamina,
      skills,
      approval,
      politicalCapital: politicalCapital + 2 + tenureMods.experienceBonus,
      stamina: clamp(state.president.stamina + 10, 0, ageMods.maxStamina),
    },
    cabinet: nextCabinet,
    map: { ...state.map, provinces },
    completedFocusIds,
    activeFocus,
    broadcast: null,
    midweekEvent: null,
    highStressWeeks,
    logs,
    historySnapshots: [
      ...state.historySnapshots,
      {
        week: nextWeek,
        approval,
        treasury,
        inflation,
        unrest: Math.round(
          provinces.reduce((s, p) => s + p.unrest, 0) / Math.max(1, provinces.length)
        ),
        debt: state.economy.debt,
      },
    ].slice(-28),
    lastWeeklySummary: `Minggu ${state.week} (${currentYear}) · Kas ${netBudget >= 0 ? '+' : ''}${netBudget.toFixed(1)}M · Utang ${state.economy.debt}M · Usia ${age} thn.`,
  };

  nextState.inbox = buildWeeklyInbox(nextState, rng.fork('inbox'));
  const inboxTemplateIds = nextState.inbox
    .map((m) => m.templateId)
    .filter((id): id is string => Boolean(id));
  nextState.recentStoryIds = [...(state.recentStoryIds ?? []), ...inboxTemplateIds].slice(-16);

  // Consume one-shot consequence flags once their follow-up arc triggers
  const arcFlagMap: Record<string, string> = {
    'arc-coverup-leak': 'coverup_done',
    'arc-audit-retaliation': 'audit_done',
    'arc-blunder-fallout': 'blunder_done',
    'arc-loan-scrutiny': 'loan_taken',
    'arc-reshuffle-turmoil': 'reshuffle_done',
    'arc-tax-shock': 'tax_changed',
  };
  const consumed = new Set(
    inboxTemplateIds.map((id) => arcFlagMap[id]).filter((f): f is string => Boolean(f))
  );
  if (consumed.size > 0 && nextState.storyFlags) {
    nextState.storyFlags = nextState.storyFlags.filter((f) => !consumed.has(f));
  }

  // Regular election every 52 weeks in Democracy (if tenure >= 10 years -> Term Limit forced move or authoritarian shift)
  if (
    nextState.ideology === 'reformist' &&
    nextWeek >= nextState.nextRegularElectionWeek &&
    !nextState.election
  ) {
    const termLimitReached = !nextState.termLimitRemoved && nextState.tenureInCurrentTier >= 10;
    nextState.election = buildElection(
      nextState,
      'regular',
      termLimitReached
        ? `BATAS 2 PERIODE (10 Tahun) tercapai di jabatan ini! Pemilu ulang digelar atau ubah sistem pemerintahan.`
        : `Akhir periode jabatan tahunan (${currentYear}) — Pemilu Reguler digelar.`
    );
  }

  return evaluateTriggers(nextState);
}

function buildElection(state: GameState, type: ElectionState['type'], reason: string): ElectionState {
  const avgSupport =
    state.map.provinces.reduce((s, p) => s + p.support, 0) / Math.max(1, state.map.provinces.length);
  const projected = clamp(
    Math.round(state.president.approval * 0.55 + state.factions.public * 0.25 + avgSupport * 0.2),
    12,
    88
  );
  const rng = new SeededRNG(state.seed + state.week * 61);
  const { rival, debateRounds } = generateRivalAndDebate(state, rng);
  return {
    active: true,
    type,
    reason,
    projectedVoteShare: projected,
    rival,
    debateRounds,
    debateRoundIndex: 0,
    debateCompleted: false,
    lastCrowdReaction: null,
    resolved: false,
  };
}

/**
 * Evaluates overthrow conditions, age-related health collapse, and protest-triggered Snap Elections.
 */
export function evaluateTriggers(state: GameState): GameState {
  if (state.gameOver) return state;
  const avgUnrest = getAverageUnrest(state);

  // 0. Health / Old Age Collapse
  if (state.president.health <= 10 || (state.president.age >= 75 && state.highStressWeeks >= 2)) {
    return {
      ...state,
      gameOver: buildGameOver(
        state,
        'retired_or_deceased',
        'PENSIUN PAKSA / KRISIS KESEHATAN',
        `${state.president.name} (Usia ${state.president.age} Thn) Berhenti Demi Kesehatan`,
        `Faktor usia (${state.president.age} tahun) dan tekanan jabatan selama ${state.totalYearsServed} tahun pengabdian membuat dokter kepresidenan memaksa Anda meletakkan jabatan.`
      ),
    };
  }

  // 1. Military Coup (Tier 3-4)
  if (state.careerTier >= 3 && state.factions.military <= 10) {
    return {
      ...state,
      gameOver: buildGameOver(
        state,
        'military_coup',
        'KUDETA MILITER!',
        `Aparat Mengambil Alih Kekuasaan di ${state.countryName}`,
        `Kekecewaan aparat mencapai titik didih (Militer ${state.factions.military}%). Kekuasaan Anda digulingkan pada tahun ${state.currentYear} (usia ${state.president.age} thn).`
      ),
    };
  }

  // 2. Impeachment (Democracy / Reformist, Tier 2+)
  if (state.careerTier >= 2 && state.ideology === 'reformist' && state.factions.parliament <= 10) {
    return {
      ...state,
      gameOver: buildGameOver(
        state,
        'impeachment',
        'PEMAKZULAN PARLEMEN!',
        `Mosi Tidak Percaya Melengserkan ${state.president.name}`,
        `Parlemen/DPRD berbalik melawan (Dukungan ${state.factions.parliament}%). Hak angket mengakhiri masa jabatanmu pada minggu ke-${state.week}.`
      ),
    };
  }

  // 3. Economic Bankruptcy or Total Burnout
  if (state.economy.treasury <= -45 || state.highStressWeeks >= 3) {
    return {
      ...state,
      gameOver: buildGameOver(
        state,
        'economic_burnout',
        state.economy.treasury <= -45 ? 'KAS BANGKRUT TOTAL!' : 'BURNOUT TOTAL!',
        state.economy.treasury <= -45
          ? `Anggaran ${state.countryName} Kolaps & Gagal Bayar`
          : `${state.president.name} Tumbang Kelelahan`,
        state.economy.treasury <= -45
          ? `Defisit anggaran menembus ${state.economy.treasury}M dengan utang ${state.economy.debt}M sehingga pemerintahan lumpuh.`
          : `Stres ekstrem di atas 90% selama 3 minggu berturut-turut memaksa pengunduran diri pada minggu ke-${state.week}.`
      ),
    };
  }

  // 4. Revolution if Unrest >= 92
  if (avgUnrest >= 92 || state.factions.public <= 5) {
    return {
      ...state,
      gameOver: buildGameOver(
        state,
        'revolution',
        'REVOLUSI RAKYAT!',
        `Kantor Pemerintahan Diduduki Massa`,
        `Kerusuhan mencapai ${avgUnrest}% dan rakyat kehilangan kepercayaan total. Kekuasaan runtuh di tahun ${state.currentYear} (usia ${state.president.age} thn).`
      ),
    };
  }

  // 5. Snap Election triggered by big protests demanding resignation!
  if (!state.election && (avgUnrest >= 75 || state.factions.public <= 25)) {
    return {
      ...state,
      election: buildElection(
        state,
        'snap_protest',
        `GELOMBANG DEMO MENUNTUT MUNDUR! (Unrest ${avgUnrest}%, Rakyat ${state.factions.public}%)`
      ),
      logs: appendLog(
        state.logs,
        state.week,
        state.day,
        'DARURAT POLITIK: Massa turun ke jalan menuntut mundur — Pemilu Darurat dipicu!',
        'crisis'
      ),
      netizenFeed: appendPost(
        state.netizenFeed,
        state.week,
        state.day,
        '@koalisi_rakyat',
        `DEMO BESAR! Warga menuntut PEMILU SEKARANG! #TurunSekarang`,
        'negative',
        4800
      ),
    };
  }

  return state;
}

function buildGameOver(
  state: GameState,
  reason: GameOverState['reason'],
  title: string,
  headline: string,
  summary: string
): GameOverState {
  return {
    reason,
    title,
    headline,
    summary,
    epithet: computeLegacyEpithet(state, reason),
    weeksSurvived: state.week,
    yearsServed: state.totalYearsServed,
    finalAge: state.president.age,
    highestTier: state.careerTier,
  };
}
