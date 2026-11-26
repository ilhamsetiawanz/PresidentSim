import type {
  AvatarConfig,
  BackgroundOrigin,
  BillId,
  BroadcastQuestion,
  CabinetSizeOption,
  CareerTier,
  DebateRound,
  DiplomacyActionId,
  FocusNode,
  GameState,
  IdeologyId,
  InboxMessage,
  LifestyleLevel,
  Minister,
  MinisterOrigin,
  OverthrowReason,
  ParliamentParty,
  PoliticianSkills,
  ProvinceProjectType,
  RivalCandidate,
  StartingScenario,
} from './types';
import { SeededRNG } from './rng';

export const CAREER_TIER_META: Record<
  CareerTier,
  {
    tier: CareerTier;
    title: string;
    jurisdictionLabel: string;
    staffTitle: string;
    defaultSeats: number;
    minAgeForPromotion: number;
    requiredPoliticalCapital: number;
    requiredApproval: number;
    minTenureYears: number;
    baseTreasury: number;
    description: string;
  }
> = {
  1: {
    tier: 1,
    title: 'Kepala Desa / Lurah',
    jurisdictionLabel: 'Kecamatan / Desa',
    staffTitle: 'Perangkat Desa',
    defaultSeats: 2,
    minAgeForPromotion: 24,
    requiredPoliticalCapital: 25,
    requiredApproval: 58,
    minTenureYears: 1,
    baseTreasury: 30,
    description: 'Mulai dari akar rumput. Kelola 2 staf desa, selesaikan keluhan warga, dan kumpulkan modal politik untuk Pilkada.',
  },
  2: {
    tier: 2,
    title: 'Wali Kota / Bupati',
    jurisdictionLabel: 'Kabupaten / Kota',
    staffTitle: 'Kepala Dinas',
    defaultSeats: 4,
    minAgeForPromotion: 28,
    requiredPoliticalCapital: 45,
    requiredApproval: 60,
    minTenureYears: 1,
    baseTreasury: 55,
    description: 'Mengelola 1 provinsi penuh di peta prosedural dengan 4 Kepala Dinas, APBD daerah, dan DPRD lokal.',
  },
  3: {
    tier: 3,
    title: 'Gubernur Provinsi',
    jurisdictionLabel: 'Provinsi & Wilayah',
    staffTitle: 'Pejabat Teras',
    defaultSeats: 5,
    minAgeForPromotion: 32,
    requiredPoliticalCapital: 70,
    requiredApproval: 62,
    minTenureYears: 2,
    baseTreasury: 80,
    description: 'Bintang politik nasional. Mengkoordinasi wilayah, menantang Presiden petahana, dan menggalang dukungan Pilpres.',
  },
  4: {
    tier: 4,
    title: 'Presiden Republik',
    jurisdictionLabel: 'Nasional',
    staffTitle: 'Menteri Kabinet',
    defaultSeats: 6,
    minAgeForPromotion: 35,
    requiredPoliticalCapital: 999,
    requiredApproval: 100,
    minTenureYears: 0,
    baseTreasury: 105,
    description: 'Puncak kekuasaan! Kendalikan seluruh provinsi, kabinet pilihan (4/6/8 kursi), Focus Tree nasional, utang, dan geopolitik.',
  },
};

export const BACKGROUND_META: Record<
  BackgroundOrigin,
  {
    label: string;
    defaultAge: number;
    summary: string;
    skills: PoliticianSkills;
    factionMods: { public: number; parliament: number; military: number; oligarch: number };
    treasuryBonus: number;
    pcBonus: number;
  }
> = {
  activist: {
    label: 'Aktivis & Konten Kreator',
    defaultAge: 26,
    summary: 'Viral di media sosial & dicintai rakyat, tapi dianggap minim pengalaman oleh Parlemen dan Militer.',
    skills: { leadership: 10, rhetoric: 16, economics: 7, intrigue: 9 },
    factionMods: { public: 10, parliament: -6, military: -8, oligarch: -4 },
    treasuryBonus: -5,
    pcBonus: 5,
  },
  bureaucrat: {
    label: 'Teknokrat & Birokrat',
    defaultAge: 34,
    summary: 'Ahli tata kelola anggaran dan data, efisien, tapi gaya bicara kaku di depan netizen.',
    skills: { leadership: 11, rhetoric: 8, economics: 16, intrigue: 10 },
    factionMods: { public: -4, parliament: 4, military: 2, oligarch: 6 },
    treasuryBonus: 12,
    pcBonus: 4,
  },
  party_cadre: {
    label: 'Kader Partai Politik',
    defaultAge: 38,
    summary: 'Kuat di lobi Parlemen & koalisi sejak awal, paham intrik politik praktis.',
    skills: { leadership: 12, rhetoric: 13, economics: 10, intrigue: 15 },
    factionMods: { public: -2, parliament: 12, military: 0, oligarch: 4 },
    treasuryBonus: 5,
    pcBonus: 12,
  },
  military_vet: {
    label: 'Purnawirawan Aparat',
    defaultAge: 46,
    summary: 'Disegani Militer & stabilitas keamanan, namun rawan dicap otoriter oleh netizen.',
    skills: { leadership: 15, rhetoric: 10, economics: 8, intrigue: 12 },
    factionMods: { public: -5, parliament: 0, military: 16, oligarch: 2 },
    treasuryBonus: 0,
    pcBonus: 8,
  },
  tycoon: {
    label: 'Pengusaha Daerah',
    defaultAge: 42,
    summary: 'Modal kas awal melimpah & disukai Oligarki/Bisnis, tetapi publik curiga konflik kepentingan.',
    skills: { leadership: 12, rhetoric: 11, economics: 15, intrigue: 13 },
    factionMods: { public: -6, parliament: 5, military: 0, oligarch: 15 },
    treasuryBonus: 25,
    pcBonus: 6,
  },
};

export const PROVINCE_PROJECTS: Record<
  ProvinceProjectType,
  { label: string; cost: number; desc: string; gdpGain: number; unrestDrop: number; supportGain: number }
> = {
  infrastructure: {
    label: 'Jalan & Irigasi',
    cost: 14,
    desc: 'Naikkan level infrastruktur, GDP lokal +3, dan redam keluhan akses.',
    gdpGain: 3,
    unrestDrop: 6,
    supportGain: 5,
  },
  industry: {
    label: 'Zona Industri / UMKM',
    cost: 18,
    desc: 'Dongkrak output ekonomi lokal +6 GDP, sedikit gesekan buruh (+2 unrest).',
    gdpGain: 6,
    unrestDrop: -2,
    supportGain: 3,
  },
  welfare: {
    label: 'Klinik & Pasar Murah',
    cost: 12,
    desc: 'Tekan unrest wilayah -12% dan naikkan dukungan warga +8%.',
    gdpGain: 1,
    unrestDrop: 12,
    supportGain: 8,
  },
  security: {
    label: 'Pos Keamanan Terpadu',
    cost: 13,
    desc: 'Menjaga ketertiban & menekan potensi kerusuhan (-10% unrest).',
    gdpGain: 0,
    unrestDrop: 10,
    supportGain: -2,
  },
};

