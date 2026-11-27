export type IdeologyId = 'reformist' | 'authoritarian' | 'socialist' | 'technocrat';

export type FactionId = 'public' | 'parliament' | 'military' | 'oligarch';

export type CabinetSizeOption = 4 | 6 | 8;

export type CareerTier = 1 | 2 | 3 | 4;

export type BackgroundOrigin =
  | 'activist'
  | 'bureaucrat'
  | 'party_cadre'
  | 'military_vet'
  | 'tycoon';

export type DayOfWeek = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type ProvinceRole =
  | 'capital'
  | 'industrial'
  | 'agrarian'
  | 'port'
  | 'mining'
  | 'border';

export type ProvinceProjectType = 'infrastructure' | 'industry' | 'welfare' | 'security';

export type MinisterOrigin = 'coalition' | 'professional' | 'loyalist';

export type MediaStance = 'firm' | 'populist' | 'technocrat' | 'satire';

export type OfficeTier = 1 | 2 | 3 | 4;

export interface AvatarConfig {
  skinTone: string;
  hairStyle: 'neat' | 'parted' | 'curly' | 'bald' | 'bob';
  hairColor: string;
  suitColor: string;
  tieColor: string;
  glasses: boolean;
}

export interface FlagConfig {
  primaryColor: string;
  secondaryColor: string;
  emblem: 'star' | 'eagle' | 'shield' | 'gear';
}

export interface IdeologyAxis {
  /** -100 = Kebebasan Penuh, +100 = Otoritas Terpusat */
  authority: number;
  /** -100 = Ekonomi Negara/Sosialis, +100 = Pasar Bebas/Korporat */
  economy: number;
}

export interface Factions {
  public: number;
  parliament: number;
  military: number;
  oligarch: number;
}

export interface Geopolitics {
  west: number;
  east: number;
  regional: number;
}

export interface PoliticianSkills {
  leadership: number;
  rhetoric: number;
  economics: number;
  intrigue: number;
}

export interface CareerHistoryEntry {
  tier: CareerTier;
  roleTitle: string;
  jurisdictionName: string;
  startYear: number;
  endYear: number | null;
  outcome: 'active' | 'promoted' | 'completed_term' | 'overthrown';
}

export interface WeeklyMetricSnapshot {
  week: number;
  approval: number;
  treasury: number;
  inflation: number;
  unrest: number;
  debt: number;
}

export interface ParliamentParty {
  id: string;
  name: string;
  shortName: string;
  color: string;
  seats: number; // total across parties = 100
  ideology: IdeologyId;
  inCoalition: boolean;
  relation: number; // 0-100
}

export interface RivalCandidate {
  name: string;
  age: number;
  partyName: string;
  ideology: IdeologyId;
  avatar: AvatarConfig;
  weakness: 'Skandal Proyek' | 'Pro-Oligarki' | 'Minim Pengalaman' | 'Janji Populis Kosong';
  slogan: string;
}

export interface DebateRound {
  round: number;
  topic: string;
  rivalAttack: string;
  options: Array<{
    id: string;
    label: string;
    strategy: 'attack_weakness' | 'track_record' | 'viral_rebuttal';
    voteDelta: number;
    viralDelta: number;
    stressDelta: number;
    crowdReaction: string;
  }>;
}

export type StartingScenario = 'normal' | 'inflation_crisis' | 'corrupt_legacy';

export type LifestyleLevel = 1 | 2 | 3;

export type DiplomacyActionId = 'summit_west' | 'summit_east' | 'regional_trade' | 'imf_loan';

export type BillId =
  | 'bill-wealth-tax'
  | 'bill-press-freedom'
  | 'bill-term-extension'
  | 'bill-cabinet-shrink'
  | 'bill-cabinet-expand';

export interface BillVoteResult {
  billId: BillId;
  title: string;
  passed: boolean;
  yeaSeats: number;
  naySeats: number;
  bypassedByDecree: boolean;
  breakdown: Array<{ shortName: string; seats: number; vote: 'yea' | 'nay' }>;
}