export const IDEOLOGY_META: Record<
  IdeologyId,
  {
    label: string;
    short: string;
    color: string;
    badgeBg: string;
    description: string;
    perks: string[];
    risks: string[];
    initialAxis: { authority: number; economy: number };
  }
> = {
  reformist: {
    label: 'Demokrasi Reformis',
    short: 'Reformis',
    color: '#38bdf8',
    badgeBg: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    description: 'Parlemen aktif, pers bebas, pemilu reguler tiap 52 minggu (maks 2 periode berurutan).',
    perks: ['Legitimasi publik stabil', 'Bonus investasi Barat & kepercayaan pasar'],
    risks: ['RUU butuh dukungan Parlemen >= 50%', 'Sensor media terkunci & ada batas 2 periode'],
    initialAxis: { authority: -45, economy: 15 },
  },
  authoritarian: {
    label: 'Nasionalis Otoriter',
    short: 'Otoriter',
    color: '#f43f5e',
    badgeBg: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    description: 'Kekuasaan terpusat, tanpa batas periode, dekrit instan, dan sensor sosmed.',
    perks: ['Kebijakan langsung sah tanpa parlemen', 'Sensor sosmed & bebas batas periode'],
    risks: ['Unrest naik 1.5x lebih cepat saat ekonomi lesu', 'Risiko kudeta/revolusi tinggi'],
    initialAxis: { authority: 55, economy: 10 },
  },
  socialist: {
    label: 'Sosialis Populis',
    short: 'Sosialis',
    color: '#ef4444',
    badgeBg: 'bg-red-500/20 text-red-300 border-red-500/40',
    description: 'Program kesejahteraan rakyat, subsidi besar, pajak progresif.',
    perks: ['Dukungan rakyat & buruh kuat', 'Meredam gejolak harga pangan'],
    risks: ['Oligarki mudah menarik modal saat pajak tinggi', 'APBN cepat defisit'],
    initialAxis: { authority: 5, economy: -55 },
  },
  technocrat: {
    label: 'Teknokrat Korporat',
    short: 'Teknokrat',
    color: '#10b981',
    badgeBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    description: 'Efisiensi birokrasi berbasis data, riset industri, dan deregulasi.',
    perks: ['Output kompetensi kabinet +15%', 'Pertumbuhan GDP lebih kencang'],
    risks: ['Dianggap dingin & kaku di media sosial', 'Sensitif terhadap isu buruh'],
    initialAxis: { authority: 15, economy: 55 },
  },
};

export const LOCAL_STAFF_PORTFOLIOS: Record<
  1 | 2 | 3,
  Array<{ id: string; title: string; sectorLabel: string }>
> = {
  1: [
    { id: 'slot-sec-desa', title: 'Sekretaris Desa / Kelurahan', sectorLabel: 'Administrasi & Kas' },
    { id: 'slot-kam-desa', title: 'Kepala Keamanan & Warga', sectorLabel: 'Ketertiban & Sosial' },
  ],
  2: [
    { id: 'slot-bappeda', title: 'Kepala Bappeda & Keuangan', sectorLabel: 'APBD & Proyek' },
    { id: 'slot-satpol', title: 'Kepala Ketertiban & Perizinan', sectorLabel: 'Keamanan & DPRD' },
    { id: 'slot-dinsos', title: 'Kepala Dinas Sosial & Pangan', sectorLabel: 'Rakyat & Harga' },
    { id: 'slot-diskominfo', title: 'Kepala Humas & Diskominfo', sectorLabel: 'Opini & Netizen' },
  ],
  3: [
    { id: 'slot-sekda', title: 'Sekretaris Daerah Provinsi', sectorLabel: 'Koordinasi Wilayah' },
    { id: 'slot-ekonprov', title: 'Kepala Ekonomi & Investasi', sectorLabel: 'Industri & APBD' },
    { id: 'slot-polprov', title: 'Kepala Politik & Keamanan', sectorLabel: 'Stabilitas & Parpol' },
    { id: 'slot-socprov', title: 'Kepala Kesejahteraan Rakyat', sectorLabel: 'Subsidi & Buruh' },
    { id: 'slot-mediaprov', title: 'Juru Bicara & Media Provinsi', sectorLabel: 'Panggung Nasional' },
  ],
};

export const CABINET_PORTFOLIOS: Record<
  CabinetSizeOption,
  Array<{ id: string; title: string; sectorLabel: string }>
> = {
  4: [
    { id: 'slot-fin', title: 'Menko Perekonomian & Keuangan', sectorLabel: 'APBN & Industri' },
    { id: 'slot-sec', title: 'Menko Polhukam & Keamanan', sectorLabel: 'Stabilitas & Hukum' },
    { id: 'slot-soc', title: 'Menteri Kesejahteraan & Pangan', sectorLabel: 'Rakyat & Subsidi' },
    { id: 'slot-com', title: 'Menteri Media & Transformasi Digital', sectorLabel: 'Opini & Sosmed' },
  ],
  6: [
    { id: 'slot-fin', title: 'Menteri Keuangan', sectorLabel: 'APBN & Inflasi' },
    { id: 'slot-ind', title: 'Menteri Ekonomi & Industri', sectorLabel: 'Pertumbuhan GDP' },
    { id: 'slot-int', title: 'Menteri Dalam Negeri & Keamanan', sectorLabel: 'Unrest & Militer' },
    { id: 'slot-law', title: 'Menteri Hukum & HAM', sectorLabel: 'Legitimasi & Anti-Korupsi' },
    { id: 'slot-com', title: 'Menteri Komunikasi & Media', sectorLabel: 'Sosmed & Pers' },
    { id: 'slot-soc', title: 'Menteri Sosial & Pangan', sectorLabel: 'Rakyat & Subsidi' },
  ],
  8: [
    { id: 'slot-fin', title: 'Menteri Keuangan', sectorLabel: 'APBN & Pajak' },
    { id: 'slot-ind', title: 'Menteri Perindustrian & Dagang', sectorLabel: 'Ekspor & Pabrik' },
    { id: 'slot-int', title: 'Menteri Dalam Negeri', sectorLabel: 'Provinsi & Parlemen' },
    { id: 'slot-def', title: 'Menteri Pertahanan', sectorLabel: 'Loyalitas Militer' },
    { id: 'slot-law', title: 'Menteri Hukum & Keadilan', sectorLabel: 'Anti-Korupsi' },
    { id: 'slot-com', title: 'Menteri Komunikasi & Digital', sectorLabel: 'Netizen & Narasi' },
    { id: 'slot-soc', title: 'Menteri Sosial & Kesejahteraan', sectorLabel: 'Subsidi & Buruh' },
    { id: 'slot-agr', title: 'Menteri Pangan & Energi', sectorLabel: 'Harga Sembako' },
  ],
};

export const FOCUS_TREE_NODES: FocusNode[] = [
  // POLITICS BRANCH
  {
    id: 'pol-mandate',
    branch: 'politics',
    minTier: 1,
    title: 'Piagam Mandat & Konsolidasi',
    description: 'Menyatukan visi tim & jaringan pendukung untuk mengamankan posisi awal.',
    durationWeeks: 1,
    prerequisites: [],
    effects: {
      approvalDelta: 4,
      politicalCapitalDelta: 10,
      factions: { parliament: 5, public: 3 },
    },
  },
  {
    id: 'pol-parliamentsup',
    branch: 'politics',
    minTier: 1,
    title: 'Reformasi Transparansi Publik',
    description: 'Membuka anggaran terbuka & memperkuat demokrasi prosedural.',
    durationWeeks: 2,
    ideologyBias: 'reformist',
    prerequisites: ['pol-mandate'],
    effects: {
      authorityDelta: -18,
      approvalDelta: 6,
      politicalCapitalDelta: 8,
      factions: { public: 8, parliament: 5, oligarch: -4 },
      geopolitics: { west: 8 },
    },
  },
  {
    id: 'pol-decree',
    branch: 'politics',
    minTier: 2,
    title: 'Peraturan Kewenangan Eksekutif',
    description: 'Memusatkan kewenangan pemimpin agar keputusan bisa disahkan cepat tanpa hambatan.',
    durationWeeks: 2,
    ideologyBias: 'authoritarian',
    prerequisites: ['pol-mandate'],
    effects: {
      authorityDelta: 24,
      unrestDelta: 5,
      politicalCapitalDelta: 12,
      factions: { military: 8, parliament: -10, public: -6 },
      geopolitics: { west: -8, east: 6 },
    },
  },
  {
    id: 'pol-welfare-charter',
    branch: 'politics',
    minTier: 2,
    title: 'Deklarasi Kesejahteraan Buruh & Desa',
    description: 'Mengalihkan fokus kebijakan ke jaminan sosial buruh dan subsidi warga kecil.',
    durationWeeks: 2,
    ideologyBias: 'socialist',
    prerequisites: ['pol-parliamentsup'],
    effects: {
      economyDelta: -20,
      treasuryDelta: -14,
      approvalDelta: 8,
      factions: { public: 10, oligarch: -8 },
      geopolitics: { east: 6, west: -4 },
    },
  },
  {
    id: 'pol-techno-council',
    branch: 'politics',
    minTier: 3,
    title: 'Dewan Riset & Teknokrasi',
    description: 'Memberi wewenang penuh ke pakar independen untuk merombak birokrasi.',
    durationWeeks: 2,
    ideologyBias: 'technocrat',
    prerequisites: ['pol-parliamentsup'],
    effects: {
      economyDelta: 18,
      gdpDelta: 0.7,
      factions: { oligarch: 7, parliament: -4, public: -3 },
      geopolitics: { west: 6, regional: 5 },
    },
  },

  // ECONOMY BRANCH
  {
    id: 'eco-audit',
    branch: 'economy',
    minTier: 1,
    title: 'Audit Kas & Kebocoran Anggaran',
    description: 'Menutup pos fiktif dan memperbaiki saldo kas di masa-masa krusial.',
    durationWeeks: 1,
    prerequisites: [],
    effects: {
      treasuryDelta: 20,
      inflationDelta: -0.4,
      politicalCapitalDelta: 6,
      factions: { public: 4, oligarch: -3 },
    },
  },
  {
    id: 'eco-food',
    branch: 'economy',
    minTier: 1,
    title: 'Swasembada Lumbung Pangan',
    description: 'Menekan harga sembako dan meredam keresahan rakyat di daerah agraris.',
    durationWeeks: 2,
    ideologyBias: 'socialist',
    prerequisites: ['eco-audit'],
    effects: {
      treasuryDelta: -12,
      inflationDelta: -0.8,
      unrestDelta: -8,
      factions: { public: 8 },
    },
  },
  {
    id: 'eco-industry',
    branch: 'economy',
    minTier: 2,
    title: 'Koridor Industri & Pelabuhan',
    description: 'Memacu ekspor manufaktur dan logistik antar wilayah.',
    durationWeeks: 2,
    ideologyBias: 'technocrat',
    prerequisites: ['eco-audit'],
    effects: {
      treasuryDelta: -18,
      gdpDelta: 1.1,
      economyDelta: 15,
      factions: { oligarch: 8, public: 3 },
      geopolitics: { regional: 8 },
    },
  },
  {
    id: 'eco-digital',
    branch: 'economy',
    minTier: 3,
    title: 'Pajak Digital & Hilirisasi Tambang',
    description: 'Sumber pendapatan baru dari raksasa teknologi dan ekspor mineral.',
    durationWeeks: 3,
    prerequisites: ['eco-industry', 'eco-food'],
    effects: {
      treasuryDelta: 42,
      gdpDelta: 0.6,
      factions: { oligarch: -6, public: 5 },
    },
  },
  {
    id: 'eco-palace-upgrade',
    branch: 'economy',
    minTier: 2,
    title: 'Modernisasi Kantor & Studio Siaran',
    description: 'Menaikkan fasilitas studio komunikasi politik untuk siaran akhir pekan.',
    durationWeeks: 2,
    prerequisites: ['eco-audit'],
    effects: {
      treasuryDelta: -15,
      approvalDelta: 5,
      politicalCapitalDelta: 8,
    },
  },

  // SECURITY & MEDIA BRANCH
  {
    id: 'sec-media-desk',
    branch: 'security',
    minTier: 1,
    title: 'Tim Narasi & Respon Sosmed',
    description: 'Membangun tim respons cepat menghadapi hoaks dan tagar trending netizen.',
    durationWeeks: 1,
    prerequisites: [],
    effects: {
      approvalDelta: 4,
      politicalCapitalDelta: 6,
      factions: { public: 4 },
    },
  },
  {
    id: 'sec-anti-graft',
    branch: 'security',
    minTier: 2,
    title: 'Satgas Anti-Korupsi Internal',
    description: 'Menekan risiko skandal staf/menteri dan mendongkrak kepercayaan publik.',
    durationWeeks: 2,
    ideologyBias: 'reformist',
    prerequisites: ['sec-media-desk'],
    effects: {
      authorityDelta: -10,
      approvalDelta: 6,
      unrestDelta: -6,
      factions: { public: 7, parliament: -4 },
      unlockFlag: 'anti_graft',
    },
  },
  {
    id: 'sec-cyber-control',
    branch: 'security',
    minTier: 2,
    title: 'Aturan Ketertiban Siber',
    description: 'Mengizinkan pembatasan tagar provokatif di media sosial saat krisis.',
    durationWeeks: 2,
    ideologyBias: 'authoritarian',
    prerequisites: ['sec-media-desk'],
    effects: {
      authorityDelta: 20,
      unrestDelta: -7,
      factions: { military: 7, public: -9 },
      unlockFlag: 'enable_censorship',
    },
  },
  {
    id: 'sec-military-modern',
    branch: 'security',
    minTier: 3,
    title: 'Modernisasi Keamanan & Intelijen',
    description: 'Menaikkan moral aparat keamanan sehingga risiko kudeta turun jauh.',
    durationWeeks: 2,
    prerequisites: ['sec-media-desk'],
    effects: {
      treasuryDelta: -20,
      factions: { military: 14, public: -2 },
    },
  },
  {
    id: 'sec-civic-dialogue',
    branch: 'security',
    minTier: 1,
    title: 'Forum Dialog Warga & Mahasiswa',
    description: 'Meredam ketegangan lewat pertemuan terbuka dengan warga dan aktivis.',
    durationWeeks: 2,
    prerequisites: ['sec-media-desk'],
    effects: {
      unrestDelta: -12,
      approvalDelta: 5,
      factions: { public: 8, oligarch: -3 },
    },
  },
];