export interface PresidentStats {
  name: string;
  age: number;
  startingAge: number;
  background: BackgroundOrigin;
  stamina: number;
  maxStamina: number;
  stress: number;
  health: number;
  charisma: number;
  approval: number;
  personalPopularity: number;
  politicalCapital: number;
  personalWealth: number;
  lifestyleLevel: LifestyleLevel;
  dynastyCount: number;
  skills: PoliticianSkills;
  officeTier: OfficeTier;
  avatar: AvatarConfig;
}

export interface EconomyState {
  treasury: number;
  debt: number;
  interestRate: number;
  gdpGrowth: number;
  inflation: number;
  taxRate: 'low' | 'balanced' | 'high';
  subsidyLevel: 'minimal' | 'moderate' | 'generous';
  censorshipActive: boolean;
}

export interface MinisterAttributes {
  competence: number;
  loyalty: number;
  charisma: number;
  integrity: number;
  negotiation: number;
}

export interface Minister {
  id: string;
  name: string;
  age: number;
  origin: MinisterOrigin;
  ideology: IdeologyId;
  attributes: MinisterAttributes;
  morale: number;
  traits: string[];
  avatar: AvatarConfig;
  targetActive: boolean;
  scandalExposed: boolean;
}

export interface CabinetSlot {
  id: string;
  title: string;
  sectorLabel: string;
  minister: Minister | null;
}

export interface Province {
  id: string;
  name: string;
  role: ProvinceRole;
  color: string;
  centerX: number;
  centerY: number;
  tileCount: number;
  support: number;
  unrest: number;
  gdpOutput: number;
  infrastructureLevel: number;
  projectsBuilt: ProvinceProjectType[];
  neighbors: string[];
}

export interface ProceduralMap {
  seed: number;
  width: number;
  height: number;
  grid: number[];
  terrain: number[];
  provinces: Province[];
}

export type FocusBranch = 'politics' | 'economy' | 'security';

export interface FocusEffect {
  authorityDelta?: number;
  economyDelta?: number;
  treasuryDelta?: number;
  gdpDelta?: number;
  inflationDelta?: number;
  unrestDelta?: number;
  approvalDelta?: number;
  politicalCapitalDelta?: number;
  factions?: Partial<Factions>;
  geopolitics?: Partial<Geopolitics>;
  unlockFlag?: string;
}

export interface FocusNode {
  id: string;
  branch: FocusBranch;
  minTier: CareerTier;
  title: string;
  description: string;
  durationWeeks: number;
  ideologyBias?: IdeologyId;
  prerequisites: string[];
  effects: FocusEffect;
}

export interface ActiveFocus {
  nodeId: string;
  progressWeeks: number;
  totalWeeks: number;
}

export interface InboxChoice {
  id: string;
  label: string;
  hint: string;
  effects: {
    treasury?: number;
    debt?: number;
    approval?: number;
    stamina?: number;
    stress?: number;
    health?: number;
    politicalCapital?: number;
    unrestAll?: number;
    authority?: number;
    economy?: number;
    factions?: Partial<Factions>;
    targetProvinceId?: string;
    provinceUnrest?: number;
    provinceSupport?: number;
    cabinetMorale?: number;
    logText: string;
    netizenReaction: string;
  };
}

export interface InboxMessage {
  id: string;
  templateId?: string;
  sender: string;
  category: 'crisis' | 'cabinet' | 'parliament' | 'intel';
  title: string;
  body: string;
  mandatory: boolean;
  resolved: boolean;
  choices: InboxChoice[];
}

export interface BroadcastOption {
  id: string;
  label: string;
  tone: MediaStance;
  isBlunder?: boolean;
  approvalDelta: number;
  viralDelta: number;
  cabinetMoraleDelta: number;
  politicalCapitalDelta?: number;
  factionsDelta: Partial<Factions>;
  stressDelta: number;
  netizenReply: string;
  hostReaction?: string;
}

export interface BroadcastQuestion {
  id: string;
  templateId?: string;
  topicTag?: string;
  contextNote?: string;
  outlet: string;
  reporter: string;
  question: string;
  options: BroadcastOption[];
}