const FIRST_NAMES = [
  'Budi',
  'Sari',
  'Hendra',
  'Ratna',
  'Dimas',
  'Lestari',
  'Wahyu',
  'Nadia',
  'Bagus',
  'Kartika',
  'Rizky',
  'Prabowo',
  'Dewi',
  'Arif',
  'Melati',
  'Taufik',
];

const LAST_NAMES = [
  'Santoso',
  'Wijaya',
  'Pratama',
  'Kusuma',
  'Hartono',
  'Siregar',
  'Nugroho',
  'Purnama',
  'Halim',
  'Mahendra',
  'Putri',
  'Gunawan',
];

const MINISTER_TRAITS = [
  'Gila Kerja',
  'Anak Emas Partai',
  'Raja Konten',
  'Teknokrat Dingin',
  'Pemburu Proyek',
  'Anti Kritik',
  'Jago Lobi',
  'Lurus & Jujur',
];

export const SKIN_TONES = ['#f6d2b5', '#e5b88f', '#c9936b', '#9e6b47', '#6c452d'];
export const HAIR_COLORS = ['#111827', '#3f2a1d', '#7c2d12', '#9ca3af', '#ca8a04'];
export const SUIT_COLORS = ['#1e3a8a', '#0f172a', '#374151', '#7f1d1d', '#065f46'];
export const TIE_COLORS = ['#ef4444', '#f59e0b', '#38bdf8', '#10b981', '#e2e8f0'];

export function createRandomAvatar(rng: SeededRNG): AvatarConfig {
  return {
    skinTone: rng.pick(SKIN_TONES),
    hairStyle: rng.pick(['neat', 'parted', 'curly', 'bald', 'bob'] as const),
    hairColor: rng.pick(HAIR_COLORS),
    suitColor: rng.pick(SUIT_COLORS),
    tieColor: rng.pick(TIE_COLORS),
    glasses: rng.next() > 0.55,
  };
}

export function generateMinister(rng: SeededRNG, origin: MinisterOrigin, idPrefix = 'min'): Minister {
  const ideos: IdeologyId[] = ['reformist', 'authoritarian', 'socialist', 'technocrat'];
  const baseBonus = origin === 'professional' ? 3 : 0;
  const loyaltyBase = origin === 'loyalist' ? 14 : origin === 'coalition' ? 8 : 10;
  const integrityBase = origin === 'professional' ? 12 : origin === 'coalition' ? 7 : 10;
  const clampAttr = (v: number) => Math.max(2, Math.min(20, v));

  return {
    id: `${idPrefix}-${rng.int(10000, 99999)}`,
    name: `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`,
    age: rng.int(32, 62),
    origin,
    ideology: rng.pick(ideos),
    attributes: {
      competence: clampAttr(rng.int(8, 17) + baseBonus),
      loyalty: clampAttr(rng.int(loyaltyBase - 3, loyaltyBase + 5)),
      charisma: clampAttr(rng.int(6, 18)),
      integrity: clampAttr(rng.int(integrityBase - 4, integrityBase + 6)),
      negotiation: clampAttr(rng.int(6, 18) + (origin === 'coalition' ? 2 : 0)),
    },
    morale: rng.int(62, 84),
    traits: [rng.pick(MINISTER_TRAITS)],
    avatar: createRandomAvatar(rng),
    targetActive: false,
    scandalExposed: false,
  };
}

export function buildWeeklyInbox(state: GameState, rng: SeededRNG): InboxMessage[] {
  const msgs: InboxMessage[] = [];
  const homeProv =
    state.map.provinces.find((p) => p.id === state.homeProvinceId) ?? state.map.provinces[0];
  const worstProv =
    state.careerTier <= 2
      ? homeProv
      : [...state.map.provinces].sort((a, b) => b.unrest - a.unrest)[0];

  const riskyStaff = state.cabinet.find(
    (s) => s.minister && s.minister.attributes.integrity <= 8 && !s.minister.scandalExposed
  )?.minister;

  if (state.careerTier === 1) {
    const roll = rng.int(1, 2);
    if (roll === 1) {
      msgs.push({
        id: `inbox-desa-road-${state.week}`,
        sender: 'Ketua RW & Warga',
        category: 'crisis',
        title: `Jalan Berlubang & Banjir di ${homeProv.name}`,
        body: `Warga mengunggah video jalan rusak parah dengan tagar #DesaRusak. Sebagai Kades/Lurah, bagaimana tindakanmu?`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'fix-fast',
            label: 'Kerahkan Dana Desa Tambal Jalan (-3M)',
            hint: 'Kas -3M, Approval +5, Modal Politik +4',
            effects: {
              treasury: -3,
              approval: 5,
              politicalCapital: 4,
              targetProvinceId: homeProv.id,
              provinceUnrest: -8,
              provinceSupport: 6,
              factions: { public: 5 },
              logText: `Perbaikan cepat jalan di ${homeProv.name} dipuji warga.`,
              netizenReaction: `Mantap Pak/Bu Lurah, baru diviralin langsung ditambal!`,
            },
          },
          {
            id: 'gotong-royong',
            label: 'Pimpin Kerja Bakti Langsung (Stamina -18)',
            hint: 'Gratis kas, Stamina -18, Viral lokal & Modal Politik +6',
            effects: {
              stamina: -18,
              stress: 6,
              approval: 6,
              politicalCapital: 6,
              targetProvinceId: homeProv.id,
              provinceUnrest: -6,
              factions: { public: 6 },
              logText: `Kades turun langsung ikut kerja bakti bersama warga ${homeProv.name}.`,
              netizenReaction: `Lurah kita ikut ngaduk semen bre! Calon Wali Kota masa depan nih!`,
            },
          },
        ],
      });
    } else {
      msgs.push({
        id: `inbox-desa-market-${state.week}`,
        sender: 'Sekretaris Desa',
        category: 'parliament',
        title: `Sengketa Lahan Pasar Rakyat ${homeProv.name}`,
        body: `Pengusaha lokal ingin membangun ruko di dekat pasar tradisional. Pedagang menolak keras.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'side-traders',
            label: 'Bela Pedagang Pasar & Tolak Ruko',
            hint: 'Rakyat +7, Oligarki -5, Modal Politik +5',
            effects: {
              approval: 4,
              politicalCapital: 5,
              factions: { public: 7, oligarch: -5 },
              logText: 'Kebijakan pro-pedagang kecil menguatkan dukungan akar rumput.',
              netizenReaction: 'Akhirnya pemimpin yang tidak kalah sama tengkulak ruko!',
            },
          },
          {
            id: 'side-biz',
            label: 'Izinkan dengan Bagi Hasil Kas (+10M)',
            hint: 'Kas +10M, Oligarki +8, Rakyat -5',
            effects: {
              treasury: 10,
              approval: -3,
              factions: { oligarch: 8, public: -5 },
              logText: 'Izin ruko menghasilkan pemasukan kas desa +10M.',
              netizenReaction: 'Kas masuk sih, tapi kasihan pedagang kecil tergeser...',
            },
          },
        ],
      });
    }
    return msgs;
  }

  if (riskyStaff && rng.next() < 0.4) {
    msgs.push({
      id: `inbox-scandal-${state.week}`,
      sender: 'Intelijen / Pengawas',
      category: 'cabinet',
      title: `Rumor Proyek Fiktif ${riskyStaff.name}`,
      body: `Media mengendus dugaan markup anggaran di pos ${riskyStaff.name}. Netizen mulai bikin utas viral!`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'audit-open',
          label: 'Buka Audit Transparan',
          hint: '+Approval, +Rakyat & +Modal Politik, tapi Moral Tim & Parlemen turun',
          effects: {
            approval: 5,
            politicalCapital: 5,
            factions: { public: 6, parliament: -5 },
            cabinetMorale: -8,
            logText: `Audit terbuka diperintahkan terhadap ${riskyStaff.name}.`,
            netizenReaction: 'Akhirnya ada yang berani periksa anak buah sendiri! #BersihBersih',
          },
        },
        {
          id: 'cover-up',
          label: 'Redam & Tutupi Lewat Lobi (-8M)',
          hint: 'Moral aman sementara, biaya kas -8M & berisiko bocor',
          effects: {
            treasury: -8,
            approval: -3,
            factions: { oligarch: 3, public: -5 },
            cabinetMorale: 5,
            logText: 'Isu proyek fiktif diredam lewat negosiasi tertutup.',
            netizenReaction: 'Lho kok beritanya tiba-tiba hilang semua? Mencurigakan nih...',
          },
        },
      ],
    });
  } else {
    const crisisRoll = rng.int(1, 3);
    if (crisisRoll === 1) {
      msgs.push({
        id: `inbox-price-${state.week}`,
        sender: 'Dinas / Kementerian Pangan',
        category: 'crisis',
        title: `Lonjakan Harga Pangan di ${worstProv.name}`,
        body: `Inflasi (${state.economy.inflation.toFixed(1)}%) memicu keluhan warga dan mahasiswa di ${worstProv.name}.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'subsidy-op',
            label: 'Kucurkan Operasi Pasar (-12M)',
            hint: 'Kas -12M, Unrest wilayah turun, Rakyat & Modal Politik naik',
            effects: {
              treasury: -12,
              approval: 4,
              politicalCapital: 4,
              targetProvinceId: worstProv.id,
              provinceUnrest: -12,
              provinceSupport: 6,
              factions: { public: 6 },
              logText: `Operasi pasar digelar di ${worstProv.name} dengan dana 12M.`,
              netizenReaction: `Beras murah turun ke ${worstProv.name}! Lumayan lah buat minggu ini.`,
            },
          },
          {
            id: 'import-fast',
            label: 'Buka Keran Pasokan Swasta (+4M)',
            hint: 'Kas +4M, Oligarki senang, tapi rakyat agak kecewa',
            effects: {
              treasury: 4,
              approval: -2,
              targetProvinceId: worstProv.id,
              provinceUnrest: -4,
              factions: { oligarch: 6, public: -4 },
              logText: 'Pemerintah membuka keran pasokan swasta darurat.',
              netizenReaction: 'Solusinya impor lagi, kasihan petani lokal!',
            },
          },
          {
            id: 'blame-weather',
            label: 'Imbau Rakyat Tanam Cabai Sendiri',
            hint: 'Gratis, tapi siap-siap dirujak netizen!',
            effects: {
              approval: -6,
              targetProvinceId: worstProv.id,
              provinceUnrest: 8,
              factions: { public: -8 },
              logText: 'Pernyataan "tanam cabai sendiri" menjadi bahan meme nasional.',
              netizenReaction: 'Pejabat pikir halaman kosan kami seluas halaman gedung dinas?! #CabaiGate',
            },
          },
        ],
      });
    } else if (crisisRoll === 2) {
      msgs.push({
        id: `inbox-parl-${state.week}`,
        sender: state.careerTier < 4 ? 'Ketua Fraksi DPRD' : 'Ketua Fraksi Parlemen',
        category: 'parliament',
        title: 'Tuntutan Dana Aspirasi & Proyek Legislatif',
        body: `Fraksi koalisi meminta tambahan anggaran aspirasi agar pembahasan kebijakan minggu ini berjalan mulus.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'accept-deal',
            label: 'Setujui Kompromi (-10M)',
            hint: 'Parlemen +9, Modal Politik +6, Kas -10M, Rakyat -3',
            effects: {
              treasury: -10,
              politicalCapital: 6,
              factions: { parliament: 9, public: -3 },
              logText: 'Dana aspirasi disetujui demi kestabilan koalisi.',
              netizenReaction: 'Bagi-bagi kue lagi di gedung dewan, rakyat cuma kebagian remahan.',
            },
          },
          {
            id: 'reject-deal',
            label: 'Tolak Tegas di Depan Publik',
            hint: 'Rakyat +6, Approval +4, Parlemen -8',
            effects: {
              approval: 4,
              politicalCapital: 3,
              factions: { public: 6, parliament: -8 },
              logText: 'Permintaan anggaran tambahan dewan ditolak secara terbuka.',
              netizenReaction: 'Gas terus! Jangan mau disandera koalisi!',
            },
          },
        ],
      });
    } else {
      msgs.push({
        id: `inbox-viral-${state.week}`,
        sender: 'Tim Media',
        category: 'intel',
        title: `Tagar Satir Viral: #KerjaAtauNgonten`,
        body: `Video cuplikan rapat dijadikan parodi oleh kreator konten. Usia ${state.president.age} thn ikut dibahas netizen!`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'collab-meme',
            label: 'Ikut Bikin Konten Balasan yang Lucu',
            hint: 'Viralitas, Approval & Modal Politik naik (+Stres 4)',
            effects: {
              approval: 4,
              stress: 4,
              politicalCapital: 5,
              factions: { public: 5, military: -2 },
              logText: 'Membalas parodi netizen dengan video satir elegan.',
              netizenReaction: 'WKWKWK pejabatnya sadar meme! Respect dikit lah.',
            },
          },
          {
            id: 'ignore-work',
            label: 'Abaikan, Fokus Kerja Teknokratis',
            hint: 'Stamina -5, Stabilitas terjaga',
            effects: {
              stamina: -5,
              factions: { military: 2, oligarch: 2 },
              logText: 'Memilih diam dan fokus ke laporan kinerja.',
              netizenReaction: 'Adminnya lagi serius kerja katanya, tumben gak bales.',
            },
          },
        ],
      });
    }
  }

  return msgs;
}