export interface BroadcastFeedback {
  reporter: string;
  outlet: string;
  optionLabel: string;
  netizenReply: string;
  hostReaction?: string;
  approvalDelta: number;
  viralDelta: number;
  isBlunder?: boolean;
}

export interface BroadcastSession {
  questions: BroadcastQuestion[];
  currentIndex: number;
  completed: boolean;
  totalApprovalGain: number;
  totalViralGain: number;
  lastFeedback?: BroadcastFeedback | null;
}

export interface NetizenPost {
  id: string;
  handle: string;
  sentiment: 'positive' | 'negative' | 'satire';
  text: string;
  likes: number;
  week: number;
  day: DayOfWeek;
}

export interface WeeklyLogEntry {
  id: string;
  week: number;
  day: DayOfWeek;
  text: string;
  type: 'info' | 'warning' | 'crisis' | 'success';
}

export interface ElectionState {
  active: boolean;
  type: 'regular' | 'snap_protest' | 'promotion_campaign';
  targetTier?: CareerTier;
  reason: string;
  projectedVoteShare: number;
  rival: RivalCandidate;
  debateRounds: DebateRound[];
  debateRoundIndex: number;
  debateCompleted: boolean;
  lastCrowdReaction: string | null;
  resolved: boolean;
}

export type OverthrowReason =
  | 'revolution'
  | 'military_coup'
  | 'impeachment'
  | 'election_lost'
  | 'economic_burnout'
  | 'retired_or_deceased';

export interface GameOverState {
  reason: OverthrowReason;
  title: string;
  headline: string;
  summary: string;
  epithet: string;
  weeksSurvived: number;
  yearsServed: number;
  finalAge: number;
  highestTier: CareerTier;
}

export interface CountrySetupInput {
  countryName: string;
  presidentName: string;
  startingAge: number;
  startingYear: number;
  background: BackgroundOrigin;
  scenario: StartingScenario;
  startingTier: CareerTier;
  startingProvinceIndex: number;
  avatar: AvatarConfig;
  flag: FlagConfig;
  cabinetSize: CabinetSizeOption;
  startingIdeology: IdeologyId;
  mapSeed: number;
}

export interface GameState {
  version: number;
  countryName: string;
  flag: FlagConfig;
  seed: number;
  scenario: StartingScenario;
  week: number;
  weekOfYear: number;
  currentYear: number;
  totalYearsServed: number;
  tenureInCurrentTier: number;
  careerTier: CareerTier;
  homeProvinceId: string;
  day: DayOfWeek;
  dayActionDone: boolean;
  weeklyClipCreated: boolean;
  buzzerOpsActive: boolean;
  buzzerExposureCount: number;
  diplomacyDoneThisWeek: boolean;
  investigationHeat: number; // 0-100
  termLimitRemoved: boolean;
  enactedBillIds: BillId[];
  lastBillVote: BillVoteResult | null;
  president: PresidentStats;
  ideology: IdeologyId;
  axis: IdeologyAxis;
  factions: Factions;
  parliamentParties: ParliamentParty[];
  geopolitics: Geopolitics;
  economy: EconomyState;
  cabinetSize: CabinetSizeOption;
  cabinet: CabinetSlot[];
  candidatePool: Minister[];
  map: ProceduralMap;
  completedFocusIds: string[];
  activeFocus: ActiveFocus | null;
  inbox: InboxMessage[];
  mediaStance: MediaStance;
  broadcast: BroadcastSession | null;
  netizenFeed: NetizenPost[];
  logs: WeeklyLogEntry[];
  historySnapshots: WeeklyMetricSnapshot[];
  careerHistory: CareerHistoryEntry[];
  nextRegularElectionWeek: number;
  election: ElectionState | null;
  gameOver: GameOverState | null;
  highStressWeeks: number;
  totalViralScore: number;
  lastWeeklySummary: string | null;
  recentStoryIds?: string[];
  recentBroadcastIds?: string[];
  storyFlags?: string[];
  midweekEvent?: InboxMessage | null;
  lastActionReaction?: {
    title: string;
    speaker: string;
    text: string;
    tone: 'positive' | 'warning' | 'crisis' | 'info';
  } | null;
}