export function buildBroadcastQuestions(state: GameState, rng: SeededRNG): BroadcastQuestion[] {
  const highStress = state.president.stress >= 85;
  const tierMeta = CAREER_TIER_META[state.careerTier];
  const worstProv = [...state.map.provinces].sort((a, b) => b.unrest - a.unrest)[0];

  const q1: BroadcastQuestion = {
    id: `bq-1-${state.week}`,
    outlet: state.careerTier === 1 ? 'Live Warga Kecamatan' : state.careerTier <= 3 ? 'TV Daerah & Podcast' : 'TV Nasional & Live Stream',
    reporter: 'Raka Pratama (Jurnalis)',
    question: `Selamat malam ${state.president.name} (${tierMeta.title}, ${state.president.age} thn). Di tahun ke-${state.tenureInCurrentTier + 1} menjabat, inflasi ${state.economy.inflation.toFixed(1)}% dan keresahan di ${worstProv.name} ${worstProv.unrest}%. Apa sikap Anda?`,
    options: [
      {
        id: 'q1-populist',
        label: '“Kami berdiri bersama rakyat kecil, subsidi dan sidak langsung kami perkuat!”',
        tone: 'populist',
        approvalDelta: state.mediaStance === 'populist' ? 6 : 4,
        viralDelta: 14,
        cabinetMoraleDelta: 2,
        politicalCapitalDelta: 4,
        factionsDelta: { public: 5, oligarch: -3 },
        stressDelta: 4,
        netizenReply: 'Nah gitu dong, langsung turun ke lapangan, jangan cuma di ruangan AC!',
      },
      {
        id: 'q1-tech',
        label: '“Berdasarkan data & disiplin anggaran, kita jaga pertumbuhan ekonomi berkelanjutan.”',
        tone: 'technocrat',
        approvalDelta: state.mediaStance === 'technocrat' ? 4 : 2,
        viralDelta: 6,
        cabinetMoraleDelta: 4,
        politicalCapitalDelta: 3,
        factionsDelta: { oligarch: 5, public: -2 },
        stressDelta: 3,
        netizenReply: 'Bahasa ekonominya tinggi banget bang, yang penting harga mie instan aman!',
      },
      {
        id: 'q1-firm',
        label: '“Ketertiban hukum tidak boleh kalah oleh provokasi. Aparat siap bertindak!”',
        tone: 'firm',
        approvalDelta: state.ideology === 'authoritarian' ? 4 : -2,
        viralDelta: 12,
        cabinetMoraleDelta: 1,
        politicalCapitalDelta: 3,
        factionsDelta: { military: 6, public: -4 },
        stressDelta: 5,
        netizenReply: 'Wah nadanya keras banget malam ini, suasana mulai tegang!',
      },
      ...(highStress
        ? [
            {
              id: 'q1-blunder',
              label: '“Kalau warga tidak puas ya... urus saja sendiri!” (Keceplosan kelelahan)',
              tone: 'satire' as const,
              isBlunder: true,
              approvalDelta: -8,
              viralDelta: 30,
              cabinetMoraleDelta: -6,
              politicalCapitalDelta: -5,
              factionsDelta: { public: -8, parliament: -4 },
              stressDelta: 8,
              netizenReply: 'BRO?! Keceplosan live!! Potong jadi stiker WA!',
            },
          ]
        : [
            {
              id: 'q1-satire',
              label: '“Tenang, saya juga baca komentar netizen tiap malam sambil ngopi, semua kami catat.”',
              tone: 'satire' as const,
              approvalDelta: state.mediaStance === 'satire' ? 5 : 3,
              viralDelta: 20,
              cabinetMoraleDelta: 1,
              politicalCapitalDelta: 4,
              factionsDelta: { public: 4, military: -1 },
              stressDelta: 2,
              netizenReply: 'Wkwk beneran dibaca ternyata komen kita!',
            },
          ]),
    ],
  };

  const vacantCount = state.cabinet.filter((c) => c.minister === null).length;
  const q2: BroadcastQuestion = {
    id: `bq-2-${state.week}`,
    outlet: 'Kanal Politik Netizen',
    reporter: 'Dina Maharani (Host Podcast)',
    question:
      vacantCount > 0
        ? `Ada ${vacantCount} kursi ${tierMeta.staffTitle} yang masih kosong! Apakah tim Anda sedang retak?`
        : `Banyak pengamat menyoroti usia Anda (${state.president.age} thn) dan soliditas ${tierMeta.staffTitle}. Apa target Anda tahun ini?`,
    options: [
      {
        id: 'q2-back-team',
        label: '“Tim kami solid dan berpengalaman! Fokus kami menuntaskan target wilayah.”',
        tone: 'firm',
        approvalDelta: vacantCount > 0 ? -3 : 3,
        viralDelta: 8,
        cabinetMoraleDelta: 8,
        politicalCapitalDelta: 3,
        factionsDelta: { parliament: 3 },
        stressDelta: 3,
        netizenReply: 'Kalau solid buktikan lewat hasil nyata dong!',
      },
      {
        id: 'q2-warn-team',
        label: '“Siapa pun pejabat di bawah saya yang lambat siap-siap dievaluasi!”',
        tone: 'populist',
        approvalDelta: 5,
        viralDelta: 16,
        cabinetMoraleDelta: -6,
        politicalCapitalDelta: 4,
        factionsDelta: { public: 5, parliament: -3 },
        stressDelta: 4,
        netizenReply: 'Waduh anak buahnya langsung keringet dingin nonton live ini!',
      },
    ],
  };

  return rng.next() > 0.5 ? [q1, q2] : [q2, q1];
}

export function createParliamentParties(startingIdeology: IdeologyId): ParliamentParty[] {
  return [
    {
      id: 'p-ref',
      name: 'Partai Reformasi Sipil',
      shortName: 'PRS',
      color: '#38bdf8',
      seats: 28,
      ideology: 'reformist',
      inCoalition: startingIdeology === 'reformist' || startingIdeology === 'technocrat',
      relation: startingIdeology === 'reformist' ? 74 : 52,
    },
    {
      id: 'p-nas',
      name: 'Barisan Nasionalis',
      shortName: 'BN',
      color: '#f43f5e',
      seats: 24,
      ideology: 'authoritarian',
      inCoalition: startingIdeology === 'authoritarian',
      relation: startingIdeology === 'authoritarian' ? 76 : 44,
    },
    {
      id: 'p-bur',
      name: 'Partai Buruh & Tani',
      shortName: 'PBT',
      color: '#ef4444',
      seats: 20,
      ideology: 'socialist',
      inCoalition: startingIdeology === 'socialist' || startingIdeology === 'reformist',
      relation: startingIdeology === 'socialist' ? 78 : 54,
    },
    {
      id: 'p-tek',
      name: 'Aliansi Teknokrat',
      shortName: 'AT',
      color: '#10b981',
      seats: 16,
      ideology: 'technocrat',
      inCoalition: startingIdeology === 'technocrat' || startingIdeology === 'authoritarian',
      relation: startingIdeology === 'technocrat' ? 75 : 58,
    },
    {
      id: 'p-ind',
      name: 'Fraksi Independen',
      shortName: 'IND',
      color: '#a855f7',
      seats: 12,
      ideology: 'reformist',
      inCoalition: false,
      relation: 50,
    },
  ];
}

const WEAKNESSES: RivalCandidate['weakness'][] = [
  'Skandal Proyek',
  'Pro-Oligarki',
  'Minim Pengalaman',
  'Janji Populis Kosong',
];

export function generateRivalAndDebate(
  state: GameState,
  rng: SeededRNG
): { rival: RivalCandidate; debateRounds: DebateRound[] } {
  const rivalIdeos: IdeologyId[] = ['reformist', 'authoritarian', 'socialist', 'technocrat'].filter(
    (i) => i !== state.ideology
  ) as IdeologyId[];
  const rIdeo = rng.pick(rivalIdeos);
  const weakness = rng.pick(WEAKNESSES);
  const rName = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;

  const rival: RivalCandidate = {
    name: rName,
    age: rng.int(34, 62),
    partyName: rIdeo === 'authoritarian' ? 'Koalisi Tegas' : rIdeo === 'socialist' ? 'Front Rakyat' : rIdeo === 'technocrat' ? 'Poros Modern' : 'Aliansi Pembaru',
    ideology: rIdeo,
    avatar: createRandomAvatar(rng.fork('rival')),
    weakness,
    slogan:
      rIdeo === 'socialist'
        ? 'Turunkan harga sembako sekarang juga!'
        : rIdeo === 'technocrat'
        ? 'Saatnya pemimpin berbasis data, bukan drama!'
        : 'Perubahan nyata untuk masa depan!',
  };

  const debateRounds: DebateRound[] = [
    {
      round: 1,
      topic: 'Ekonomi, Inflasi & Lapangan Kerja',
      rivalAttack: `${rival.name}: “Di bawah ${state.president.name}, inflasi mencapai ${state.economy.inflation.toFixed(1)}% dan utang ${state.economy.debt}M! Rakyat butuh solusi, bukan pencitraan.”`,
      options: [
        {
          id: 'd1-attack',
          label: `Serang Balik Kelemahan Rival (${weakness})`,
          strategy: 'attack_weakness',
          voteDelta: 6,
          viralDelta: 15,
          stressDelta: 4,
          crowdReaction: `Penonton bersorak! ${rival.name} terlihat gagap saat isu ${weakness} diungkit live.`,
        },
        {
          id: 'd1-record',
          label: `Pamerkan Pertumbuhan GDP (${state.economy.gdpGrowth}%) & Proyek Nyata`,
          strategy: 'track_record',
          voteDelta: state.economy.gdpGrowth >= 3.8 ? 5 : 1,
          viralDelta: 6,
          stressDelta: 2,
          crowdReaction: 'Pemilih rasional mengangguk setuju melihat data pembangunan.',
        },
        {
          id: 'd1-viral',
          label: 'Balas dengan Punchline Satir yang Memancing Tepuk Tangan',
          strategy: 'viral_rebuttal',
          voteDelta: state.president.skills.rhetoric >= 12 ? 6 : 2,
          viralDelta: 22,
          stressDelta: 3,
          crowdReaction: 'Klip 15 detik debat ini langsung masuk FYP nasional!',
        },
      ],
    },
    {
      round: 2,
      topic: 'Integritas Tim, Usia & Tata Kelola',
      rivalAttack: `${rival.name}: “Rakyat ragu dengan tim di belakang Anda. Apa jaminan Anda tidak tersandera kepentingan elit?”`,
      options: [
        {
          id: 'd2-attack',
          label: `Bongkar Rekam Jejak Pendukung ${rival.partyName}`,
          strategy: 'attack_weakness',
          voteDelta: 5,
          viralDelta: 14,
          stressDelta: 4,
          crowdReaction: 'Debat memanas! Moderasi studio sampai menenangkan pendukung.',
        },
        {
          id: 'd2-record',
          label: `Tonjolkan Pengalaman ${state.totalYearsServed} Tahun Mengabdi & Usia ${state.president.age} Thn`,
          strategy: 'track_record',
          voteDelta: state.totalYearsServed >= 1 ? 5 : 2,
          viralDelta: 8,
          stressDelta: 2,
          crowdReaction: 'Pernyataan tegas soal jam terbang dan stabilitas kepemimpinan.',
        },
        {
          id: 'd2-viral',
          label: 'Tantang Rival Buka Audit Kekayaan Secara Live Besok',
          strategy: 'viral_rebuttal',
          voteDelta: 6,
          viralDelta: 18,
          stressDelta: 3,
          crowdReaction: 'Netizen di live chat langsung spam tagar #BukaAudit!',
        },
      ],
    },
    {
      round: 3,
      topic: 'Pernyataan Penutup (Closing Statement)',
      rivalAttack: `${rival.name}: “Pilih saya jika ingin perubahan total, atau ulangi kesalahan yang sama!”`,
      options: [
        {
          id: 'd3-unity',
          label: '“Mari lanjutkan pembangunan dengan transparansi dan kerja nyata!”',
          strategy: 'track_record',
          voteDelta: 4,
          viralDelta: 10,
          stressDelta: 1,
          crowdReaction: 'Penutupan elegan yang menenangkan pemilih mengambang.',
        },
        {
          id: 'd3-fire',
          label: '“Kami sudah terbukti bekerja dari bawah, bukan sekadar omon-omon!”',
          strategy: 'viral_rebuttal',
          voteDelta: state.careerTier <= 2 || state.totalViralScore > 40 ? 6 : 3,
          viralDelta: 20,
          stressDelta: 3,
          crowdReaction: 'Studio bergemuruh! Survei cepat pasca-debat melonjak!',
        },
      ],
    },
  ];

  return { rival, debateRounds };
}

export function computeLegacyEpithet(state: GameState, reason: OverthrowReason): string {
  const startedFromBottom = state.careerHistory[0]?.tier === 1;
  if (startedFromBottom && state.careerTier === 4) {
    return 'Si Lurah Viral yang Menaklukkan Istana';
  }
  if (reason === 'retired_or_deceased') {
    return 'Negarawan Sepuh Hingga Akhir Hayat';
  }
  if (state.economy.debt >= 120) {
    return 'Arsitek Pembangunan Berbasis Utang';
  }
  if (state.totalViralScore >= 160) {
    return 'Presiden FYP & Raja Konten Politik';
  }
  if (state.ideology === 'authoritarian') {
    return reason === 'military_coup' ? 'Otokrat yang Dikhianati Aparat' : 'Penguasa Tangan Besi';
  }
  if (state.ideology === 'technocrat') {
    return 'Teknokrat Dingin Penggerak Angka';
  }
  if (state.ideology === 'socialist') {
    return 'Pembela Subsidi & Rakyat Kecil';
  }
  if (state.totalYearsServed >= 5) {
    return 'Veteran Republik Lintas Zaman';
  }
  return 'Politisi Reformis Republik';
}

export const SCENARIO_META: Record<
  StartingScenario,
  {
    label: string;
    badge: string;
    description: string;
  }
> = {
  normal: {
    label: 'Negara Normal (Seimbang)',
    badge: 'Standar',
    description: 'Ekonomi stabil, inflasi terkendali 3.4%, cocok untuk membangun karir jangka panjang.',
  },
  inflation_crisis: {
    label: 'Krisis Inflasi 11% & Kas Kering',
    badge: 'Sulit',
    description: 'Inflasi awal 11.2%, kas awal -30%, Unrest +12%, namun mendapat +15 Modal Politik awal.',
  },
  corrupt_legacy: {
    label: 'Warisan Rezim Korup',
    badge: 'Drama',
    description: 'Heat Investigasi awal 45% dan kabinet/staf rawan skandal, tapi kas +20M & rakyat menaruh harapan (+8).',
  },
};

export const LIFESTYLE_META: Record<
  LifestyleLevel,
  {
    level: LifestyleLevel;
    label: string;
    upgradeCost: number;
    sundayStaminaBonus: number;
    sundayStressRelief: number;
    desc: string;
  }
> = {
  1: {
    level: 1,
    label: 'Rumah Dinas Sederhana',
    upgradeCost: 0,
    sundayStaminaBonus: 0,
    sundayStressRelief: 0,
    desc: 'Hunian standar pejabat, hemat dan aman dari sorotan flexing.',
  },
  2: {
    level: 2,
    label: 'Hunian Elit & Asisten Pribadi',
    upgradeCost: 25,
    sundayStaminaBonus: 8,
    sundayStressRelief: 8,
    desc: 'Pemulihan Minggu +8 Stamina & -8% Stres tambahan.',
  },
  3: {
    level: 3,
    label: 'Villa Mewah & Tim Medis Pribadi',
    upgradeCost: 60,
    sundayStaminaBonus: 15,
    sundayStressRelief: 15,
    desc: 'Pemulihan Minggu +15 Stamina, -15% Stres, dan menjaga kesehatan di usia senior.',
  },
};

export const STRATEGIC_BILLS: Array<{
  id: BillId;
  title: string;
  minTier: CareerTier;
  description: string;
  favoredIdeologies: IdeologyId[];
}> = [
  {
    id: 'bill-wealth-tax',
    title: 'RUU Pajak Kekayaan Super-Elit',
    minTier: 2,
    description: 'Kas +28M, geser ekonomi ke kiri (-15), Rakyat +7, Oligarki -10.',
    favoredIdeologies: ['socialist', 'reformist'],
  },
  {
    id: 'bill-press-freedom',
    title: 'RUU Perlindungan Pers & Transparansi',
    minTier: 1,
    description: 'Cabut sensor, turunkan Heat Investigasi -18%, Otoritas -15, Rakyat +10.',
    favoredIdeologies: ['reformist', 'socialist'],
  },
  {
    id: 'bill-term-extension',
    title: 'RUU Hapus Batas Periode Jabatan',
    minTier: 3,
    description: 'Menghapus batas 2 periode di Demokrasi, geser Otoritas +25, Rakyat -10.',
    favoredIdeologies: ['authoritarian', 'technocrat'],
  },
  {
    id: 'bill-cabinet-shrink',
    title: 'RUU Perampingan Kabinet (4 Kursi)',
    minTier: 4,
    description: 'Mengubah formasi kabinet nasional menjadi 4 kursi ramping.',
    favoredIdeologies: ['technocrat', 'reformist'],
  },
  {
    id: 'bill-cabinet-expand',
    title: 'RUU Ekspansi Koalisi Kabinet (8 Kursi)',
    minTier: 4,
    description: 'Membuka 8 kursi menteri untuk merangkul lebih banyak partai koalisi.',
    favoredIdeologies: ['authoritarian', 'socialist'],
  },
];

export const DIPLOMACY_ACTIONS: Array<{
  id: DiplomacyActionId;
  title: string;
  costLabel: string;
  effectLabel: string;
}> = [
  {
    id: 'summit_west',
    title: 'KTT & Investasi Blok Barat',
    costLabel: '-10M · Stamina -12',
    effectLabel: 'Blok Barat +12, GDP +0.3%, Rakyat +3',
  },
  {
    id: 'summit_east',
    title: 'KTT Infrastruktur Blok Timur',
    costLabel: '-10M · Stamina -12',
    effectLabel: 'Blok Timur +12, Kas +18M, Barat -4',
  },
  {
    id: 'regional_trade',
    title: 'Pakta Dagang Tetangga Regional',
    costLabel: '-5 Modal Politik',
    effectLabel: 'Regional +12, GDP +0.4%, Oligarki +6, Rakyat -3',
  },
  {
    id: 'imf_loan',
    title: 'Pinjaman Darurat Global (+60M)',
    costLabel: 'Utang +60M (Bunga 2.5%) · Subsidi dipaksa Hemat',
    effectLabel: 'Kas +60M instan, tetapi Rakyat -10',
  },
];
