import { CAREER_TIER_META, FOCUS_TREE_NODES, IDEOLOGY_META, STRATEGIC_BILLS } from './data';
import { SeededRNG } from './rng';
import type {
  BroadcastOption,
  BroadcastQuestion,
  CareerTier,
  GameState,
  InboxMessage,
  NetizenPost,
  Province,
  WeeklyLogEntry,
} from './types';

export type EconomicClimateId =
  | 'stagflation'
  | 'high_inflation'
  | 'recession'
  | 'debt_crunch'
  | 'boom'
  | 'surplus'
  | 'balanced';

export interface EconomicClimateInfo {
  id: EconomicClimateId;
  label: string;
  badgeClass: string;
  summary: string;
}

export function getEconomicClimate(state: GameState): EconomicClimateInfo {
  const { inflation, gdpGrowth, treasury, debt, interestRate } = state.economy;
  const debtThreshold = state.careerTier * 55;

  if (inflation >= 7.0 && gdpGrowth < 2.5) {
    return {
      id: 'stagflation',
      label: 'Stagflasi Berat',
      badgeClass: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
      summary: `Harga melonjak (${inflation.toFixed(1)}%) sementara ekonomi melambat (${gdpGrowth.toFixed(1)}%). Daya beli warga tertekan keras.`,
    };
  }
  if (inflation >= 6.0) {
    return {
      id: 'high_inflation',
      label: 'Tekanan Inflasi Tinggi',
      badgeClass: 'border-amber-500/50 bg-amber-500/15 text-amber-300',
      summary: `Inflasi menembus ${inflation.toFixed(1)}%, memicu keluhan harga kebutuhan pokok di pasar dan tuntutan operasi pasar.`,
    };
  }
  if (gdpGrowth < 2.2) {
    return {
      id: 'recession',
      label: 'Ekonomi Lesu / Kontraksi',
      badgeClass: 'border-orange-500/50 bg-orange-500/15 text-orange-300',
      summary: `Pertumbuhan hanya ${gdpGrowth.toFixed(1)}%; pelaku usaha menahan ekspansi dan kekhawatiran PHK meningkat.`,
    };
  }
  if (treasury < 15 || debt >= debtThreshold || interestRate >= 7.0) {
    return {
      id: 'debt_crunch',
      label: 'Tekanan Kas & Utang',
      badgeClass: 'border-rose-400/50 bg-rose-950/40 text-rose-200',
      summary: `Kas (${treasury.toFixed(0)}M) dan utang (${debt}M, bunga ${interestRate}%) membatasi ruang belanja kebijakan.`,
    };
  }
  if (gdpGrowth >= 4.8 && inflation < 5.0) {
    return {
      id: 'boom',
      label: 'Ekspansi & Booming',
      badgeClass: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
      summary: `Pertumbuhan kencang (${gdpGrowth.toFixed(1)}%) dengan inflasi terjaga (${inflation.toFixed(1)}%). Investasi dan proyek mulai berdatangan.`,
    };
  }
  if (treasury >= state.careerTier * 30 && inflation < 4.5) {
    return {
      id: 'surplus',
      label: 'Surplus & Stabil',
      badgeClass: 'border-sky-500/50 bg-sky-500/15 text-sky-300',
      summary: `Kas kuat (${treasury.toFixed(0)}M) dan inflasi jinak (${inflation.toFixed(1)}%), membuka ruang untuk belanja strategis.`,
    };
  }
  return {
    id: 'balanced',
    label: 'Iklim Moderat',
    badgeClass: 'border-slate-600 bg-slate-800/80 text-slate-200',
    summary: `Pertumbuhan ${gdpGrowth.toFixed(1)}% dengan inflasi ${inflation.toFixed(1)}%. Dinamika kebijakan kini sangat menentukan arah opini publik.`,
  };
}

export function getPolicyTags(state: GameState): string[] {
  const tags: string[] = [];
  if (state.economy.taxRate === 'high') tags.push('Pajak Progresif Tinggi');
  else if (state.economy.taxRate === 'low') tags.push('Pajak Rendah Pro-Pasar');
  else tags.push('Pajak Berimbang');

  if (state.economy.subsidyLevel === 'generous') tags.push('Subsidi Besar');
  else if (state.economy.subsidyLevel === 'minimal') tags.push('Penghematan Subsidi');
  else tags.push('Subsidi Moderat');

  if (state.economy.censorshipActive) tags.push('Sensor Media Aktif');
  if (state.economy.debt >= state.careerTier * 40) tags.push(`Utang ${state.economy.debt}M`);
  if (state.activeFocus) {
    const node = FOCUS_TREE_NODES.find((n) => n.id === state.activeFocus?.nodeId);
    if (node) tags.push(`Focus: ${node.title}`);
  }
  if (state.enactedBillIds.length > 0) {
    const latestId = state.enactedBillIds[state.enactedBillIds.length - 1];
    const bill = STRATEGIC_BILLS.find((b) => b.id === latestId);
    if (bill) tags.push(bill.title);
  }
  return tags;
}

function getTargetProvinces(state: GameState): { homeProv: Province; worstProv: Province } {
  const homeProv =
    state.map.provinces.find((p) => p.id === state.homeProvinceId) ?? state.map.provinces[0];
  const worstProv =
    state.careerTier <= 2
      ? homeProv
      : [...state.map.provinces].sort((a, b) => b.unrest - a.unrest)[0];
  return { homeProv, worstProv };
}

function pickWeightedTemplate<T extends { id: string }>(
  items: Array<{ item: T; weight: number }>,
  recentIds: string[],
  rng: SeededRNG
): T | null {
  const eligible = items.filter((entry) => entry.weight > 0);
  if (eligible.length === 0) return null;

  const fresh = eligible.filter((entry) => !recentIds.includes(entry.item.id));
  const pool = fresh.length > 0 ? fresh : eligible;

  const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = rng.next() * total;
  for (const entry of pool) {
    roll -= entry.weight;
    if (roll <= 0) return entry.item;
  }
  return pool[pool.length - 1].item;
}

interface StoryTemplate {
  id: string;
  minTier: CareerTier;
  maxTier: CareerTier;
  category: InboxMessage['category'];
  weight: (state: GameState, climate: EconomicClimateInfo) => number;
  build: (state: GameState, rng: SeededRNG, climate: EconomicClimateInfo) => InboxMessage;
}

const STORY_TEMPLATES: StoryTemplate[] = [
  // === TIER 1: KEPALA DESA / LURAH ===
  {
    id: 't1-road-flood',
    minTier: 1,
    maxTier: 1,
    category: 'crisis',
    weight: (s) => (s.economy.treasury < 30 ? 4 : 2.5),
    build: (s) => {
      const { homeProv } = getTargetProvinces(s);
      return {
        id: `inbox-t1-road-${s.week}`,
        templateId: 't1-road-flood',
        sender: 'Ketua RW & Warga',
        category: 'crisis',
        title: `Jalan Rusak & Drainase Tersumbat di ${homeProv.name}`,
        body: `Hujan deras membuat akses utama warga tergenang dan tagar #DesaRusak ramai di grup warga. Dengan kas ${s.economy.treasury.toFixed(0)}M, langkah apa yang dipilih?`,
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
              logText: `Perbaikan cepat jalan dan drainase di ${homeProv.name} dipuji warga.`,
              netizenReaction: `Mantap Pak/Bu Lurah, baru diviralin langsung ditambal!`,
            },
          },
          {
            id: 'gotong-royong',
            label: 'Pimpin Kerja Bakti Langsung (Stamina -16)',
            hint: 'Hemat kas, Stamina -16, Viral lokal & Modal Politik +6',
            effects: {
              stamina: -16,
              stress: 6,
              approval: 6,
              politicalCapital: 6,
              targetProvinceId: homeProv.id,
              provinceUnrest: -6,
              factions: { public: 6 },
              logText: `Turun langsung ikut kerja bakti bersama warga ${homeProv.name}.`,
              netizenReaction: `Lurah kita ikut angkat cangkul bre! Calon pemimpin masa depan nih!`,
            },
          },
        ],
      };
    },
  },
  {
    id: 't1-market-dispute',
    minTier: 1,
    maxTier: 1,
    category: 'parliament',
    weight: (s) => (s.economy.taxRate === 'low' || s.factions.oligarch > 55 ? 4.5 : 2.5),
    build: (s) => {
      const { homeProv } = getTargetProvinces(s);
      return {
        id: `inbox-t1-market-${s.week}`,
        templateId: 't1-market-dispute',
        sender: 'Paguyuban Pedagang Pasar',
        category: 'parliament',
        title: `Sengketa Ruko Modern vs Pasar Rakyat ${homeProv.name}`,
        body: `Investor lokal menawarkan setoran kas jika izin ruko modern dekat pasar tradisional disetujui. Pedagang kecil menolak keras.`,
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
              netizenReaction: 'Akhirnya pemimpin lokal yang tidak kalah sama pemodal ruko!',
            },
          },
          {
            id: 'side-biz',
            label: 'Izinkan dengan Bagi Hasil Kas (+9M)',
            hint: 'Kas +9M, Oligarki +8, Rakyat -5',
            effects: {
              treasury: 9,
              approval: -3,
              factions: { oligarch: 8, public: -5 },
              logText: 'Izin ruko menghasilkan pemasukan kas desa +9M.',
              netizenReaction: 'Kas masuk sih, tapi kasihan pedagang kecil tergeser...',
            },
          },
        ],
      };
    },
  },
  {
    id: 't1-food-warung',
    minTier: 1,
    maxTier: 1,
    category: 'crisis',
    weight: (s, c) =>
      c.id === 'high_inflation' || c.id === 'stagflation' || s.economy.subsidyLevel === 'minimal'
        ? 6
        : 2,
    build: (s) => {
      const { homeProv } = getTargetProvinces(s);
      return {
        id: `inbox-t1-food-${s.week}`,
        templateId: 't1-food-warung',
        sender: 'Ibu-Ibu PKK & Warung Warga',
        category: 'crisis',
        title: `Harga Beras & Minyak Melonjak di ${homeProv.name}`,
        body: `Inflasi ${s.economy.inflation.toFixed(1)}% dan kebijakan subsidi (${s.economy.subsidyLevel}) bikin warung menjerit. Warga minta bazar murah akhir pekan.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'village-bazaar',
            label: 'Subsidi Paket Sembako Desa (-4M)',
            hint: 'Kas -4M, Approval +6, Unrest -9%',
            effects: {
              treasury: -4,
              approval: 6,
              politicalCapital: 4,
              targetProvinceId: homeProv.id,
              provinceUnrest: -9,
              provinceSupport: 6,
              factions: { public: 6 },
              logText: `Bazar sembako murah digelar di balai warga ${homeProv.name}.`,
              netizenReaction: 'Alhamdulillah beras murah turun lagi di kelurahan kita!',
            },
          },
          {
            id: 'price-watch',
            label: 'Sidak Gudang & Tegur Tengkulak (Stamina -12)',
            hint: 'Gratis kas, Oligarki -4, Rakyat +4, Unrest -5%',
            effects: {
              stamina: -12,
              stress: 5,
              approval: 3,
              politicalCapital: 5,
              targetProvinceId: homeProv.id,
              provinceUnrest: -5,
              factions: { public: 4, oligarch: -4 },
              logText: 'Sidak stok gudang menekan penimbunan pangan lokal.',
              netizenReaction: 'Tegas banget sidak gudang pagi-pagi, tengkulak auto ciut!',
            },
          },
        ],
      };
    },
  },
  {
    id: 't1-farmer-irrigation',
    minTier: 1,
    maxTier: 1,
    category: 'crisis',
    weight: (s, c) => (c.id === 'recession' || s.economy.gdpGrowth < 3.5 ? 4.5 : 2),
    build: (s) => {
      const { homeProv } = getTargetProvinces(s);
      return {
        id: `inbox-t1-farm-${s.week}`,
        templateId: 't1-farmer-irrigation',
        sender: 'Kelompok Tani Makmur',
        category: 'crisis',
        title: `Keluhan Irigasi & Pupuk di ${homeProv.name}`,
        body: `Pertumbuhan ekonomi lesu (${s.economy.gdpGrowth}%) memukul petani lokal. Saluran irigasi dangkal dan harga pupuk mencekik menjelang tanam.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'fund-irrigation',
            label: 'Bantu Perbaikan Irigasi & Pupuk (-4M)',
            hint: 'Kas -4M, Dukungan wilayah +7%, Rakyat +5',
            effects: {
              treasury: -4,
              approval: 4,
              politicalCapital: 4,
              targetProvinceId: homeProv.id,
              provinceUnrest: -7,
              provinceSupport: 7,
              factions: { public: 5 },
              logText: 'Bantuan pupuk dan irigasi menjaga panen petani lokal.',
              netizenReaction: 'Petani tenang, stok panen aman! Langkah tepat.',
            },
          },
          {
            id: 'partner-coop',
            label: 'Gandeng Pengusaha Penggilingan (+5M)',
            hint: 'Kas +5M, Oligarki +5, Rakyat -3',
            effects: {
              treasury: 5,
              approval: -2,
              factions: { oligarch: 5, public: -3 },
              logText: 'Kemitraan swasta menalangi biaya tanam dengan skema bagi hasil.',
              netizenReaction: 'Semoga petani gak kebagian bunga tinggi dari tengkulak...',
            },
          },
        ],
      };
    },
  },
  {
    id: 't1-levy-protest',
    minTier: 1,
    maxTier: 1,
    category: 'parliament',
    weight: (s) => (s.economy.taxRate === 'high' ? 6 : 2),
    build: (s) => {
      const { homeProv } = getTargetProvinces(s);
      return {
        id: `inbox-t1-levy-${s.week}`,
        templateId: 't1-levy-protest',
        sender: 'Forum UMKM & RT',
        category: 'parliament',
        title: `Protes Iuran Kebersihan & Retribusi di ${homeProv.name}`,
        body: `Seiring kebijakan pajak (${s.economy.taxRate}), warga dan pemilik warung memprotes kenaikan retribusi lingkungan.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'waive-umkm',
            label: 'Bebaskan Retribusi Usaha Kecil',
            hint: 'Approval +5, Rakyat +6, Modal Politik +4',
            effects: {
              approval: 5,
              politicalCapital: 4,
              targetProvinceId: homeProv.id,
              provinceUnrest: -6,
              factions: { public: 6, oligarch: -2 },
              logText: 'Pembebasan retribusi warung kecil meredam protes warga.',
              netizenReaction: 'Begini dong, UMKM kecil jangan dipajaki berlapis!',
            },
          },
          {
            id: 'keep-levy',
            label: 'Pertahankan Demi Kas Layanan Publik (+6M)',
            hint: 'Kas +6M, Approval -3, Unrest +5%',
            effects: {
              treasury: 6,
              approval: -3,
              targetProvinceId: homeProv.id,
              provinceUnrest: 5,
              factions: { public: -4, parliament: 3 },
              logText: 'Retribusi dipertahankan untuk menjaga kas operasional.',
              netizenReaction: 'Apa-apa ditarik iuran sekarang, pusing warga!',
            },
          },
        ],
      };
    },
  },
  {
    id: 't1-umkm-digital',
    minTier: 1,
    maxTier: 1,
    category: 'intel',
    weight: (_s, c) => (c.id === 'boom' || c.id === 'surplus' ? 5.5 : 2),
    build: (s) => {
      const { homeProv } = getTargetProvinces(s);
      return {
        id: `inbox-t1-umkm-${s.week}`,
        templateId: 't1-umkm-digital',
        sender: 'Karang Taruna',
        category: 'intel',
        title: `Peluang Pasar Digital & Festival Kuliner ${homeProv.name}`,
        body: `Ekonomi cukup sehat (${s.economy.gdpGrowth}%). Pemuda mengusulkan bazar kuliner malam dan pelatihan jualan online.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'sponsor-fest',
            label: 'Danai Festival & Lapak Pemuda (-3M)',
            hint: 'Kas -3M, Approval +6, Modal Politik +5, Dukungan +8%',
            effects: {
              treasury: -3,
              approval: 6,
              politicalCapital: 5,
              targetProvinceId: homeProv.id,
              provinceSupport: 8,
              provinceUnrest: -5,
              factions: { public: 6 },
              logText: `Festival kuliner & UMKM digital sukses besar di ${homeProv.name}.`,
              netizenReaction: 'Rame banget bazar malemnya! UMKM lokal naik kelas!',
            },
          },
          {
            id: 'charge-booth',
            label: 'Sewakan Stand ke Sponsor Luar (+7M)',
            hint: 'Kas +7M, Oligarki +4, Popularitas stabil',
            effects: {
              treasury: 7,
              approval: 1,
              politicalCapital: 2,
              factions: { oligarch: 4 },
              logText: 'Festival digelar lewat sponsor swasta dan memberi surplus kas.',
              netizenReaction: 'Lumayan rame walau isinya banyak booth brand besar.',
            },
          },
        ],
      };
    },
  },

  // === ECONOMIC CLIMATE STORIES (TIER 2-4) ===
  {
    id: 'eco-inflation-food',
    minTier: 2,
    maxTier: 4,
    category: 'crisis',
    weight: (s, c) =>
      c.id === 'high_inflation' || c.id === 'stagflation'
        ? 7
        : s.economy.inflation >= 5.0
        ? 4
        : 1.5,
    build: (s) => {
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `inbox-price-${s.week}`,
        templateId: 'eco-inflation-food',
        sender: s.careerTier < 4 ? 'Dinas Perdagangan & Pangan' : 'Kementerian Perdagangan & Pangan',
        category: 'crisis',
        title: `Lonjakan Harga Pangan di ${worstProv.name} (Inflasi ${s.economy.inflation.toFixed(1)}%)`,
        body: `Tekanan inflasi (${s.economy.inflation.toFixed(1)}%) dengan level subsidi "${s.economy.subsidyLevel}" memicu antrean sembako dan protes ibu rumah tangga di ${worstProv.name}.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'subsidy-op',
            label: 'Kucurkan Operasi Pasar & Subsidi Pangan (-12M)',
            hint: 'Kas -12M, Unrest wilayah -12%, Rakyat +6, Modal Politik +4',
            effects: {
              treasury: -12,
              approval: 4,
              politicalCapital: 4,
              targetProvinceId: worstProv.id,
              provinceUnrest: -12,
              provinceSupport: 6,
              factions: { public: 6 },
              logText: `Operasi pasar digelar di ${worstProv.name} untuk meredam inflasi ${s.economy.inflation.toFixed(1)}%.`,
              netizenReaction: `Beras murah turun ke ${worstProv.name}! Lumayan menolong dapur minggu ini.`,
            },
          },
          {
            id: 'import-fast',
            label: 'Buka Keran Impor & Pasokan Swasta (+4M)',
            hint: 'Kas +4M, Oligarki +6, Rakyat -4',
            effects: {
              treasury: 4,
              approval: -2,
              targetProvinceId: worstProv.id,
              provinceUnrest: -4,
              factions: { oligarch: 6, public: -4 },
              logText: 'Pemerintah membuka keran pasokan swasta darurat.',
              netizenReaction: 'Solusinya impor lagi, nasib petani lokal gimana?!',
            },
          },
          {
            id: 'blame-weather',
            label: 'Imbau Rakyat Ubah Pola Konsumsi & Tanam Sendiri',
            hint: 'Gratis, tapi siap-siap dirujak netizen!',
            effects: {
              approval: -6,
              targetProvinceId: worstProv.id,
              provinceUnrest: 8,
              factions: { public: -8 },
              logText: 'Pernyataan menghemat konsumsi di tengah inflasi menjadi bahan meme nasional.',
              netizenReaction: 'Pejabat pikir halaman kosan kami seluas halaman gedung dinas?! #CabaiGate',
            },
          },
        ],
      };
    },
  },
  {
    id: 'eco-wage-strike',
    minTier: 2,
    maxTier: 4,
    category: 'crisis',
    weight: (s, c) =>
      c.id === 'stagflation' || c.id === 'high_inflation' || s.economy.taxRate === 'low' ? 5 : 2,
    build: (s) => {
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `inbox-wage-${s.week}`,
        templateId: 'eco-wage-strike',
        sender: 'Konfederasi Serikat Buruh',
        category: 'crisis',
        title: `Mogok Buruh Menuntut Kenaikan Upah di ${worstProv.name}`,
        body: `Inflasi ${s.economy.inflation.toFixed(1)}% membuat daya beli buruh tergerus. Ribuan pekerja mengancam mogok di kawasan industri jika upah tidak disesuaikan.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'raise-wage',
            label: 'Naikkan Upah Minimum & Insentif Pekerja',
            hint: 'Rakyat +7, Ekonomi ke kiri (-5), Oligarki -7, Unrest -9%',
            effects: {
              approval: 5,
              politicalCapital: 3,
              economy: -5,
              targetProvinceId: worstProv.id,
              provinceUnrest: -9,
              provinceSupport: 6,
              factions: { public: 7, oligarch: -7 },
              logText: `Kenaikan upah minimum disahkan untuk meredam mogok di ${worstProv.name}.`,
              netizenReaction: 'Upah naik, buruh bernapas lega! Asal jangan langsung PHK massal ya.',
            },
          },
          {
            id: 'protect-business',
            label: 'Tahan Kenaikan Upah Demi Iklim Investasi',
            hint: 'Oligarki +7, Ekonomi ke kanan (+5), Rakyat -6, Unrest +7%',
            effects: {
              approval: -4,
              economy: 5,
              targetProvinceId: worstProv.id,
              provinceUnrest: 7,
              factions: { oligarch: 7, public: -6 },
              logText: 'Pemerintah menahan kenaikan upah demi menjaga daya saing pabrik.',
              netizenReaction: 'Laba pabrik dijaga, gaji buruh ditahan. Klasik banget!',
            },
          },
        ],
      };
    },
  },
  {
    id: 'eco-recession-layoffs',
    minTier: 2,
    maxTier: 4,
    category: 'crisis',
    weight: (_s, c) => (c.id === 'recession' || c.id === 'stagflation' ? 7 : 1.5),
    build: (s) => {
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `inbox-recession-${s.week}`,
        templateId: 'eco-recession-layoffs',
        sender: 'Kamar Dagang & Asosiasi UMKM',
        category: 'crisis',
        title: `Ekonomi Melambat (${s.economy.gdpGrowth}%): Ancaman PHK & UMKM Tutup`,
        body: `Lesunya permintaan pasar dan beban pajak "${s.economy.taxRate}" memicu gelombang PHK di ${worstProv.name}. Pelaku usaha meminta paket stimulus darurat.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'stimulus-umkm',
            label: 'Kucurkan Stimulus Kredit & Padat Karya (-14M)',
            hint: 'Kas -14M, Approval +6, Modal Politik +5, Unrest -10%',
            effects: {
              treasury: -14,
              approval: 6,
              politicalCapital: 5,
              targetProvinceId: worstProv.id,
              provinceUnrest: -10,
              provinceSupport: 7,
              factions: { public: 6, oligarch: 4 },
              logText: 'Paket stimulus padat karya dan kredit UMKM digelontorkan.',
              netizenReaction: 'Akhirnya ada napas buat UMKM bertahan di tengah ekonomi seret!',
            },
          },
          {
            id: 'deregulation-push',
            label: 'Pangkas Aturan & Beri Keringanan Pengusaha',
            hint: 'Gratis kas, Oligarki +7, Ekonomi +6, Rakyat -3',
            effects: {
              economy: 6,
              approval: -1,
              politicalCapital: 3,
              factions: { oligarch: 7, public: -3 },
              logText: 'Deregulasi cepat diluncurkan untuk menahan laju PHK industri.',
              netizenReaction: 'Aturan dipangkas demi investor, awas hak pekerja ikut terpangkas!',
            },
          },
        ],
      };
    },
  },
  {
    id: 'eco-debt-rating',
    minTier: 2,
    maxTier: 4,
    category: 'crisis',
    weight: (s, c) =>
      c.id === 'debt_crunch' || s.economy.debt >= s.careerTier * 35 || s.economy.treasury < 20
        ? 6.5
        : 0,
    build: (s) => ({
      id: `inbox-debt-${s.week}`,
      templateId: 'eco-debt-rating',
      sender: 'Lembaga Pemeringkat & Bendahara',
      category: 'crisis',
      title: `Peringatan Fiskal: Kas ${s.economy.treasury.toFixed(0)}M & Utang ${s.economy.debt}M`,
      body: `Pasar obligasi cemas melihat beban bunga (${s.economy.interestRate}%) dan ruang fiskal yang sempit. Investor mendesak pengetatan belanja.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'austerity-cut',
          label: 'Efisiensi Rapat & Tunda Proyek Non-Prioritas (+10M)',
          hint: 'Kas +10M, Oligarki +6, Parlemen +4, Rakyat -3',
          effects: {
            treasury: 10,
            approval: -2,
            factions: { oligarch: 6, parliament: 4, public: -3 },
            logText: 'Program penghematan anggaran diterapkan demi meredam kecemasan pasar.',
            netizenReaction: 'Bagus lah perjalanan dinas dikurangi, asal anggaran warga jangan dipotong.',
          },
        },
        {
          id: 'defend-spending',
          label: 'Pertahankan Belanja Publik & Tantang Pasar',
          hint: 'Rakyat +5, Modal Politik +4, Oligarki -6, Stres +5',
          effects: {
            approval: 3,
            politicalCapital: 4,
            stress: 5,
            factions: { public: 5, oligarch: -6 },
            logText: 'Pemerintah menolak penghematan ekstrem demi menjaga layanan publik.',
            netizenReaction: 'Berani pasang badan buat rakyat, tapi hati-hati kas negara jebol!',
          },
        },
      ],
    }),
  },
  {
    id: 'eco-boom-investment',
    minTier: 2,
    maxTier: 4,
    category: 'parliament',
    weight: (s, c) => (c.id === 'boom' || s.economy.gdpGrowth >= 4.4 ? 5.5 : 1.5),
    build: (s) => {
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `inbox-boom-${s.week}`,
        templateId: 'eco-boom-investment',
        sender: 'Badan Investasi & Tata Ruang',
        category: 'parliament',
        title: `Gelombang Investasi Baru Incar Lahan di ${worstProv.name}`,
        body: `Pertumbuhan ekonomi ${s.economy.gdpGrowth}% menarik konsorsium pabrik teknologi ke ${worstProv.name}. Namun warga khawatir dampak lingkungan dan penggusuran.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'green-terms',
            label: 'Wajibkan Amdal Ketat & Serap 70% Tenaga Lokal (+6M)',
            hint: 'Kas +6M, Approval +4, Rakyat +5, Oligarki -2',
            effects: {
              treasury: 6,
              approval: 4,
              politicalCapital: 5,
              targetProvinceId: worstProv.id,
              provinceSupport: 6,
              factions: { public: 5, oligarch: -2 },
              logText: `Investasi baru di ${worstProv.name} disetujui dengan syarat tenaga lokal & lingkungan.`,
              netizenReaction: 'Investasi masuk tapi warga sekitar tetap diprioritaskan. Cakep!',
            },
          },
          {
            id: 'fast-track-biz',
            label: 'Karpet Merah Perizinan Kilat (+16M)',
            hint: 'Kas +16M, Oligarki +9, Unrest +7%, Rakyat -5',
            effects: {
              treasury: 16,
              approval: -3,
              targetProvinceId: worstProv.id,
              provinceUnrest: 7,
              factions: { oligarch: 9, public: -5 },
              logText: `Izin kilat konsorsium industri menghasilkan pemasukan +16M.`,
              netizenReaction: 'Izin ngebut banget, giliran warga ngadu soal limbah malah lambat!',
            },
          },
        ],
      };
    },
  },
  {
    id: 'eco-surplus-windfall',
    minTier: 2,
    maxTier: 4,
    category: 'parliament',
    weight: (_s, c) => (c.id === 'surplus' ? 5.5 : 0),
    build: (s) => {
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `inbox-surplus-${s.week}`,
        templateId: 'eco-surplus-windfall',
        sender: 'Sekretariat Anggaran',
        category: 'parliament',
        title: `Surplus Kas (${s.economy.treasury.toFixed(0)}M): Rebutan Arah Belanja`,
        body: `Kas surplus dan inflasi stabil (${s.economy.inflation.toFixed(1)}%). Fraksi dewan, militer, dan publik masing-masing mengajukan proposal dana.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'invest-public',
            label: 'Bangun Sekolah, Klinik & Transportasi Publik (-12M)',
            hint: 'Kas -12M, Approval +6, Unrest -8%, Rakyat +7',
            effects: {
              treasury: -12,
              approval: 6,
              politicalCapital: 5,
              targetProvinceId: worstProv.id,
              provinceUnrest: -8,
              provinceSupport: 7,
              factions: { public: 7 },
              logText: 'Surplus kas dialokasikan untuk layanan pendidikan dan kesehatan publik.',
              netizenReaction: 'Nah gini, kalau kas lagi tebal balikkan ke fasilitas warga!',
            },
          },
          {
            id: 'save-reserve',
            label: 'Simpan Sebagai Dana Abadi & Kurangi Utang',
            hint: 'Utang -10M (jika ada), Oligarki +5, Parlemen +3',
            effects: {
              debt: -10,
              politicalCapital: 3,
              factions: { oligarch: 5, parliament: 3 },
              logText: 'Surplus kas dipakai memperkuat cadangan fiskal dan memangkas utang.',
              netizenReaction: 'Disiplin anggaran sih oke, semoga pelayanan tetap jalan.',
            },
          },
        ],
      };
    },
  },

  // === ACTIVE POLICY REACTION STORIES ===
  {
    id: 'pol-tax-high-backlash',
    minTier: 2,
    maxTier: 4,
    category: 'parliament',
    weight: (s) => (s.economy.taxRate === 'high' ? 6.5 : 0),
    build: (s) => ({
      id: `inbox-taxhigh-${s.week}`,
      templateId: 'pol-tax-high-backlash',
      sender: 'Asosiasi Pengusaha & Industri',
      category: 'parliament',
      title: 'Ancaman Relokasi Pabrik Akibat Kebijakan Pajak Tinggi',
      body: `Pelaku usaha memprotes tarif pajak tinggi yang kamu terapkan. Beberapa investor mengancam memindahkan ekspansi ke wilayah lain.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'stand-firm-tax',
          label: 'Tegaskan Keadilan Fiskal & Kejar Pengemplang Pajak (+8M)',
          hint: 'Kas +8M, Rakyat +6, Ekonomi -4, Oligarki -8',
          effects: {
            treasury: 8,
            approval: 4,
            politicalCapital: 4,
            economy: -4,
            factions: { public: 6, oligarch: -8 },
            logText: 'Pemerintah bertahan pada kebijakan pajak tinggi dan menertibkan pengemplang.',
            netizenReaction: 'Sikat terus wajib pajak kakap yang hobi ngeles!',
          },
        },
        {
          id: 'tax-holiday',
          label: 'Beri Insentif Khusus untuk Sektor Padat Karya (-5M)',
          hint: 'Kas -5M, Oligarki +6, Parlemen +3',
          effects: {
            treasury: -5,
            approval: 1,
            factions: { oligarch: 6, parliament: 3, public: 2 },
            logText: 'Insentif pajak bersyarat diberikan kepada pabrik yang tidak melakukan PHK.',
            netizenReaction: 'Kompromi cerdas, asal syarat tidak PHK diawasi ketat!',
          },
        },
      ],
    }),
  },
  {
    id: 'pol-tax-low-shortfall',
    minTier: 1,
    maxTier: 4,
    category: 'intel',
    weight: (s) => (s.economy.taxRate === 'low' ? 6 : 0),
    build: (s) => ({
      id: `inbox-taxlow-${s.week}`,
      templateId: 'pol-tax-low-shortfall',
      sender: 'Koalisi Masyarakat Sipil',
      category: 'intel',
      title: 'Kritik Ketimpangan Akibat Kebijakan Pajak Rendah',
      body: `Aktivis merilis riset bahwa tarif pajak rendah lebih menguntungkan konglomerat sementara anggaran fasilitas publik tertahan.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'csr-pledge',
          label: 'Wajibkan Pengusaha Biayai Program Sosial',
          hint: 'Modal Politik +4, Rakyat +4, Oligarki -4',
          effects: {
            approval: 3,
            politicalCapital: 4,
            factions: { public: 4, oligarch: -4 },
            logText: 'Skema tanggung jawab sosial wajib diluncurkan bagi pemodal besar.',
            netizenReaction: 'Lumayan lah daripada pajak rendah cuma dinikmati segelintir elit.',
          },
        },
        {
          id: 'defend-trickle',
          label: 'Pertahankan Tarif Rendah Demi Tarik Investasi',
          hint: 'Oligarki +6, Ekonomi +4, Rakyat -5',
          effects: {
            approval: -3,
            economy: 4,
            factions: { oligarch: 6, public: -5 },
            logText: 'Pemerintah menegaskan pajak rendah penting untuk memacu investasi.',
            netizenReaction: 'Teori menetes ke bawah lagi... yang menetes cuma janji!',
          },
        },
      ],
    }),
  },
  {
    id: 'pol-subsidy-leak',
    minTier: 1,
    maxTier: 4,
    category: 'crisis',
    weight: (s) => (s.economy.subsidyLevel === 'generous' ? 6.5 : 0),
    build: (s) => ({
      id: `inbox-subleak-${s.week}`,
      templateId: 'pol-subsidy-leak',
      sender: 'Badan Pengawas Distribusi',
      category: 'crisis',
      title: 'Kebocoran & Penyelewengan Subsidi Besar-Besaran',
      body: `Kebijakan subsidi melimpah dimanfaatkan oknum dan kalangan mampu. Antrean distribusi memanjang sementara kas ikut terbebani.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'verify-digital',
          label: 'Terapkan Verifikasi KTP & Data Tepat Sasaran (-4M)',
          hint: 'Kas -4M, Approval +4, Efisiensi tim +5, Modal Politik +5',
          effects: {
            treasury: -4,
            approval: 4,
            politicalCapital: 5,
            cabinetMorale: 5,
            factions: { public: 4, parliament: 3 },
            logText: 'Sistem verifikasi digital menutup celah penyelewengan subsidi.',
            netizenReaction: 'Setuju! Subsidi harus tepat sasaran, jangan dinikmati mobil mewah!',
          },
        },
        {
          id: 'keep-open',
          label: 'Biarkan Terbuka Agar Penyaluran Tetap Cepat',
          hint: 'Rakyat +3, Kas -6M, Heat Investigasi naik',
          effects: {
            treasury: -6,
            approval: 1,
            factions: { public: 3, oligarch: 2 },
            logText: 'Penyaluran subsidi diteruskan tanpa pengetatan demi kecepatan.',
            netizenReaction: 'Cepat sih cairnya, tapi tetangga yang kaya kok ikut dapat?!',
          },
        },
      ],
    }),
  },
  {
    id: 'pol-subsidy-cut-anger',
    minTier: 1,
    maxTier: 4,
    category: 'crisis',
    weight: (s) => (s.economy.subsidyLevel === 'minimal' ? 7 : 0),
    build: (s) => {
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `inbox-subcut-${s.week}`,
        templateId: 'pol-subsidy-cut-anger',
        sender: 'Serikat Pengemudi & Warga',
        category: 'crisis',
        title: `Gelombang Protes Pemangkasan Subsidi di ${worstProv.name}`,
        body: `Dengan subsidi di level minimal, ongkos transportasi dan biaya hidup harian melonjak tajam. Aksi solidaritas dapur umum mulai bermunculan.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'cash-aid',
            label: 'Salurkan Bantuan Langsung Tunai Darurat (-10M)',
            hint: 'Kas -10M, Unrest -11%, Rakyat +6, Approval +5',
            effects: {
              treasury: -10,
              approval: 5,
              politicalCapital: 4,
              targetProvinceId: worstProv.id,
              provinceUnrest: -11,
              provinceSupport: 5,
              factions: { public: 6 },
              logText: 'Bantuan tunai sementara meredakan kemarahan akibat minimnya subsidi.',
              netizenReaction: 'Sedikit membantu di akhir bulan, tolong jangan dipotong lagi!',
            },
          },
          {
            id: 'hold-austerity',
            label: 'Tetap Disiplin Anggaran & Janjikan Perbaikan Jangka Panjang',
            hint: 'Oligarki +4, Rakyat -7, Unrest +7%',
            effects: {
              approval: -5,
              targetProvinceId: worstProv.id,
              provinceUnrest: 7,
              factions: { public: -7, oligarch: 4 },
              logText: 'Pemerintah bertahan pada kebijakan penghematan subsidi.',
              netizenReaction: 'Rakyat disuruh ikat pinggang terus, pejabat tunjangannya utuh!',
            },
          },
        ],
      };
    },
  },
  {
    id: 'pol-censorship-streisand',
    minTier: 2,
    maxTier: 4,
    category: 'intel',
    weight: (s) => (s.economy.censorshipActive ? 7 : 0),
    build: (s) => ({
      id: `inbox-censor-${s.week}`,
      templateId: 'pol-censorship-streisand',
      sender: 'Tim Siber & Pengawas Media',
      category: 'intel',
      title: 'Efek Streisand: Akun Anonim Sebarkan Kritik Lewat VPN',
      body: `Sensor media yang aktif memicu rasa penasaran anak muda. Meme kritik dan bocoran rapat justru menyebar luas di kanal terenkripsi.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'tighten-net',
          label: 'Perketat Patroli Siber & Razia Akun (-6M)',
          hint: 'Kas -6M, Militer +5, Otoritas +6, Rakyat -6',
          effects: {
            treasury: -6,
            approval: -4,
            authority: 6,
            factions: { military: 5, public: -6 },
            logText: 'Patroli siber diperketat untuk membendung konten anonim.',
            netizenReaction: '[Komentar ini dibatasi] — Tapi tagar VPN malah makin trending!',
          },
        },
        {
          id: 'open-dialogue',
          label: 'Buka Forum Tanya Jawab Terbuka Bersama Mahasiswa',
          hint: 'Approval +5, Modal Politik +4, Otoritas -5, Stres +4',
          effects: {
            approval: 5,
            politicalCapital: 4,
            stress: 4,
            authority: -5,
            factions: { public: 6, military: -3 },
            logText: 'Forum dialog terbuka digelar untuk meredakan ketegangan akibat sensor.',
            netizenReaction: 'Nah gini, debat langsung lebih elegan daripada main blokir akun!',
          },
        },
      ],
    }),
  },
  {
    id: 'pol-enacted-bill-ripple',
    minTier: 4,
    maxTier: 4,
    category: 'parliament',
    weight: (s) => (s.enactedBillIds.length > 0 ? 5.5 : 0),
    build: (s) => {
      const hasTermExt = s.enactedBillIds.includes('bill-term-extension');
      const hasWealthTax = s.enactedBillIds.includes('bill-wealth-tax');
      const hasPress = s.enactedBillIds.includes('bill-press-freedom');

      if (hasTermExt) {
        return {
          id: `inbox-bill-term-${s.week}`,
          templateId: 'pol-enacted-bill-ripple',
          sender: 'Aliansi Mahasiswa & Akademisi',
          category: 'parliament',
          title: 'Dampak UU Tanpa Batas Periode: Kampus Gelar Mimbar Bebas',
          body: `Sejumlah guru besar dan mahasiswa memprotes penghapusan batas masa jabatan yang telah disahkan, menuding kemunduran demokrasi.`,
          mandatory: true,
          resolved: false,
          choices: [
            {
              id: 'promise-welfare',
              label: 'Tunjukkan Kinerja Nyata & Program Beasiswa (-10M)',
              hint: 'Kas -10M, Approval +4, Rakyat +4, Unrest -5%',
              effects: {
                treasury: -10,
                approval: 4,
                unrestAll: -5,
                factions: { public: 4 },
                logText: 'Pemerintah merangkul kampus lewat program beasiswa dan dialog.',
                netizenReaction: 'Beasiswanya diambil, tapi kritik demokrasi tetap jalan!',
              },
            },
            {
              id: 'assert-stability',
              label: 'Tegaskan Stabilitas Jangka Panjang Lebih Penting',
              hint: 'Militer +4, Otoritas +5, Rakyat -6, Unrest +5%',
              effects: {
                approval: -3,
                authority: 5,
                unrestAll: 5,
                factions: { military: 4, public: -6 },
                logText: 'Istana menegaskan kesinambungan kepemimpinan demi proyek strategis.',
                netizenReaction: 'Alasan stabilitas terus yang dipakai sejak zaman dulu...',
              },
            },
          ],
        };
      }

      if (hasWealthTax) {
        return {
          id: `inbox-bill-wealth-${s.week}`,
          templateId: 'pol-enacted-bill-ripple',
          sender: 'Otoritas Keuangan',
          category: 'parliament',
          title: 'Reaksi UU Pajak Kekayaan: Arus Dana Konglomerat Diperketat',
          body: `Sejumlah taipan memindahkan aset ke luar negeri pasca-pengesahan UU Pajak Kekayaan. Publik mendukung langkah tegas, namun pasar gugup.`,
          mandatory: true,
          resolved: false,
          choices: [
            {
              id: 'audit-offshore',
              label: 'Kejar Aset & Terbitkan Aturan Anti-Penghindaran (+10M)',
              hint: 'Kas +10M, Rakyat +7, Modal Politik +5, Oligarki -7',
              effects: {
                treasury: 10,
                approval: 5,
                politicalCapital: 5,
                factions: { public: 7, oligarch: -7 },
                logText: 'Penindakan aset luar negeri memulihkan penerimaan pajak kekayaan.',
                netizenReaction: 'Gini dong! Jangan cuma rakyat kecil yang taat pajak!',
              },
            },
            {
              id: 'negotiate-repatriation',
              label: 'Tawarkan Skema Repatriasi Sukarela',
              hint: 'Oligarki +5, Kas +5M, Rakyat -2',
              effects: {
                treasury: 5,
                factions: { oligarch: 5, public: -2 },
                logText: 'Skema repatriasi aset meringankan ketegangan dengan kelompok bisnis.',
                netizenReaction: 'Ujung-ujungnya kompromi lagi sama konglomerat nih?',
              },
            },
          ],
        };
      }

      return {
        id: `inbox-bill-press-${s.week}`,
        templateId: 'pol-enacted-bill-ripple',
        sender: 'Dewan Pers & Redaksi Independen',
        category: 'intel',
        title: hasPress
          ? 'Liputan Investigasi Mendalam Pasca UU Kebebasan Pers'
          : 'Evaluasi Implementasi RUU Strategis Nasional',
        body: `Media independen memanfaatkan ruang pers terbuka untuk membedah efisiensi proyek pemerintah dan transparansi anggaran.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'publish-data',
            label: 'Buka Portal Data Anggaran Secara Transparan',
            hint: 'Approval +5, Modal Politik +4, Rakyat +5',
            effects: {
              approval: 5,
              politicalCapital: 4,
              factions: { public: 5, parliament: 3 },
              logText: 'Transparansi portal anggaran mendapat apresiasi luas dari publik dan pers.',
              netizenReaction: 'Data dibuka ke publik begini bikin susah koruptor sembunyi!',
            },
          },
          {
            id: 'spin-pr',
            label: 'Kirim Tim Juru Bicara untuk Mengimbangi Narasi',
            hint: 'Stamina -8, Stres +4, Stabilitas terjaga',
            effects: {
              stamina: -8,
              stress: 4,
              politicalCapital: 2,
              factions: { parliament: 2 },
              logText: 'Juru bicara istana rutin menggelar klarifikasi data ke redaksi media.',
              netizenReaction: 'Klarifikasi terus tiap hari, yang penting datanya beneran valid.',
            },
          },
        ],
      };
    },
  },
  {
    id: 'pol-focus-milestone',
    minTier: 1,
    maxTier: 4,
    category: 'cabinet',
    weight: (s) => (s.activeFocus ? 5.5 : 0),
    build: (s) => {
      const node = FOCUS_TREE_NODES.find((n) => n.id === s.activeFocus?.nodeId);
      const focusTitle = node?.title ?? 'Program Strategis';
      return {
        id: `inbox-focus-${s.week}`,
        templateId: 'pol-focus-milestone',
        sender: 'Tim Pelaksana Focus',
        category: 'cabinet',
        title: `Kendala Lapangan Program "${focusTitle}"`,
        body: `Progres Focus "${focusTitle}" (${s.activeFocus?.progressWeeks ?? 0}/${s.activeFocus?.totalWeeks ?? 1} minggu) menghadapi hambatan koordinasi birokrasi dan pengadaan.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'push-budget',
            label: 'Suntik Dana Percepatan (-6M)',
            hint: 'Kas -6M, Approval +4, Moral Tim +6, Modal Politik +4',
            effects: {
              treasury: -6,
              approval: 4,
              politicalCapital: 4,
              cabinetMorale: 6,
              factions: { public: 3, parliament: 3 },
              logText: `Percepatan program "${focusTitle}" berjalan lancar setelah suntikan anggaran.`,
              netizenReaction: `Proyek "${focusTitle}" mulai kelihatan hasilnya di lapangan!`,
            },
          },
          {
            id: 'strict-audit',
            label: 'Perketat Pengawasan Tanpa Tambahan Dana',
            hint: 'Gratis kas, Stres +4, Moral Tim -3, Rakyat +3',
            effects: {
              stress: 4,
              approval: 2,
              politicalCapital: 3,
              cabinetMorale: -3,
              factions: { public: 3 },
              logText: `Pengawasan ketat diterapkan pada pelaksanaan "${focusTitle}".`,
              netizenReaction: 'Bagus! Jangan sampai proyek strategis bocor di tengah jalan.',
            },
          },
        ],
      };
    },
  },

  // === CABINET, PARLIAMENT, MILITARY, GEOPOLITICS & SOCIAL ===
  {
    id: 'cab-scandal-leak',
    minTier: 1,
    maxTier: 4,
    category: 'cabinet',
    weight: (s) => {
      const risky = s.cabinet.some(
        (c) => c.minister && c.minister.attributes.integrity <= 8 && !c.minister.scandalExposed
      );
      return risky ? 5.5 : 0;
    },
    build: (s) => {
      const risky = s.cabinet.find(
        (c) => c.minister && c.minister.attributes.integrity <= 8 && !c.minister.scandalExposed
      )?.minister;
      const staffName = risky?.name ?? 'Pejabat Teras';
      return {
        id: `inbox-scandal-${s.week}`,
        templateId: 'cab-scandal-leak',
        sender: 'Inspektorat & Jurnalis',
        category: 'cabinet',
        title: `Dugaan Penggelembungan Anggaran Pos ${staffName}`,
        body: `Media mengendus selisih harga pengadaan di pos ${staffName}. Utas netizen mulai menuntut klarifikasi resmi.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'audit-open',
            label: 'Buka Audit Transparan',
            hint: 'Approval +5, Rakyat +6, Modal Politik +5, Moral Tim & Parlemen turun',
            effects: {
              approval: 5,
              politicalCapital: 5,
              factions: { public: 6, parliament: -5 },
              cabinetMorale: -8,
              logText: `Audit terbuka diperintahkan terhadap pos kerja ${staffName}.`,
              netizenReaction: 'Akhirnya ada yang berani periksa anak buah sendiri! #BersihBersih',
            },
          },
          {
            id: 'cover-up',
            label: 'Redam & Tutupi Lewat Lobi (-8M)',
            hint: 'Moral aman sementara, kas -8M, Heat Investigasi +18%',
            effects: {
              treasury: -8,
              approval: -3,
              factions: { oligarch: 3, public: -5 },
              cabinetMorale: 5,
              logText: 'Isu dugaan markup anggaran diredam lewat negosiasi tertutup.',
              netizenReaction: 'Lho kok beritanya tiba-tiba hilang semua? Mencurigakan nih...',
            },
          },
        ],
      };
    },
  },
  {
    id: 'cab-dynasty-nepotism',
    minTier: 2,
    maxTier: 4,
    category: 'cabinet',
    weight: (s) => (s.president.dynastyCount > 0 || s.president.lifestyleLevel >= 2 ? 5.5 : 0),
    build: (s) => ({
      id: `inbox-dynasty-${s.week}`,
      templateId: 'cab-dynasty-nepotism',
      sender: 'Pengamat Kebijakan Publik',
      category: 'cabinet',
      title: 'Sorotan Publik: Gaya Hidup Elit & Politik Kekerabatan',
      body: `Potongan foto fasilitas mewah dan rekam jejak lingkaran terdekat ${s.president.name} viral diperdebatkan di tengah situasi ekonomi (${s.economy.inflation.toFixed(1)}% inflasi).`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'humble-gesture',
          label: 'Pangkas Protokoler Mewah & Donasikan Tunjangan',
          hint: 'Approval +5, Rakyat +6, Modal Politik +3',
          effects: {
            approval: 5,
            politicalCapital: 3,
            factions: { public: 6, parliament: -2 },
            logText: 'Pemangkasan fasilitas protokoler meredam kritik gaya hidup pejabat.',
            netizenReaction: 'Bagus lah mulai tahu diri di depan publik!',
          },
        },
        {
          id: 'ignore-critics',
          label: 'Tegaskan Semua Sudah Sesuai Aturan',
          hint: 'Stres +4, Rakyat -5, Loyalitas tim terjaga',
          effects: {
            approval: -4,
            stress: 4,
            cabinetMorale: 4,
            factions: { public: -5, oligarch: 2 },
            logText: 'Pihak istana membantah tudingan konflik kepentingan.',
            netizenReaction: 'Jawabannya selalu "sudah sesuai prosedur", bosen dengernya!',
          },
        },
      ],
    }),
  },
  {
    id: 'parl-coalition-bargain',
    minTier: 2,
    maxTier: 4,
    category: 'parliament',
    weight: (s) => (s.factions.parliament < 65 ? 5 : 2.5),
    build: (s) => ({
      id: `inbox-parl-${s.week}`,
      templateId: 'parl-coalition-bargain',
      sender: s.careerTier < 4 ? 'Ketua Fraksi DPRD' : 'Ketua Fraksi Parlemen',
      category: 'parliament',
      title: `Negosiasi Dana Aspirasi & Dukungan Koalisi (${s.currentYear})`,
      body: `Fraksi dewan meminta alokasi proyek daerah pemilihan sebelum menyetujui agenda kebijakanmu minggu ini.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'accept-deal',
          label: 'Setujui Kompromi Proyek Dewan (-10M)',
          hint: 'Parlemen +9, Modal Politik +6, Kas -10M, Rakyat -3',
          effects: {
            treasury: -10,
            politicalCapital: 6,
            factions: { parliament: 9, public: -3 },
            logText: 'Dana aspirasi disetujui demi kestabilan dukungan dewan.',
            netizenReaction: 'Bagi-bagi kue lagi di gedung dewan, rakyat kebagian remahan.',
          },
        },
        {
          id: 'reject-deal',
          label: 'Tolak Terbuka & Ajak Publik Mengawal',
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
    }),
  },
  {
    id: 'sec-military-budget',
    minTier: 3,
    maxTier: 4,
    category: 'crisis',
    weight: (s) => (s.factions.military < 55 || s.ideology === 'authoritarian' ? 5.5 : 2),
    build: (s) => ({
      id: `inbox-mil-${s.week}`,
      templateId: 'sec-military-budget',
      sender: 'Komando Keamanan & Pertahanan',
      category: 'crisis',
      title: 'Tuntutan Modernisasi Alutsista & Keamanan Wilayah',
      body: `Petinggi aparat meminta tambahan anggaran operasi dan peremajaan perlengkapan di tengah dinamika stabilitas (${s.factions.military}% dukungan militer).`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'approve-defense',
          label: 'Setujui Tambahan Anggaran Keamanan (-11M)',
          hint: 'Kas -11M, Militer +10, Otoritas +4, Rakyat -2',
          effects: {
            treasury: -11,
            authority: 4,
            factions: { military: 10, public: -2 },
            logText: 'Tambahan anggaran keamanan disetujui untuk menjaga soliditas aparat.',
            netizenReaction: 'Anggaran keamanan naik lagi, pastikan transparan dan tidak salah guna!',
          },
        },
        {
          id: 'defer-defense',
          label: 'Prioritaskan Kesejahteraan Sipil Terlebih Dahulu',
          hint: 'Rakyat +5, Militer -7, Modal Politik +3',
          effects: {
            approval: 3,
            politicalCapital: 3,
            factions: { public: 5, military: -7 },
            logText: 'Pengadaan alutsista ditunda demi menjaga alokasi belanja sipil.',
            netizenReaction: 'Sekolah dan rumah sakit memang harus lebih dulu dari proyek senjata!',
          },
        },
      ],
    }),
  },
  {
    id: 'geo-bloc-pressure',
    minTier: 4,
    maxTier: 4,
    category: 'parliament',
    weight: (s) => (s.geopolitics.west < 45 || s.geopolitics.east < 45 ? 6 : 2.5),
    build: (s) => {
      const westLow = s.geopolitics.west <= s.geopolitics.east;
      return {
        id: `inbox-geo-${s.week}`,
        templateId: 'geo-bloc-pressure',
        sender: 'Kementerian Luar Negeri',
        category: 'parliament',
        title: westLow
          ? 'Ultimatum Tarif Dagang Blok Barat'
          : 'Tekanan Proyek Infrastruktur Blok Timur',
        body: westLow
          ? `Blok Barat (relasi ${s.geopolitics.west}%) menuntut kepastian regulasi investasi dan standar lingkungan sebelum menyetujui perjanjian ekspor.`
          : `Blok Timur (relasi ${s.geopolitics.east}%) meminta konsesi pelabuhan strategis sebagai bagian dari paket kerja sama industri.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'geo-compromise',
            label: 'Teken Kesepakatan Terukur (+9M Ekspor)',
            hint: 'Kas +9M, Oligarki +4, Rakyat -3',
            effects: {
              treasury: 9,
              politicalCapital: 3,
              factions: { oligarch: 4, public: -3 },
              logText: 'Kesepakatan dagang luar negeri ditandatangani dengan klausul pengaman.',
              netizenReaction: 'Ekspor jalan sih, tapi kedaulatan ekonomi jangan sampai tergadai!',
            },
          },
          {
            id: 'geo-sovereign',
            label: 'Tolak Tekanan Asing & Utamakan Pasar Domestik',
            hint: 'Approval +5, Rakyat +6, Oligarki -5, Modal Politik +5',
            effects: {
              approval: 5,
              politicalCapital: 5,
              factions: { public: 6, oligarch: -5, military: 3 },
              logText: 'Pemerintah menolak tekanan blok asing demi kedaulatan ekonomi nasional.',
              netizenReaction: 'Keren! Jangan mau didikte kepentingan asing!',
            },
          },
        ],
      };
    },
  },
  {
    id: 'intel-heat-whistleblower',
    minTier: 2,
    maxTier: 4,
    category: 'intel',
    weight: (s) => (s.investigationHeat >= 35 || s.buzzerExposureCount > 0 ? 6 : 0),
    build: (s) => ({
      id: `inbox-whistle-${s.week}`,
      templateId: 'intel-heat-whistleblower',
      sender: 'Tim Hukum & Intelijen',
      category: 'intel',
      title: `Jejak Dokumen Rahasia Diburu Media (Heat ${s.investigationHeat}%)`,
      body: `Wartawan investigasi mulai menelusuri pola penganggaran dan operasi opini publik. Tekanan publik menuntut keterbukaan.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'audit-open',
          label: 'Buka Dokumen Non-Rahasia & Klarifikasi Resmi',
          hint: 'Heat Investigasi turun -14%, Approval +3, Stres +4',
          effects: {
            approval: 3,
            stress: 4,
            politicalCapital: 4,
            factions: { public: 5, parliament: -2 },
            logText: 'Keterbukaan dokumen meredakan kecurigaan investigasi media.',
            netizenReaction: 'Lumayan transparan, walau netizen masih tunggu kelanjutannya.',
          },
        },
          {
            id: 'cover-up',
            label: 'Gunakan Jalur Hukum & Lobi Redaksi (-8M)',
            hint: 'Kas -8M, Heat naik +18% jika bocor, Oligarki +2',
            effects: {
              treasury: -8,
              approval: -2,
              factions: { oligarch: 2, public: -4 },
              logText: 'Pendekatan hukum digunakan untuk menahan publikasi dokumen sensitif.',
              netizenReaction: 'Makin ditutupin makin bikin publik curiga ada yang besar!',
            },
          },
        ],
      }),
    },
  // === ADDITIONAL TIER 1 GRASSROOTS STORIES ===
  {
    id: 't1-trash-clinic',
    minTier: 1,
    maxTier: 1,
    category: 'crisis',
    weight: (s) => (s.economy.subsidyLevel === 'minimal' || s.economy.treasury < 25 ? 4.5 : 2.5),
    build: (s) => {
      const { homeProv } = getTargetProvinces(s);
      return {
        id: `inbox-t1-clinic-${s.week}`,
        templateId: 't1-trash-clinic',
        sender: 'Kader Posyandu & RT',
        category: 'crisis',
        title: `Penumpukan Sampah & Antrean Puskesmas di ${homeProv.name}`,
        body: `Armada sampah rusak dan obat dasar di klinik warga menipis akibat pengetatan anggaran. Warga mengeluhkan bau menyengat dan layanan lambat.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'fund-clinic-trash',
            label: 'Kucurkan Dana Darurat Kebersihan & Obat (-4M)',
            hint: 'Kas -4M, Approval +6, Unrest -8%, Rakyat +6',
            effects: {
              treasury: -4,
              approval: 6,
              politicalCapital: 4,
              targetProvinceId: homeProv.id,
              provinceUnrest: -8,
              provinceSupport: 6,
              factions: { public: 6 },
              logText: `Pengangkutan sampah dan stok obat klinik warga di ${homeProv.name} dipulihkan.`,
              netizenReaction: 'Akhirnya sampah diangkut dan posyandu ada obatnya lagi!',
            },
          },
          {
            id: 'volunteer-clean',
            label: 'Gerakkan Relawan Karang Taruna & Swadaya',
            hint: 'Gratis kas, Stamina -14, Modal Politik +4, Rakyat +3',
            effects: {
              stamina: -14,
              stress: 4,
              approval: 3,
              politicalCapital: 4,
              targetProvinceId: homeProv.id,
              provinceUnrest: -4,
              factions: { public: 3 },
              logText: 'Aksi bersih-bersih swadaya digelar bersama pemuda lingkungan.',
              netizenReaction: 'Lumayan bersih walau klinik masih butuh tambahan anggaran!',
            },
          },
        ],
      };
    },
  },
  {
    id: 't1-youth-security',
    minTier: 1,
    maxTier: 1,
    category: 'crisis',
    weight: (s) => (s.ideology === 'authoritarian' || s.factions.military < 55 ? 4 : 2.2),
    build: (s) => {
      const { homeProv } = getTargetProvinces(s);
      return {
        id: `inbox-t1-youth-${s.week}`,
        templateId: 't1-youth-security',
        sender: 'Ketua Keamanan Lingkungan',
        category: 'crisis',
        title: `Keluhan Balap Liar Malam & Ketertiban di ${homeProv.name}`,
        body: `Warga terganggu suara knalpot bising dan nongkrong hingga subuh. Sebagian warga minta razia keras, sementara pemuda minta lapangan olahraga.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'night-patrol',
            label: 'Aktifkan Ronda Malam & Razia Tegas',
            hint: 'Militer +6, Otoritas +4, Unrest -6%, Rakyat muda agak kecewa',
            effects: {
              approval: 2,
              authority: 4,
              targetProvinceId: homeProv.id,
              provinceUnrest: -6,
              factions: { military: 6, public: -1 },
              logText: 'Patroli ronda malam dan penertiban jalanan diperketat.',
              netizenReaction: 'Jalanan sepi malam ini, tapi anak muda butuh ruang nongkrong sehat juga!',
            },
          },
          {
            id: 'open-court',
            label: 'Buka Lapangan Futsal Malam & Turnamen (-3M)',
            hint: 'Kas -3M, Approval +5, Rakyat +6, Modal Politik +4',
            effects: {
              treasury: -3,
              approval: 5,
              politicalCapital: 4,
              targetProvinceId: homeProv.id,
              provinceUnrest: -7,
              provinceSupport: 5,
              factions: { public: 6 },
              logText: 'Lapangan olahraga malam menyalurkan energi pemuda secara positif.',
              netizenReaction: 'Solusi keren! Daripada kebut-kebutan di jalan mending ikut turnamen!',
            },
          },
        ],
      };
    },
  },
  {
    id: 't1-land-cert',
    minTier: 1,
    maxTier: 1,
    category: 'cabinet',
    weight: (s) => (s.investigationHeat >= 20 || s.economy.taxRate === 'high' ? 4.5 : 2.3),
    build: (s) => ({
      id: `inbox-t1-land-${s.week}`,
      templateId: 't1-land-cert',
      sender: 'Warga & Pengurus RT',
      category: 'cabinet',
      title: 'Isu Pungli Pengurusan Surat Tanah & KTP di Balai Warga',
      body: `Sejumlah warga mengeluh dimintai "uang pelicin" oleh oknum staf saat mengurus surat domisili dan sertifikat tanah.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'zero-pungli',
          label: 'Pasang Tarif Transparan Rp 0 & Sanksi Oknum',
          hint: 'Approval +6, Modal Politik +5, Rakyat +7, Moral Tim -4',
          effects: {
            approval: 6,
            politicalCapital: 5,
            cabinetMorale: -4,
            factions: { public: 7, parliament: -2 },
            logText: 'Layanan surat warga digratiskan dengan papan pengaduan terbuka.',
            netizenReaction: 'Mantap! Sikat habis budaya uang rokok di loket kelurahan!',
          },
        },
        {
          id: 'soft-warning',
          label: 'Beri Teguran Internal Tanpa Ribut',
          hint: 'Moral Tim aman, Rakyat -3, Approval -2',
          effects: {
            approval: -2,
            cabinetMorale: 3,
            factions: { public: -3 },
            logText: 'Teguran internal diberikan secara tertutup kepada staf loket.',
            netizenReaction: 'Kalau cuma ditegur diam-diam besok kejadian lagi!',
          },
        },
      ],
    }),
  },
  {
    id: 't1-digital-service',
    minTier: 1,
    maxTier: 1,
    category: 'intel',
    weight: (s) => (s.ideology === 'technocrat' || s.economy.gdpGrowth >= 4.0 ? 4 : 2),
    build: (s) => ({
      id: `inbox-t1-dig-${s.week}`,
      templateId: 't1-digital-service',
      sender: 'Staf Muda Kelurahan',
      category: 'intel',
      title: 'Usulan Layanan Pengaduan & Surat Online Lewat Ponsel',
      body: `Relawan IT lokal menawarkan pembuatan sistem antrean dan laporan warga berbasis ponsel agar pelayanan lebih cepat.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'launch-app',
          label: 'Dukung Peluncuran Layanan Digital (-3M)',
          hint: 'Kas -3M, Approval +5, Modal Politik +4, Moral Tim +4',
          effects: {
            treasury: -3,
            approval: 5,
            politicalCapital: 4,
            cabinetMorale: 4,
            factions: { public: 5, oligarch: 2 },
            logText: 'Layanan pengaduan dan surat online warga resmi diluncurkan.',
            netizenReaction: 'Urus surat tinggal klik dari HP, berasa tinggal di kota maju!',
          },
        },
        {
          id: 'keep-manual',
          label: 'Pertahankan Loket Tatap Muka untuk Lansia',
          hint: 'Gratis kas, Rakyat +2, Stamina -6',
          effects: {
            stamina: -6,
            approval: 2,
            factions: { public: 2 },
            logText: 'Layanan tatap muka dipertahankan agar warga senior tidak kesulitan.',
            netizenReaction: 'Ramah lansia sih bagus, tapi antreannya masih panjang banget.',
          },
        },
      ],
    }),
  },

  // === ADDITIONAL ECONOMIC CLIMATE & SECTOR STORIES (TIER 2-4) ===
  {
    id: 'eco-energy-tariff',
    minTier: 2,
    maxTier: 4,
    category: 'crisis',
    weight: (s, c) =>
      c.id === 'high_inflation' || c.id === 'stagflation' || s.economy.subsidyLevel === 'minimal'
        ? 5.5
        : 1.8,
    build: (s) => {
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `inbox-energy-${s.week}`,
        templateId: 'eco-energy-tariff',
        sender: 'Otoritas Energi & Transportasi',
        category: 'crisis',
        title: `Kenaikan Tarif Energi & Ongkos Angkutan di ${worstProv.name}`,
        body: `Biaya logistik naik seiring inflasi ${s.economy.inflation.toFixed(1)}% dan skema subsidi "${s.economy.subsidyLevel}". Sopir angkutan & ojek mengancam mogok serentak.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'fuel-voucher',
            label: 'Berikan Voucher Energi untuk Angkutan & UMKM (-10M)',
            hint: 'Kas -10M, Unrest -10%, Approval +5, Rakyat +6',
            effects: {
              treasury: -10,
              approval: 5,
              politicalCapital: 4,
              targetProvinceId: worstProv.id,
              provinceUnrest: -10,
              provinceSupport: 6,
              factions: { public: 6 },
              logText: 'Voucher energi bersubsidi diberikan ke pengemudi dan UMKM.',
              netizenReaction: 'Mantap! Driver ojol dan angkot langsung bernapas lega minggu ini!',
            },
          },
          {
            id: 'market-price-energy',
            label: 'Sesuaikan Tarif Bertahap & Percepat Transportasi Umum',
            hint: 'Oligarki +5, Kas +3M, Rakyat -4, Unrest +4%',
            effects: {
              treasury: 3,
              approval: -2,
              targetProvinceId: worstProv.id,
              provinceUnrest: 4,
              factions: { oligarch: 5, public: -4 },
              logText: 'Tarif energi disesuaikan bertahap agar tidak membebani kas.',
              netizenReaction: 'Ongkos naik duluan, bus umumnya kapan nyampe ke kompleks kami?!',
            },
          },
        ],
      };
    },
  },
  {
    id: 'eco-property-bubble',
    minTier: 2,
    maxTier: 4,
    category: 'parliament',
    weight: (s, c) => (c.id === 'boom' || s.economy.gdpGrowth >= 4.2 ? 5 : 0),
    build: (s) => {
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `inbox-prop-${s.week}`,
        templateId: 'eco-property-bubble',
        sender: 'Komunitas Pekerja Muda & Penyewa',
        category: 'parliament',
        title: `Lonjakan Harga Sewa Rumah & Gentrifikasi di ${worstProv.name}`,
        body: `Ekonomi yang tumbuh kencang (${s.economy.gdpGrowth}%) membuat pengembang memborong lahan, mendorong harga kos & hunian pekerja naik tajam.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'rent-cap-housing',
            label: 'Bangun Rusun Terjangkau & Batasi Kenaikan Sewa (-9M)',
            hint: 'Kas -9M, Approval +5, Rakyat +7, Oligarki -5',
            effects: {
              treasury: -9,
              approval: 5,
              politicalCapital: 4,
              economy: -4,
              targetProvinceId: worstProv.id,
              provinceUnrest: -7,
              provinceSupport: 6,
              factions: { public: 7, oligarch: -5 },
              logText: `Program hunian terjangkau diluncurkan untuk pekerja muda di ${worstProv.name}.`,
              netizenReaction: 'Akhirnya ada yang mikirin anak muda yang kejepit harga kontrakan!',
            },
          },
          {
            id: 'free-market-prop',
            label: 'Biarkan Mekanisme Pasar Properti Berjalan (+8M Pajak)',
            hint: 'Kas +8M, Oligarki +7, Rakyat -5',
            effects: {
              treasury: 8,
              approval: -3,
              economy: 4,
              factions: { oligarch: 7, public: -5 },
              logText: 'Pasar properti dibiarkan bebas sehingga mendongkrak pemasukan pajak.',
              netizenReaction: 'Pengembang makin tajir, pekerja makin terlempar ke pinggiran kota!',
            },
          },
        ],
      };
    },
  },
  {
    id: 'eco-credit-crunch',
    minTier: 2,
    maxTier: 4,
    category: 'crisis',
    weight: (s, c) =>
      c.id === 'debt_crunch' || s.economy.interestRate >= 5.5 || s.economy.gdpGrowth < 3.0 ? 5 : 1.2,
    build: (s) => ({
      id: `inbox-credit-${s.week}`,
      templateId: 'eco-credit-crunch',
      sender: 'Asosiasi Perbankan & UMKM',
      category: 'crisis',
      title: `Suku Bunga ${s.economy.interestRate}% Menekan Kredit Usaha Kecil`,
      body: `Tingginya biaya pinjaman membuat pengajuan kredit modal kerja seret dan memicu kekhawatiran kredit macet di sektor riil.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'interest-subsidy',
          label: 'Subsidi Bunga Kredit Mikro UMKM (-8M)',
          hint: 'Kas -8M, Approval +4, Rakyat +5, Oligarki +2',
          effects: {
            treasury: -8,
            approval: 4,
            politicalCapital: 4,
            factions: { public: 5, oligarch: 2 },
            logText: 'Skema subsidi bunga kredit mikro mencegah kebangkrutan usaha kecil.',
            netizenReaction: 'Bunga kredit turun buat pedagang kecil—ini baru kebijakan pro-riil!',
          },
        },
        {
          id: 'bank-caution',
          label: 'Perketat Syarat Kredit Demi Keamanan Bank',
          hint: 'Oligarki +4, Parlemen +2, Rakyat -4',
          effects: {
            approval: -2,
            factions: { oligarch: 4, parliament: 2, public: -4 },
            logText: 'Regulasi kehati-hatian perbankan diperketat di tengah suku bunga tinggi.',
            netizenReaction: 'Bank selamat, tapi pedagang pasar disuruh cari modal ke mana?!',
          },
        },
      ],
    }),
  },

  // === PROVINCE ROLE SPECIALTY STORIES (TIER 2-4) ===
  {
    id: 'prov-port-logistics',
    minTier: 2,
    maxTier: 4,
    category: 'crisis',
    weight: (s) => (s.map.provinces.some((p) => p.role === 'port') ? 4 : 0),
    build: (s) => {
      const portProv =
        s.map.provinces.find((p) => p.role === 'port') ?? getTargetProvinces(s).worstProv;
      return {
        id: `inbox-port-${s.week}`,
        templateId: 'prov-port-logistics',
        sender: `Otoritas Pelabuhan ${portProv.name}`,
        category: 'crisis',
        title: `Antrean Kontainer & Pungli Bongkar Muat di Pelabuhan ${portProv.name}`,
        body: `Keterlambatan logistik pelabuhan menghambat pasokan barang dan ikut mendorong kenaikan biaya distribusi (inflasi ${s.economy.inflation.toFixed(1)}%).`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'clean-port',
            label: 'Sidak Digitalisasi Pelabuhan & Pecat Oknum (-6M)',
            hint: 'Kas -6M, Approval +5, Oligarki +4, Rakyat +4, Unrest -6%',
            effects: {
              treasury: -6,
              approval: 5,
              politicalCapital: 4,
              targetProvinceId: portProv.id,
              provinceUnrest: -6,
              provinceSupport: 5,
              factions: { public: 4, oligarch: 4 },
              logText: `Pembersihan pungli dan digitalisasi bongkar muat di pelabuhan ${portProv.name}.`,
              netizenReaction: 'Waktu tunggu kontainer turun drastis! Harga barang harusnya ikut aman.',
            },
          },
          {
            id: 'port-concession',
            label: 'Serahkan Pengelolaan Terminal ke Konsorsium Swasta (+11M)',
            hint: 'Kas +11M, Oligarki +7, Rakyat -4',
            effects: {
              treasury: 11,
              approval: -2,
              targetProvinceId: portProv.id,
              provinceUnrest: 3,
              factions: { oligarch: 7, public: -4 },
              logText: `Konsesi terminal pelabuhan ${portProv.name} menambah kas +11M.`,
              netizenReaction: 'Aset strategis diserahkan ke swasta lagi demi dana cepat...',
            },
          },
        ],
      };
    },
  },
  {
    id: 'prov-mining-conflict',
    minTier: 2,
    maxTier: 4,
    category: 'crisis',
    weight: (s) => (s.map.provinces.some((p) => p.role === 'mining') ? 4.2 : 0),
    build: (s) => {
      const mineProv =
        s.map.provinces.find((p) => p.role === 'mining') ?? getTargetProvinces(s).worstProv;
      return {
        id: `inbox-mining-${s.week}`,
        templateId: 'prov-mining-conflict',
        sender: `Warga & Aktivis Lingkungan ${mineProv.name}`,
        category: 'crisis',
        title: `Konflik Limbah Tambang vs Royalti Daerah di ${mineProv.name}`,
        body: `Truk tambang merusak jalan warga dan air sungai mulai keruh, sementara perusahaan menawarkan setoran royalti besar jika operasi diperluas.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'suspend-mine',
            label: 'Hentikan Sementara & Wajibkan Pemulihan Lingkungan',
            hint: 'Approval +5, Rakyat +7, Unrest -10%, Oligarki -7',
            effects: {
              approval: 5,
              politicalCapital: 4,
              targetProvinceId: mineProv.id,
              provinceUnrest: -10,
              provinceSupport: 7,
              factions: { public: 7, oligarch: -7 },
              logText: `Operasi tambang bermasalah di ${mineProv.name} dibekukan hingga limbah ditangani.`,
              netizenReaction: 'Berani melawan taipan tambang demi sungai warga! Respect!',
            },
          },
          {
            id: 'take-royalty',
            label: 'Izinkan Ekspansi dengan Dana Kompensasi (+15M)',
            hint: 'Kas +15M, Oligarki +8, Rakyat -6, Unrest +8%',
            effects: {
              treasury: 15,
              approval: -4,
              targetProvinceId: mineProv.id,
              provinceUnrest: 8,
              factions: { oligarch: 8, public: -6 },
              logText: `Ekspansi tambang di ${mineProv.name} menambah kas +15M tetapi memicu protes warga.`,
              netizenReaction: 'Uangnya masuk kas pusat, penyakit limbahnya ditanggung warga lokal!',
            },
          },
        ],
      };
    },
  },
  {
    id: 'prov-border-smuggle',
    minTier: 2,
    maxTier: 4,
    category: 'crisis',
    weight: (s) =>
      s.map.provinces.some((p) => p.role === 'border') &&
      (s.economy.inflation >= 5.0 || s.economy.subsidyLevel === 'minimal')
        ? 4.8
        : s.map.provinces.some((p) => p.role === 'border')
        ? 2.2
        : 0,
    build: (s) => {
      const borderProv =
        s.map.provinces.find((p) => p.role === 'border') ?? getTargetProvinces(s).worstProv;
      return {
        id: `inbox-border-${s.week}`,
        templateId: 'prov-border-smuggle',
        sender: `Satgas Perbatasan ${borderProv.name}`,
        category: 'crisis',
        title: `Penyelundupan Barang Murah di Jalur Tikus ${borderProv.name}`,
        body: `Selisih harga akibat inflasi (${s.economy.inflation.toFixed(1)}%) memicu penyelundupan pangan lintas batas. Warga perbatasan justru bergantung pada pasokan murah itu.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'border-subsidy',
            label: 'Bangun Pasar Perbatasan Resmi & Subsidi Distribusi (-7M)',
            hint: 'Kas -7M, Unrest -8%, Rakyat +5, Militer +3',
            effects: {
              treasury: -7,
              approval: 4,
              politicalCapital: 4,
              targetProvinceId: borderProv.id,
              provinceUnrest: -8,
              provinceSupport: 6,
              factions: { public: 5, military: 3 },
              logText: `Pasar resmi dan logistik perbatasan dibuka di ${borderProv.name}.`,
              netizenReaction: 'Solusi manusiawi! Warga perbatasan dapat harga wajar tanpa selundupan!',
            },
          },
          {
            id: 'border-raid',
            label: 'Razia Total Aparat & Tutup Jalur Lintas',
            hint: 'Militer +6, Unrest +6%, Rakyat -4',
            effects: {
              approval: -2,
              targetProvinceId: borderProv.id,
              provinceUnrest: 6,
              factions: { military: 6, public: -4 },
              logText: `Operasi penertiban ketat digelar di perbatasan ${borderProv.name}.`,
              netizenReaction: 'Razia terus sih oke, tapi kirim sembako murah ke perbatasan dong!',
            },
          },
        ],
      };
    },
  },

  // === IDEOLOGY, CAREER AGE & TENURE STORIES ===
  {
    id: 'pol-ideology-shift',
    minTier: 2,
    maxTier: 4,
    category: 'parliament',
    weight: () => 3.5,
    build: (s) => {
      if (s.ideology === 'authoritarian') {
        return {
          id: `inbox-ideo-auth-${s.week}`,
          templateId: 'pol-ideology-shift',
          sender: 'Komisi Hak Sipil & Kampus',
          category: 'parliament',
          title: 'Petisi Nasional Menuntut Pelonggaran Aturan Keamanan',
          body: `Di bawah haluan ${IDEOLOGY_META[s.ideology].label}, akademisi dan aktivis mendesak pembatasan wewenang aparat terhadap aksi damai.`,
          mandatory: true,
          resolved: false,
          choices: [
            {
              id: 'ease-rules',
              label: 'Beri Ruang Ekspresi & Dialog Terbuka',
              hint: 'Rakyat +6, Approval +4, Otoritas -6, Militer -4',
              effects: {
                approval: 4,
                authority: -6,
                politicalCapital: 3,
                factions: { public: 6, military: -4 },
                logText: 'Aturan aksi penyampaian pendapat sedikit dilonggarkan.',
                netizenReaction: 'Mulai agak lega ruang bicaranya, jangan cuma janji ya!',
              },
            },
            {
              id: 'hold-order',
              label: 'Pertahankan Ketertiban Demi Stabilitas Ekonomi',
              hint: 'Militer +6, Otoritas +4, Rakyat -5',
              effects: {
                approval: -2,
                authority: 4,
                factions: { military: 6, public: -5 },
                logText: 'Pendekatan keamanan penuh dipertahankan untuk menjaga stabilitas.',
                netizenReaction: 'Stabilitas terus alasannya, suara kritis makin sulit bernapas.',
              },
            },
          ],
        };
      }
      if (s.ideology === 'socialist') {
        return {
          id: `inbox-ideo-soc-${s.week}`,
          templateId: 'pol-ideology-shift',
          sender: 'Serikat Pekerja & Dewan Ekonomi',
          category: 'parliament',
          title: 'Desakan Ambil Alih Aset Strategis & Layanan Publik Gratis',
          body: `Basis pendukung haluan Sosialis Populis menuntut perluasan peran negara di sektor pangan dan transportasi.`,
          mandatory: true,
          resolved: false,
          choices: [
            {
              id: 'expand-public',
              label: 'Perkuat Perusahaan Publik & Tarif Bersubsidi (-10M)',
              hint: 'Kas -10M, Rakyat +7, Ekonomi -6, Oligarki -6',
              effects: {
                treasury: -10,
                approval: 5,
                economy: -6,
                factions: { public: 7, oligarch: -6 },
                logText: 'Peran layanan publik negara diperluas secara signifikan.',
                netizenReaction: 'Transportasi dan layanan dasar milik rakyat! Ini baru komitmen!',
              },
            },
            {
              id: 'mixed-model',
              label: 'Gandeng Kemitraan Swasta Terbatas (+5M)',
              hint: 'Kas +5M, Oligarki +5, Rakyat -3',
              effects: {
                treasury: 5,
                economy: 4,
                factions: { oligarch: 5, public: -3 },
                logText: 'Skema campuran negara-swasta dipilih agar kas tetap aman.',
                netizenReaction: 'Katanya populis tapi masih ngasih porsi ke swasta juga...',
              },
            },
          ],
        };
      }
      if (s.ideology === 'technocrat') {
        return {
          id: `inbox-ideo-tek-${s.week}`,
          templateId: 'pol-ideology-shift',
          sender: 'Serikat Pegawai & Pelaku Usaha',
          category: 'parliament',
          title: 'Protes Otomatisasi Birokrasi & Pemangkasan Prosedur',
          body: `Kebijakan efisiensi berbasis data ala Teknokrat memangkas meja birokrasi, namun pegawai lama dan kelompok buruh memprotes hilangnya posisi kerja.`,
          mandatory: true,
          resolved: false,
          choices: [
            {
              id: 'retrain-staff',
              label: 'Sediakan Dana Pelatihan Ulang Pegawai (-6M)',
              hint: 'Kas -6M, Approval +4, Moral Tim +6, Rakyat +4',
              effects: {
                treasury: -6,
                approval: 4,
                cabinetMorale: 6,
                factions: { public: 4, oligarch: 3 },
                logText: 'Program pelatihan ulang membuat transformasi digital berjalan mulus.',
                netizenReaction: 'Efisiensi jalan tapi nasib pekerja tetap dipikirin. Cerdas!',
              },
            },
            {
              id: 'pure-efficiency',
              label: 'Lanjutkan Efisiensi Tanpa Kompromi (+6M Hemat)',
              hint: 'Kas +6M, Oligarki +6, Rakyat -4, Moral Tim -5',
              effects: {
                treasury: 6,
                cabinetMorale: -5,
                factions: { oligarch: 6, public: -4 },
                logText: 'Perampingan birokrasi dijalankan penuh demi efisiensi anggaran.',
                netizenReaction: 'Terlalu dingin kayak kalkulator, tidak melihat dampak manusianya!',
              },
            },
          ],
        };
      }
      return {
        id: `inbox-ideo-ref-${s.week}`,
        templateId: 'pol-ideology-shift',
        sender: 'Forum Demokrasi & Koalisi',
        category: 'parliament',
        title: 'Debat Prosedur Lambat vs Aksi Cepat Pemerintah',
        body: `Publik mengeluhkan pembahasan kebijakan di parlemen berjalan bertele-tele sementara persoalan di lapangan mendesak.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'fast-consensus',
            label: 'Gelar Rapat Maraton Lintas Fraksi (Stamina -12)',
            hint: 'Stamina -12, Parlemen +6, Modal Politik +5, Approval +3',
            effects: {
              stamina: -12,
              stress: 5,
              approval: 3,
              politicalCapital: 5,
              factions: { parliament: 6, public: 3 },
              logText: 'Kompromi lintas fraksi berhasil mempercepat pengesahan agenda publik.',
              netizenReaction: 'Nah gitu dong, debat boleh panas tapi keputusan tetap keluar!',
            },
          },
          {
            id: 'bypass-noise',
            label: 'Terbitkan Peraturan Cepat Tanpa Menunggu Sidang',
            hint: 'Otoritas +6, Parlemen -6, Modal Politik +3',
            effects: {
              authority: 6,
              politicalCapital: 3,
              factions: { parliament: -6, military: 3 },
              logText: 'Peraturan eksekutif cepat diambil untuk memotong kebuntuan dewan.',
              netizenReaction: 'Cepat sih, tapi hati-hati menabrak mekanisme demokrasi!',
            },
          },
        ],
      };
    },
  },
  {
    id: 'car-tenure-fatigue',
    minTier: 1,
    maxTier: 4,
    category: 'intel',
    weight: (s) => (s.tenureInCurrentTier >= 2 || s.president.age >= 58 || s.president.age <= 31 ? 4.5 : 1.2),
    build: (s) => {
      const isYoung = s.president.age <= 34;
      const isSenior = s.president.age >= 58;
      return {
        id: `inbox-tenure-${s.week}`,
        templateId: 'car-tenure-fatigue',
        sender: 'Survei Opini Publik',
        category: 'intel',
        title: isSenior
          ? `Isu Stamina & Regenerasi di Usia ${s.president.age} Tahun`
          : isYoung
          ? `Ujian Jam Terbang Pemimpin Muda (${s.president.age} Thn)`
          : `Evaluasi ${s.tenureInCurrentTier + 1} Tahun Menjabat: Jenuh atau Dipercaya?`,
        body: isSenior
          ? `Lawan politik menyoroti faktor usia (${s.president.age} thn) dan jadwal padatmu, mempertanyakan apakah ritme kerja masih segesit dulu.`
          : isYoung
          ? `Politisi senior meremehkan pengalamanmu di usia ${s.president.age} thn, sementara generasi muda menaruh ekspektasi tinggi.`
          : `Setelah ${s.tenureInCurrentTier + 1} tahun di posisi ini, pemilih mulai menagih terobosan baru agar pemerintahan tidak terasa jalan di tempat.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'townhall-fresh',
            label: 'Gelar Dialog Terbuka & Tunjukkan Gagasan Baru (Stamina -12)',
            hint: 'Approval +5, Modal Politik +5, Rakyat +5, Stamina -12',
            effects: {
              stamina: -12,
              stress: 4,
              approval: 5,
              politicalCapital: 5,
              factions: { public: 5 },
              logText: 'Dialog terbuka menyegarkan kembali kepercayaan pemilih.',
              netizenReaction: 'Terlepas dari usia dan lamanya menjabat, gagasannya masih relevan!',
            },
          },
          {
            id: 'delegate-team',
            label: 'Perkuat Delegasi ke Tim & Fokus Strategi Inti',
            hint: 'Stamina +6, Stres -5, Moral Tim +6, Parlemen +3',
            effects: {
              stamina: 6,
              stress: -5,
              cabinetMorale: 6,
              factions: { parliament: 3 },
              logText: 'Pendelegasian tugas memperkuat soliditas tim dan menjaga stamina.',
              netizenReaction: 'Tim di belakangnya makin kelihatan kerja kompaknya minggu ini.',
            },
          },
        ],
      };
    },
  },
  {
    id: 'soc-viral-satire',
    minTier: 1,
    maxTier: 4,
    category: 'intel',
    weight: () => 2.2,
    build: (s) => {
      const climate = getEconomicClimate(s);
      return {
        id: `inbox-viral-${s.week}`,
        templateId: 'soc-viral-satire',
        sender: 'Tim Komunikasi Media',
        category: 'intel',
        title: `Parodi Viral Netizen Soal "${climate.label}"`,
        body: `Kreator konten membuat video satir tentang cara pemerintahanmu (usia ${s.president.age} thn) merespons kondisi ${climate.label.toLowerCase()}.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'collab-meme',
            label: 'Balas dengan Penjelasan Santai + Data Ringkas',
            hint: 'Approval +4, Modal Politik +5, Rakyat +5, Stres +3',
            effects: {
              approval: 4,
              stress: 3,
              politicalCapital: 5,
              factions: { public: 5, military: -1 },
              logText: 'Membalas parodi netizen dengan data ringkas dan humor elegan.',
              netizenReaction: 'WKWKWK sadar meme tapi tetep ngasih data! Respect dikit lah.',
            },
          },
          {
            id: 'ignore-work',
            label: 'Abaikan & Fokus Evaluasi Kinerja Lapangan',
            hint: 'Stamina -5, Militer +2, Oligarki +2',
            effects: {
              stamina: -5,
              factions: { military: 2, oligarch: 2 },
              logText: 'Memilih fokus pada rapat teknis dan mengabaikan riuh media sosial.',
              netizenReaction: 'Adminnya lagi mode kerja serius nih, tumben gak bales sindiran.',
            },
          },
        ],
      };
    },
  },
  // === CONSEQUENCE ARCS TRIGGERED BY PLAYER ACTIONS (storyFlags) ===
  {
    id: 'arc-coverup-leak',
    minTier: 1,
    maxTier: 4,
    category: 'intel',
    weight: (s) => ((s.storyFlags ?? []).includes('coverup_done') ? 11 : 0),
    build: (s) => ({
      id: `inbox-arccover-${s.week}`,
      templateId: 'arc-coverup-leak',
      sender: 'Jurnalis Investigasi & Intelijen',
      category: 'intel',
      title: 'BUNTUT LOBI TERTUTUP: Memo Negosiasi Skandal Bocor!',
      body: `Upaya meredam kasus pekan lalu berbalik arah! Salinan memo lobi tertutup kini beredar di redaksi media dan memicu kemarahan publik.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'audit-open',
          label: 'Akui & Buka Semua Dokumen ke Publik Sekarang',
          hint: 'Approval +3, Rakyat +5, Heat turun -14%, Stres +6',
          effects: {
            approval: 3,
            stress: 6,
            politicalCapital: 4,
            factions: { public: 5, parliament: -4 },
            cabinetMorale: -5,
            logText: 'Setelah memo bocor, pemerintah membuka dokumen secara penuh kepada publik.',
            netizenReaction: 'Telat sih ngakunya setelah bocor, tapi lebih baik daripada ngeles terus!',
          },
        },
        {
          id: 'blame-rogue',
          label: 'Kambinghitamkan Staf Lapangan & Bantah Keterlibatan',
          hint: 'Approval -5, Rakyat -7, Moral Tim -10, Parlemen -3',
          effects: {
            approval: -5,
            stress: 5,
            cabinetMorale: -10,
            factions: { public: -7, parliament: -3 },
            logText: 'Istana membantah keterlibatan dan menyalahkan oknum pelaksana.',
            netizenReaction: 'Klasik! Kalau ketahuan langsung buang badan ke bawahan!',
          },
        },
      ],
    }),
  },
  {
    id: 'arc-audit-retaliation',
    minTier: 2,
    maxTier: 4,
    category: 'parliament',
    weight: (s) => ((s.storyFlags ?? []).includes('audit_done') ? 9.5 : 0),
    build: (s) => ({
      id: `inbox-arcaudit-${s.week}`,
      templateId: 'arc-audit-retaliation',
      sender: 'Pimpinan Fraksi Koalisi',
      category: 'parliament',
      title: 'BUNTUT AUDIT TERBUKA: Elit Partai Meradang & Mengancam Koalisi',
      body: `Langkahmu membuka audit pekan lalu memukul jaringan patronase politisi dewan. Beberapa tokoh koalisi mengancam memperlambat persetujuan agenda.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'rally-public-anti-graft',
          label: 'Galang Dukungan Publik & Tantang Dewan Secara Terbuka',
          hint: 'Approval +5, Rakyat +7, Modal Politik +5, Parlemen -6',
          effects: {
            approval: 5,
            politicalCapital: 5,
            factions: { public: 7, parliament: -6 },
            logText: 'Pemerintah menggandeng publik untuk mengawal agenda bersih-bersih birokrasi.',
            netizenReaction: 'Lawan terus koruptor berjas! Rakyat di belakang pemimpin yang bersih!',
          },
        },
        {
          id: 'quiet-truce',
          label: 'Beri Jaminan Proyek Daerah untuk Menenangkan Koalisi (-8M)',
          hint: 'Kas -8M, Parlemen +8, Rakyat -3',
          effects: {
            treasury: -8,
            factions: { parliament: 8, public: -3 },
            logText: 'Kompromi anggaran daerah ditawarkan untuk meredam gejolak koalisi.',
            netizenReaction: 'Hati-hati jangan sampai audit kemarin cuma jadi gertak sambal!',
          },
        },
      ],
    }),
  },
  {
    id: 'arc-blunder-fallout',
    minTier: 1,
    maxTier: 4,
    category: 'intel',
    weight: (s) => ((s.storyFlags ?? []).includes('blunder_done') ? 11 : 0),
    build: (s) => ({
      id: `inbox-arcblunder-${s.week}`,
      templateId: 'arc-blunder-fallout',
      sender: 'Tim Komunikasi & Krisis',
      category: 'intel',
      title: 'BUNTUT UCAPAN VIRAL AKHIR PEKAN: Gelombang Parodi & Petisi',
      body: `Potongan video keceplosan saat wawancara Sabtu masih memuncaki tren sosmed. Ribuan stiker dan petisi warga menuntut klarifikasi resmi.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'sincere-apology',
          label: 'Sampaikan Permintaan Maaf Tulus & Turun Menyapa Warga',
          hint: 'Approval +5, Rakyat +6, Stamina -10, Stres -4',
          effects: {
            approval: 5,
            stamina: -10,
            stress: -4,
            politicalCapital: 3,
            factions: { public: 6 },
            logText: 'Permintaan maaf terbuka meredakan gelombang kemarahan atas blunder siaran.',
            netizenReaction: 'Respect mau minta maaf tanpa ngeles "dipelintir media"!',
          },
        },
        {
          id: 'claim-misquoted',
          label: 'Klaim Ucapan Dipotong Konteksnya oleh Lawan Politik',
          hint: 'Approval -4, Rakyat -5, Militer +2',
          effects: {
            approval: -4,
            factions: { public: -5, military: 2 },
            logText: 'Tim media menuding potongan video blunder telah dipelintir konteksnya.',
            netizenReaction: 'Siaran LIVE ditonton jutaan orang kok masih bilang dipelintir?!',
          },
        },
      ],
    }),
  },
  {
    id: 'arc-loan-scrutiny',
    minTier: 2,
    maxTier: 4,
    category: 'parliament',
    weight: (s) => ((s.storyFlags ?? []).includes('loan_taken') ? 9 : 0),
    build: (s) => ({
      id: `inbox-arcloan-${s.week}`,
      templateId: 'arc-loan-scrutiny',
      sender: 'Komisi Anggaran & Pengamat Ekonomi',
      category: 'parliament',
      title: `PASCA PENARIKAN UTANG: Publik Menagih Rincian Alokasi (${s.economy.debt}M)`,
      body: `Penambahan pinjaman obligasi baru memicu perdebatan tajam. Warga dan parlemen menuntut jaminan dana utang tidak habis untuk belanja rutin pejabat.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'publish-debt-ledger',
          label: 'Terbitkan Dasbor Terbuka Proyek Pembiayaan Utang',
          hint: 'Approval +4, Modal Politik +4, Parlemen +4, Rakyat +4',
          effects: {
            approval: 4,
            politicalCapital: 4,
            factions: { parliament: 4, public: 4, oligarch: 2 },
            logText: 'Dasbor transparansi alokasi utang diluncurkan untuk meredakan kecemasan publik.',
            netizenReaction: 'Bagus! Biar semua bisa ngecek utang negara dipakai bangun apa aja.',
          },
        },
        {
          id: 'lock-spending',
          label: 'Kunci Rapat & Percepat Proyek Strategis Tanpa Publikasi Detail',
          hint: 'Oligarki +3, Rakyat -4, Parlemen -3',
          effects: {
            approval: -2,
            factions: { oligarch: 3, public: -4, parliament: -3 },
            logText: 'Alokasi dana pinjaman dikelola tertutup demi kecepatan eksekusi.',
            netizenReaction: 'Utangnya dibagi rata ke rakyat bayar pajak, rinciannya malah dirahasiakan!',
          },
        },
      ],
    }),
  },
  {
    id: 'arc-reshuffle-turmoil',
    minTier: 1,
    maxTier: 4,
    category: 'cabinet',
    weight: (s) => ((s.storyFlags ?? []).includes('reshuffle_done') ? 9 : 0),
    build: (s) => ({
      id: `inbox-arcreshuffle-${s.week}`,
      templateId: 'arc-reshuffle-turmoil',
      sender: `Sekretariat ${CAREER_TIER_META[s.careerTier].staffTitle}`,
      category: 'cabinet',
      title: 'PASCA RESHUFFLE: Birokrasi Tegang & Kubu Partai Menuntut Kursi',
      body: `Pencopotan pejabat pekan lalu memicu kasak-kusuk di kantor dinas/kementerian. Staf menunggu kepastian arah kerja dan partai koalisi melobi jatah pengganti.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'merit-promise',
          label: 'Tegaskan Pengganti Wajib Profesional & Target Kinerja Jelas',
          hint: 'Approval +4, Rakyat +5, Moral Tim +5, Parlemen -4',
          effects: {
            approval: 4,
            politicalCapital: 4,
            cabinetMorale: 5,
            factions: { public: 5, parliament: -4 },
            logText: 'Arahan meritokrasi pasca-reshuffle menenangkan jajaran birokrasi.',
            netizenReaction: 'Jangan kasih kursi strategis ke titipan partai gagal ya!',
          },
        },
        {
          id: 'appease-coalition',
          label: 'Konsultasi dengan Pimpinan Partai untuk Jaga Stabilitas',
          hint: 'Parlemen +6, Moral Tim +2, Rakyat -2',
          effects: {
            cabinetMorale: 2,
            factions: { parliament: 6, public: -2 },
            logText: 'Konsultasi koalisi dilakukan untuk meredakan gesekan pasca-reshuffle.',
            netizenReaction: 'Ujung-ujungnya kompromi politik lagi buat ngisi kursi kosong...',
          },
        },
      ],
    }),
  },
  {
    id: 'arc-tax-shock',
    minTier: 1,
    maxTier: 4,
    category: 'crisis',
    weight: (s) => ((s.storyFlags ?? []).includes('tax_changed') ? 8.5 : 0),
    build: (s) => ({
      id: `inbox-arctax-${s.week}`,
      templateId: 'arc-tax-shock',
      sender: 'Pasar & Pelaku Usaha',
      category: 'crisis',
      title: `REAKSI PASCA PERUBAHAN PAJAK (${s.economy.taxRate.toUpperCase()})`,
      body: `Pelaku pasar dan pedagang langsung menyesuaikan harga jual serta rencana belanja setelah perubahan tarif pajak yang kamu sahkan.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'tax-transition-guide',
          label: 'Beri Masa Transisi & Pendampingan UMKM (-4M)',
          hint: 'Kas -4M, Approval +4, Rakyat +4, Oligarki +3',
          effects: {
            treasury: -4,
            approval: 4,
            politicalCapital: 3,
            factions: { public: 4, oligarch: 3 },
            logText: 'Masa transisi pajak membantu UMKM menyesuaikan pembukuan tanpa gejolak harga.',
            netizenReaction: 'Kebijakan transisinya rapi, pedagang kecil tidak mendadak kaget!',
          },
        },
        {
          id: 'enforce-immediate',
          label: 'Berlakukan Segera Tanpa Pengecualian (+5M)',
          hint: 'Kas +5M, Parlemen +2, Rakyat -3',
          effects: {
            treasury: 5,
            approval: -2,
            factions: { parliament: 2, public: -3 },
            logText: 'Tarif pajak baru diberlakukan langsung tanpa masa pengecualian.',
            netizenReaction: 'Aturan mendadak langsung jalan, pelaku usaha kecil kelimpungan!',
          },
        },
      ],
    }),
  },

  // === BACKGROUND ORIGIN STORIES ===
  {
    id: 'bg-origin-dilemma',
    minTier: 1,
    maxTier: 4,
    category: 'intel',
    weight: () => 3.6,
    build: (s) => {
      const bg = s.president.background;
      if (bg === 'activist') {
        return {
          id: `inbox-bg-act-${s.week}`,
          templateId: 'bg-origin-dilemma',
          sender: 'Komunitas Aktivis & Kreator Lama',
          category: 'intel',
          title: 'Rekan Seperjuangan Menagih Janji Idealisme Zaman Aksi',
          body: `Teman-teman aktivis saat kamu belum menjabat mengirim surat terbuka: "Jangan berubah jadi politisi elitis setelah duduk di kursi empuk!"`,
          mandatory: true,
          resolved: false,
          choices: [
            {
              id: 'host-activist',
              label: 'Undang Mereka Masuk Forum Kebijakan & Terima Kritik',
              hint: 'Approval +5, Rakyat +6, Modal Politik +4, Militer -2',
              effects: {
                approval: 5,
                politicalCapital: 4,
                factions: { public: 6, military: -2 },
                logText: 'Audiensi terbuka dengan jaringan aktivis menjaga legitimasi akar rumput.',
                netizenReaction: 'Masih mau duduk lesehan bareng teman seperjuangan lama. Respect!',
              },
            },
            {
              id: 'state-duty',
              label: 'Jelaskan Mengelola Pemerintahan Butuh Kompromi Realistis',
              hint: 'Parlemen +5, Oligarki +3, Rakyat -3',
              effects: {
                factions: { parliament: 5, oligarch: 3, public: -3 },
                logText: 'Menegaskan tanggung jawab kenegaraan berbeda dengan orasi jalanan.',
                netizenReaction: 'Yah sudah mulai ngomong "kompromi realistis"... tanda-tanda lupa kawan lama.',
              },
            },
          ],
        };
      }
      if (bg === 'tycoon') {
        return {
          id: `inbox-bg-tyc-${s.week}`,
          templateId: 'bg-origin-dilemma',
          sender: 'Mantan Mitra Konsorsium Bisnis',
          category: 'cabinet',
          title: 'Mantan Rekan Usaha Melobi Prioritas Proyek Pemerintah',
          body: `Rekan bisnis lamamu menawarkan "dukungan dana politik" jika perusahaan mereka dimenangkan dalam pengadaan wilayah.`,
          mandatory: true,
          resolved: false,
          choices: [
            {
              id: 'reject-old-pal',
              label: 'Tolak Tegas & Wajibkan Tender Terbuka',
              hint: 'Approval +5, Rakyat +6, Oligarki -6, Modal Politik +4',
              effects: {
                approval: 5,
                politicalCapital: 4,
                factions: { public: 6, oligarch: -6 },
                logText: 'Menolak lobi mantan mitra bisnis dan membuka tender proyek secara transparan.',
                netizenReaction: 'Keren! Pengusaha jadi pejabat tapi tidak bagi-bagi proyek ke kroni!',
              },
            },
            {
              id: 'wink-deal',
              label: 'Akomodasi Lewat Skema Subkontraktor (+12M)',
              hint: 'Kas +12M, Oligarki +7, Heat +18% (cover-up), Rakyat -4',
              effects: {
                treasury: 12,
                approval: -3,
                factions: { oligarch: 7, public: -4 },
                logText: 'Mantan mitra bisnis mendapat akses proyek melalui skema kemitraan.',
                netizenReaction: 'Kok pemenang tendernya lingkaran lama lagi sih?! #KonflikKepentingan',
              },
            },
          ],
        };
      }
      if (bg === 'military_vet') {
        return {
          id: `inbox-bg-mil-${s.week}`,
          templateId: 'bg-origin-dilemma',
          sender: 'Ikatan Purnawirawan & Keamanan',
          category: 'crisis',
          title: 'Korps Lama Mengusulkan Penempatan Perwira di Pos Sipil',
          body: `Senior dan rekan seangkatanmu mendorong penunjukan figur berlatar aparat untuk mempercepat disiplin birokrasi sipil.`,
          mandatory: true,
          resolved: false,
          choices: [
            {
              id: 'civilian-supremacy',
              label: 'Tolak Halus & Pertahankan Supremasi Sipil',
              hint: 'Approval +4, Rakyat +5, Parlemen +4, Militer -5',
              effects: {
                approval: 4,
                politicalCapital: 4,
                factions: { public: 5, parliament: 4, military: -5 },
                logText: 'Menjaga batas tegas antara jabatan sipil dan komando keamanan.',
                netizenReaction: 'Meskipun purnawirawan, tetap hormati ranah sipil! Salut!',
              },
            },
            {
              id: 'appoint-brass',
              label: 'Setujui Penempatan di Pos Logistik & Ketertiban',
              hint: 'Militer +8, Otoritas +5, Rakyat -4',
              effects: {
                authority: 5,
                factions: { military: 8, public: -4 },
                logText: 'Sejumlah posisi pengawasan logistik diisi figur berdisiplin militer.',
                netizenReaction: 'Awas jangan sampai urusan sipil semua diseragamkan!',
              },
            },
          ],
        };
      }
      if (bg === 'party_cadre') {
        return {
          id: `inbox-bg-par-${s.week}`,
          templateId: 'bg-origin-dilemma',
          sender: 'Dewan Pimpinan Pusat Partai',
          category: 'parliament',
          title: 'Petinggi Partai Pengusung Menagih "Konsolidasi Kader"',
          body: `Partai yang membesarkan karier politikmu meminta prioritas program bantuan diarahkan ke basis konstituen partai.`,
          mandatory: true,
          resolved: false,
          choices: [
            {
              id: 'serve-all',
              label: 'Tegaskan Bantuan Berbasis Data Kemiskinan, Bukan Partai',
              hint: 'Approval +5, Rakyat +6, Parlemen -5, Modal Politik +4',
              effects: {
                approval: 5,
                politicalCapital: 4,
                factions: { public: 6, parliament: -5 },
                logText: 'Menolak politisasi bantuan sosial demi keadilan bagi seluruh warga.',
                netizenReaction: 'Sekarang pemimpin seluruh rakyat, bukan cuma petugas partai!',
              },
            },
            {
              id: 'prioritize-base',
              label: 'Arahkan Sebagian Program ke Basis Konstituen (-6M)',
              hint: 'Kas -6M, Parlemen +8, Rakyat -3',
              effects: {
                treasury: -6,
                factions: { parliament: 8, public: -3 },
                logText: 'Program sosial disinkronkan dengan usulan jaringan kader partai.',
                netizenReaction: 'Bansosnya kok cuma ramai di wilayah basis partai penguasa?',
              },
            },
          ],
        };
      }
      return {
        id: `inbox-bg-bur-${s.week}`,
        templateId: 'bg-origin-dilemma',
        sender: 'Korps Senior Birokrasi',
        category: 'cabinet',
        title: 'Birokrat Senior Menolak Pemangkasan Aturan Teknis',
        body: `Pejabat karir lama merasa perubahan alur kerja digitalmu mengganggu tatanan senioritas yang sudah puluhan tahun berjalan.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'reform-bureaucracy',
            label: 'Terapkan Sistem Evaluasi Kinerja Berbasis Hasil',
            hint: 'Approval +4, Moral Tim -3, Rakyat +5, Oligarki +3',
            effects: {
              approval: 4,
              politicalCapital: 4,
              cabinetMorale: -3,
              factions: { public: 5, oligarch: 3 },
              logText: 'Reformasi kinerja birokrasi menyingkirkan budaya kerja asal bapak senang.',
              netizenReaction: 'Mantap! Birokrasi jangan lambat gara-gara senioritas!',
            },
          },
          {
            id: 'honor-seniority',
            label: 'Rangkul Pejabat Senior sebagai Dewan Penasihat',
            hint: 'Moral Tim +6, Parlemen +3, Modal Politik +2',
            effects: {
              cabinetMorale: 6,
              politicalCapital: 2,
              factions: { parliament: 3 },
              logText: 'Pendekatan persuasif meredakan resistensi pejabat senior.',
              netizenReaction: 'Damai sih di kantor, semoga pelayanannya tetap ngebut ya.',
            },
          },
        ],
      };
    },
  },

  // === DYNAMIC CIVIC, DISASTER, CYBER & HEALTH CRISES ===
  {
    id: 'evt-cyber-ransom',
    minTier: 2,
    maxTier: 4,
    category: 'intel',
    weight: () => 3.4,
    build: (s) => ({
      id: `inbox-cyber-${s.week}`,
      templateId: 'evt-cyber-ransom',
      sender: 'Tim Keamanan Siber',
      category: 'intel',
      title: 'Serangan Ransomware Mengunci Server Layanan Publik!',
      body: `Peretas mengklaim membobol basis data administrasi warga dan meminta tebusan agar tidak menjual data ke forum gelap.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'rebuild-cyber',
          label: 'Tolak Tebusan & Bangun Ulang Infrastruktur Aman (-9M)',
          hint: 'Kas -9M, Approval +4, Modal Politik +5, Rakyat +4',
          effects: {
            treasury: -9,
            approval: 4,
            politicalCapital: 5,
            factions: { public: 4, military: 3 },
            logText: 'Menolak tebusan peretas dan memperkuat enkripsi server publik.',
            netizenReaction: 'Bagus jangan mau diperas hacker! Tapi segera ganti password admin yang gampang!',
          },
        },
        {
          id: 'quiet-patch',
          label: 'Tutup Layanan Online Sementara & Tambal Seadanya',
          hint: 'Gratis kas, Rakyat -5, Approval -3, Unrest +5%',
          effects: {
            approval: -3,
            unrestAll: 5,
            factions: { public: -5 },
            logText: 'Layanan digital offline sementara akibat gangguan keamanan siber.',
            netizenReaction: 'Server pemerintah tumbang terus, data KTP kami jadi santapan hacker!',
          },
        },
      ],
    }),
  },
  {
    id: 'evt-drought-harvest',
    minTier: 1,
    maxTier: 4,
    category: 'crisis',
    weight: (s, c) =>
      c.id === 'high_inflation' ||
      c.id === 'stagflation' ||
      s.map.provinces.some((p) => p.role === 'agrarian')
        ? 4.2
        : 2,
    build: (s) => {
      const agrProv =
        s.map.provinces.find((p) => p.role === 'agrarian') ?? getTargetProvinces(s).worstProv;
      return {
        id: `inbox-drought-${s.week}`,
        templateId: 'evt-drought-harvest',
        sender: `Dinas Pertanian & Warga ${agrProv.name}`,
        category: 'crisis',
        title: `Kemarau Panjang Ancam Gagal Panen di ${agrProv.name}`,
        body: `Debit waduk menyusut drastis. Jika panen gagal minggu ini, harga pangan bisa makin melonjak dari level inflasi ${s.economy.inflation.toFixed(1)}%.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'pump-water',
            label: 'Kirim Pompa Air, Bibit Tahan Kering & Subsidi Petani (-8M)',
            hint: 'Kas -8M, Approval +5, Rakyat +6, Unrest -8%',
            effects: {
              treasury: -8,
              approval: 5,
              politicalCapital: 4,
              targetProvinceId: agrProv.id,
              provinceUnrest: -8,
              provinceSupport: 6,
              factions: { public: 6 },
              logText: `Bantuan pompa dan bibit darurat menyelamatkan panen di ${agrProv.name}.`,
              netizenReaction: 'Petani diselamatkan tepat waktu! Stok beras aman!',
            },
          },
          {
            id: 'import-buffer',
            label: 'Siapkan Cadangan Impor Swasta sebagai Pengaman (+3M)',
            hint: 'Kas +3M, Oligarki +5, Rakyat -4',
            effects: {
              treasury: 3,
              approval: -2,
              factions: { oligarch: 5, public: -4 },
              logText: 'Cadangan pangan impor disiapkan menghadapi kemarau.',
              netizenReaction: 'Belum apa-apa udah buka impor, nasib petani yang kekeringan gimana?!',
            },
          },
        ],
      };
    },
  },
  {
    id: 'evt-hospital-overcrowd',
    minTier: 1,
    maxTier: 4,
    category: 'crisis',
    weight: (s) => (s.economy.subsidyLevel === 'minimal' ? 5 : 2.4),
    build: (s) => {
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `inbox-hosp-${s.week}`,
        templateId: 'evt-hospital-overcrowd',
        sender: 'Ikatan Dokter & Perawat',
        category: 'crisis',
        title: `Antrean UGD Membludak & Insentif Tenaga Medis Tertunggak`,
        body: `Wabah musiman membuat rumah sakit di ${worstProv.name} penuh sesak, sementara tenaga kesehatan mengeluhkan beban kerja dan minimnya pasokan obat.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'emergency-health',
            label: 'Cairkan Insentif Nakes & Tambah Tenda Darurat (-9M)',
            hint: 'Kas -9M, Approval +6, Rakyat +7, Unrest -9%',
            effects: {
              treasury: -9,
              approval: 6,
              politicalCapital: 4,
              targetProvinceId: worstProv.id,
              provinceUnrest: -9,
              provinceSupport: 7,
              factions: { public: 7 },
              logText: 'Dana darurat kesehatan memulihkan kapasitas UGD dan insentif nakes.',
              netizenReaction: 'Kesehatan nomor satu! Terima kasih sudah menghargai perjuangan nakes!',
            },
          },
          {
            id: 'stretch-shift',
            label: 'Optimalkan Jam Kerja Tanpa Tambahan Anggaran',
            hint: 'Approval -4, Rakyat -5, Unrest +6%',
            effects: {
              approval: -4,
              targetProvinceId: worstProv.id,
              provinceUnrest: 6,
              factions: { public: -5 },
              logText: 'Rumah sakit diminta memaksimalkan sumber daya yang ada.',
              netizenReaction: 'Nakes udah tumbang kelelahan masih disuruh lembur tanpa insentif?!',
            },
          },
        ],
      };
    },
  },
  {
    id: 'evt-power-blackout',
    minTier: 1,
    maxTier: 4,
    category: 'crisis',
    weight: (s, c) => (c.id === 'debt_crunch' || s.economy.treasury < 25 ? 4.5 : 2.2),
    build: (s) => {
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `inbox-blackout-${s.week}`,
        templateId: 'evt-power-blackout',
        sender: 'Jaringan Listrik & Pelaku UMKM',
        category: 'crisis',
        title: `Pemadaman Listrik Bergilir Lumpuhkan Aktivitas di ${worstProv.name}`,
        body: `Gardu utama mengalami gangguan karena perawatan tertunda. Penjual makanan beku, klinik, dan pabrik kecil merugi akibat mati lampu berjam-jam.`,
        mandatory: true,
        resolved: false,
        choices: [
          {
            id: 'fix-grid-fast',
            label: 'Turunkan Tim Teknis & Sewa Genset Darurat (-7M)',
            hint: 'Kas -7M, Unrest -8%, Approval +4, Oligarki +3',
            effects: {
              treasury: -7,
              approval: 4,
              politicalCapital: 3,
              targetProvinceId: worstProv.id,
              provinceUnrest: -8,
              factions: { public: 4, oligarch: 3 },
              logText: `Pemadaman listrik di ${worstProv.name} teratasi lewat perbaikan gardu darurat.`,
              netizenReaction: 'Listrik nyala lagi! Akhirnya bisa kerja & dagang normal!',
            },
          },
          {
            id: 'delay-repair',
            label: 'Jadwalkan Perbaikan Bulan Depan Demi Hemat Kas',
            hint: 'Approval -4, Oligarki -4, Unrest +6%',
            effects: {
              approval: -4,
              targetProvinceId: worstProv.id,
              provinceUnrest: 6,
              factions: { public: -4, oligarch: -4 },
              logText: 'Perbaikan jaringan listrik ditunda demi menjaga cadangan kas.',
              netizenReaction: 'Mati lampu tiap sore tapi tagihan listrik tetap lancar jaya!',
            },
          },
        ],
      };
    },
  },
  {
    id: 'evt-hoax-panic',
    minTier: 1,
    maxTier: 4,
    category: 'intel',
    weight: (_s, c) => (c.id === 'high_inflation' || c.id === 'stagflation' ? 5 : 2.3),
    build: (s) => ({
      id: `inbox-hoax-${s.week}`,
      templateId: 'evt-hoax-panic',
      sender: 'Satgas Pangan & Media',
      category: 'intel',
      title: 'Broadcast Hoaks Kelangkaan Barang Picu Panic Buying!',
      body: `Pesan berantai palsu menyebut stok beras & BBM akan habis minggu depan. Warga menyerbu pasar dan rak toko kosong dalam hitungan jam.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'live-warehouse-tour',
          label: 'Siaran Langsung dari Gudang Logistik Tunjukkan Stok Aman (Stamina -10)',
          hint: 'Stamina -10, Approval +5, Modal Politik +5, Rakyat +5',
          effects: {
            stamina: -10,
            stress: 3,
            approval: 5,
            politicalCapital: 5,
            factions: { public: 5 },
            logText: 'Inspeksi live di gudang pangan meredam kepanikan warga akibat hoaks.',
            netizenReaction: 'Stok gudangnya penuh kok! Jangan percaya broadcast grup WA gak jelas!',
          },
        },
        {
          id: 'police-trace',
          label: 'Kerahkan Aparat Tangkap Penyebar Hoaks & Batasi Pembelian',
          hint: 'Militer +5, Otoritas +4, Rakyat +1',
          effects: {
            authority: 4,
            politicalCapital: 2,
            factions: { military: 5, public: 1 },
            logText: 'Aparat memburu penyebar hoaks kelangkaan dan membatasi pembelian borongan.',
            netizenReaction: 'Penyebar hoaks yang bikin panik memang harus diciduk!',
          },
        },
      ],
    }),
  },
  {
    id: 'evt-student-forum',
    minTier: 2,
    maxTier: 4,
    category: 'parliament',
    weight: (s) => (s.factions.public < 58 || s.economy.subsidyLevel === 'minimal' ? 4.8 : 2.2),
    build: (s) => ({
      id: `inbox-student-${s.week}`,
      templateId: 'evt-student-forum',
      sender: 'Aliansi BEM & Mahasiswa',
      category: 'parliament',
      title: 'Delegasi Mahasiswa Mengajukan 5 Tuntutan Kebijakan di Gerbang Kantor',
      body: `Ratusan mahasiswa berorasi damai menuntut evaluasi biaya hidup, transparansi anggaran, dan jaminan lapangan kerja lulusan baru.`,
      mandatory: true,
      resolved: false,
      choices: [
        {
          id: 'invite-debate',
          label: 'Undang Perwakilan Masuk & Dialog Terbuka (Stamina -12)',
          hint: 'Approval +6, Modal Politik +5, Rakyat +7, Stamina -12',
          effects: {
            stamina: -12,
            stress: 4,
            approval: 6,
            politicalCapital: 5,
            unrestAll: -6,
            factions: { public: 7, military: -2 },
            logText: 'Dialog terbuka bersama mahasiswa meredakan ketegangan jalanan.',
            netizenReaction: 'Pemimpin yang berani nemuin mahasiswa langsung tanpa pagar berduri!',
          },
        },
        {
          id: 'send-envoy',
          label: 'Kirim Utusan Staf & Minta Massa Membubarkan Diri',
          hint: 'Militer +3, Rakyat -4, Unrest +4%',
          effects: {
            approval: -2,
            unrestAll: 4,
            factions: { military: 3, public: -4 },
            logText: 'Massa mahasiswa hanya ditemui oleh perwakilan staf administrasi.',
            netizenReaction: 'Selalu cuma ditemui staf, pimpinan intinya sibuk di ruangan ber-AC!',
          },
        },
      ],
    }),
  },
];

// Secondary optional Monday dispatches so Mondays have richer, non-repetitive policy & economy context
const OPTIONAL_MEMOS: StoryTemplate[] = [
  {
    id: 'memo-econ-brief',
    minTier: 1,
    maxTier: 4,
    category: 'intel',
    weight: () => 3,
    build: (s, _rng, climate) => {
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `memo-econ-${s.week}`,
        templateId: 'memo-econ-brief',
        sender: 'Catatan Staf Ekonomi',
        category: 'intel',
        title: `Analisis Mingguan: ${climate.label}`,
        body: `${climate.summary} Kondisi pajak (${s.economy.taxRate}) dan subsidi (${s.economy.subsidyLevel}) memengaruhi sentimen di ${worstProv.name}.`,
        mandatory: false,
        resolved: false,
        choices: [
          {
            id: 'ack-brief',
            label: 'Jadikan Dasar Evaluasi Minggu Ini (+2 Modal Politik)',
            hint: 'Opsional: Modal Politik +2, Stres -2%',
            effects: {
              politicalCapital: 2,
              stress: -2,
              logText: `Mencatat evaluasi ekonomi mingguan (${climate.label}).`,
              netizenReaction: 'Semoga kebijakan minggu ini benar-benar menyentuh persoalan ekonomi!',
            },
          },
        ],
      };
    },
  },
  {
    id: 'memo-regional-pulse',
    minTier: 2,
    maxTier: 4,
    category: 'cabinet',
    weight: (s) => (s.map.provinces.some((p) => p.unrest >= 45) ? 4 : 2),
    build: (s) => {
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `memo-prov-${s.week}`,
        templateId: 'memo-regional-pulse',
        sender: `Koordinator Wilayah ${worstProv.name}`,
        category: 'cabinet',
        title: `Aspirasi Warga ${worstProv.name} (Unrest ${worstProv.unrest}%)`,
        body: `Tokoh masyarakat di ${worstProv.name} meminta kunjungan atau perbaikan layanan publik agar keresahan tidak meluas.`,
        mandatory: false,
        resolved: false,
        choices: [
          {
            id: 'send-aid',
            label: 'Kirim Tim Respons Cepat Daerah (-5M)',
            hint: 'Kas -5M, Unrest wilayah -7%, Dukungan +5%',
            effects: {
              treasury: -5,
              targetProvinceId: worstProv.id,
              provinceUnrest: -7,
              provinceSupport: 5,
              factions: { public: 3 },
              logText: `Tim respons cepat dikirim ke ${worstProv.name} (-5M).`,
              netizenReaction: `Warga ${worstProv.name} akhirnya kebagian perhatian cepat!`,
            },
          },
        ],
      };
    },
  },
  {
    id: 'memo-cabinet-synergy',
    minTier: 1,
    maxTier: 4,
    category: 'cabinet',
    weight: (s) =>
      s.cabinet.some((c) => !c.minister || c.minister.morale < 65) ? 4 : 1.5,
    build: (s) => {
      const tierMeta = CAREER_TIER_META[s.careerTier];
      const lowStaff = s.cabinet.find((c) => c.minister && c.minister.morale < 65)?.minister;
      return {
        id: `memo-cab-${s.week}`,
        templateId: 'memo-cabinet-synergy',
        sender: `Sekretariat ${tierMeta.staffTitle}`,
        category: 'cabinet',
        title: lowStaff
          ? `Catatan Internal: Moral ${lowStaff.name} Perlu Diperhatikan`
          : `Laporan Koordinasi ${tierMeta.staffTitle} Minggu ${s.week}`,
        body: lowStaff
          ? `Tekanan kerja membuat moral ${lowStaff.name} turun ke ${lowStaff.morale}%. Rapat konsolidasi singkat bisa memulihkan kekompakan tim.`
          : `Tim ${tierMeta.staffTitle} siap menyelaraskan program minggu ini sesuai arah kebijakan pajak (${s.economy.taxRate}) dan subsidi (${s.economy.subsidyLevel}).`,
        mandatory: false,
        resolved: false,
        choices: [
          {
            id: 'team-huddle',
            label: 'Kirim Apresiasi & Arahan Singkat ke Tim',
            hint: 'Opsional: Moral Tim +5, Stamina -4',
            effects: {
              stamina: -4,
              cabinetMorale: 5,
              politicalCapital: 1,
              logText: `Arahan penyemangat dikirim kepada seluruh ${tierMeta.staffTitle}.`,
              netizenReaction: 'Tim kabinet kelihatan makin solid di awal pekan.',
            },
          },
        ],
      };
    },
  },
  {
    id: 'memo-media-trend',
    minTier: 1,
    maxTier: 4,
    category: 'intel',
    weight: () => 2.8,
    build: (s, _rng, climate) => ({
      id: `memo-media-${s.week}`,
      templateId: 'memo-media-trend',
      sender: 'Tim Riset Tren Sosmed',
      category: 'intel',
      title: `Tren Algoritma Minggu ${s.week}: Isu "${climate.label}" Mendominasi`,
      body: `Pemirsa sedang sensitif terhadap topik ${climate.label.toLowerCase()} dan kebijakan ${s.economy.censorshipActive ? 'pembatasan media' : `subsidi ${sLabelSubsidy(s.economy.subsidyLevel)}`}. Memilih gaya pidato yang selaras di hari Jumat akan mendongkrak skor siaran Sabtu.`,
      mandatory: false,
      resolved: false,
      choices: [
        {
          id: 'prep-talking-points',
          label: 'Susun Poin Bicara Berbasis Data (+2 Modal Politik)',
          hint: 'Opsional: Modal Politik +2, Stamina -4',
          effects: {
            stamina: -4,
            politicalCapital: 2,
            factions: { public: 1 },
            logText: 'Tim media merampungkan poin bicara berbasis data untuk akhir pekan.',
            netizenReaction: 'Siap-siap mantau live Sabtu besok, jangan sampai blunder!',
          },
        },
      ],
    }),
  },
  {
    id: 'memo-fiscal-advisor',
    minTier: 2,
    maxTier: 4,
    category: 'parliament',
    weight: (s) => (s.economy.debt > 0 || s.economy.treasury >= s.careerTier * 28 ? 3.5 : 1),
    build: (s) => ({
      id: `memo-fiscal-${s.week}`,
      templateId: 'memo-fiscal-advisor',
      sender: 'Penasihat Fiskal & Anggaran',
      category: 'parliament',
      title:
        s.economy.debt > 0
          ? `Proyeksi Beban Bunga Utang (${s.economy.debt}M @ ${s.economy.interestRate}%)`
          : `Strategi Optimalisasi Kas Surplus (${s.economy.treasury.toFixed(0)}M)`,
      body:
        s.economy.debt > 0
          ? `Cicilan bunga mingguan terus berjalan. Memangkas utang atau menggenjot GDP (${s.economy.gdpGrowth}%) disarankan sebelum tekanan pasar membesar.`
          : `Dengan kas yang sehat, proyek wilayah atau Focus Tree bisa dipercepat untuk menjaga kepuasan warga tetap tinggi.`,
      mandatory: false,
      resolved: false,
      choices: [
        {
          id: 'note-fiscal',
          label: 'Terapkan Efisiensi Administrasi Kantor (+3M Kas)',
          hint: 'Opsional: Kas +3M, Stres +2%',
          effects: {
            treasury: 3,
            stress: 2,
            logText: 'Penghematan administrasi rutin menyisihkan +3M untuk kas.',
            netizenReaction: 'Lumayan ada penghematan biaya rapat rutin pejabat!',
          },
        },
      ],
    }),
  },
  {
    id: 'memo-diplomacy-cable',
    minTier: 4,
    maxTier: 4,
    category: 'intel',
    weight: () => 3,
    build: (s) => ({
      id: `memo-dip-${s.week}`,
      templateId: 'memo-diplomacy-cable',
      sender: 'Atase Perdagangan Luar Negeri',
      category: 'intel',
      title: `Laporan Pasar Global: Barat ${s.geopolitics.west}% · Timur ${s.geopolitics.east}%`,
      body: `Mitra dagang internasional mengamati stabilitas inflasi (${s.economy.inflation.toFixed(1)}%) dan konsistensi kebijakan pajak (${s.economy.taxRate}) sebelum menambah kontrak ekspor.`,
      mandatory: false,
      resolved: false,
      choices: [
        {
          id: 'send-trade-signal',
          label: 'Kirim Sinyal Ramah Investasi & Kepastian Hukum',
          hint: 'Opsional: Oligarki +3, Modal Politik +1',
          effects: {
            politicalCapital: 1,
            factions: { oligarch: 3 },
            logText: 'Atase dagang menyampaikan komitmen stabilitas ekonomi ke mitra luar negeri.',
            netizenReaction: 'Pasar luar negeri respon positif, semoga ekspor UMKM ikut kebagian!',
          },
        },
      ],
    }),
  },
  {
    id: 'memo-citizen-letter',
    minTier: 1,
    maxTier: 4,
    category: 'intel',
    weight: () => 3.2,
    build: (s) => {
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `memo-letter-${s.week}`,
        templateId: 'memo-citizen-letter',
        sender: `Surat Warga ${worstProv.name}`,
        category: 'intel',
        title: `Surat Terbuka Guru & Pedagang Kecil dari ${worstProv.name}`,
        body:
          s.economy.inflation >= 6.0
            ? `"Pak/Bu ${s.president.name}, gaji kami tetap tapi harga belanja di pasar naik terus (${s.economy.inflation.toFixed(1)}%). Tolong jaga harga pangan."`
            : `"Pak/Bu ${s.president.name}, kami warga ${worstProv.name} mengapresiasi perhatian pada layanan dasar. Tolong teruskan pembangunan yang merata."`,
        mandatory: false,
        resolved: false,
        choices: [
          {
            id: 'reply-letter',
            label: 'Kirim Balasan Resmi & Catat sebagai Prioritas (+2 MP)',
            hint: 'Opsional: Modal Politik +2, Rakyat +2',
            effects: {
              politicalCapital: 2,
              factions: { public: 2 },
              logText: `Membalas surat aspirasi warga ${worstProv.name}.`,
              netizenReaction: `Surat warga ${worstProv.name} beneran dibalas langsung!`,
            },
          },
        ],
      };
    },
  },
  {
    id: 'memo-coalition-whisper',
    minTier: 2,
    maxTier: 4,
    category: 'parliament',
    weight: () => 3,
    build: (s) => {
      const party = s.parliamentParties[s.week % s.parliamentParties.length];
      return {
        id: `memo-coal-${s.week}`,
        templateId: 'memo-coalition-whisper',
        sender: `Utusan ${party?.name ?? 'Fraksi Dewan'}`,
        category: 'parliament',
        title: `Bisikan Politik dari ${party?.shortName ?? 'Dewan'} (${party?.seats ?? 20} Kursi)`,
        body: party?.inCoalition
          ? `${party.name} mengingatkan bahwa posisi mereka di koalisi (relasi ${party.relation}%) butuh komunikasi rutin menjelang pembahasan kebijakan baru.`
          : `${party?.name ?? 'Oposisi'} diam-diam membuka pintu lobi jika kamu bersedia mengakomodasi sebagian pandangan ideologi mereka.`,
        mandatory: false,
        resolved: false,
        choices: [
          {
            id: 'tea-meeting',
            label: 'Jamuan Minum Teh Singkat Bersama Fraksi (Stamina -4)',
            hint: 'Opsional: Parlemen +3, Modal Politik +1',
            effects: {
              stamina: -4,
              politicalCapital: 1,
              factions: { parliament: 3 },
              logText: `Silaturahmi politik singkat dilakukan bersama ${party?.shortName ?? 'fraksi'}.`,
              netizenReaction: 'Lobi minum teh sore, semoga bukan deal proyek gelap!',
            },
          },
        ],
      };
    },
  },
];

export function buildWeeklyInbox(state: GameState, rng: SeededRNG): InboxMessage[] {
  const climate = getEconomicClimate(state);
  const recent = state.recentStoryIds ?? [];

  const primaryCandidates = STORY_TEMPLATES.filter(
    (t) => state.careerTier >= t.minTier && state.careerTier <= t.maxTier
  ).map((t) => ({
    item: t,
    weight: t.weight(state, climate),
  }));

  const primaryTemplate =
    pickWeightedTemplate(primaryCandidates, recent, rng) ?? STORY_TEMPLATES[0];
  const primaryMsg = primaryTemplate.build(state, rng, climate);
  const msgs: InboxMessage[] = [primaryMsg];

  // Add a secondary optional contextual memo from week 2 onward (or whenever different from recent)
  if (state.week >= 2) {
    const memoCandidates = OPTIONAL_MEMOS.filter(
      (t) =>
        state.careerTier >= t.minTier &&
        state.careerTier <= t.maxTier &&
        t.id !== primaryTemplate.id
    ).map((t) => ({
      item: t,
      weight: t.weight(state, climate),
    }));
    const memoTemplate = pickWeightedTemplate(memoCandidates, recent, rng.fork('memo'));
    if (memoTemplate) {
      msgs.push(memoTemplate.build(state, rng, climate));
    }
  }

  return msgs;
}

// === DYNAMIC SATURDAY BROADCAST / INTERVIEW ENGINE ===

interface BroadcastTemplate {
  id: string;
  category: 'economy' | 'policy' | 'crisis' | 'governance';
  minTier: CareerTier;
  maxTier: CareerTier;
  weight: (state: GameState, climate: EconomicClimateInfo) => number;
  build: (state: GameState, rng: SeededRNG, climate: EconomicClimateInfo) => BroadcastQuestion;
}

function finalizeOptions(
  state: GameState,
  baseOptions: BroadcastOption[],
  blunderOpt?: BroadcastOption
): BroadcastOption[] {
  const boosted = baseOptions.map((opt) => ({
    ...opt,
    approvalDelta:
      opt.tone === state.mediaStance ? opt.approvalDelta + 2 : opt.approvalDelta,
  }));
  if (state.president.stress >= 85 && blunderOpt) {
    return [...boosted.slice(0, 3), blunderOpt];
  }
  return boosted;
}

function pickOutletAndReporter(
  state: GameState,
  rng: SeededRNG,
  category: BroadcastTemplate['category']
): { outlet: string; reporter: string } {
  const tier = state.careerTier;
  if (tier === 1) {
    return rng.pick([
      { outlet: 'Live Warga Kecamatan', reporter: 'Mbak Sari (Admin Komunitas)' },
      { outlet: 'Radio Suara Desa', reporter: 'Pak Budi (Penyiar Lokal)' },
      { outlet: 'Podcast Pemuda Desa', reporter: 'Aldi Kurnia (Kreator Lokal)' },
      { outlet: 'Forum Balai Warga Live', reporter: 'Bu Ratna (Ketua PKK)' },
    ]);
  }
  if (tier <= 3) {
    return rng.pick([
      { outlet: 'TV Daerah Prime Time', reporter: 'Raka Pratama (Jurnalis)' },
      { outlet: 'Podcast Politik Regional', reporter: 'Dina Maharani (Host)' },
      { outlet: 'Forum Redaksi Kota', reporter: 'Hendra Wijaya (Pemred)' },
      { outlet: 'Meja Bundar Ekonomi Daerah', reporter: 'Sinta Dewi (Analis Regional)' },
    ]);
  }
  if (state.economy.censorshipActive) {
    return rng.pick([
      { outlet: 'Siaran Resmi Kenegaraan', reporter: 'Anchor Resmi (Dengan Live Chat Publik)' },
      { outlet: 'Konferensi Pers Istana', reporter: 'Nadia Kusuma (Koresponden)' },
      { outlet: 'Forum Pimpinan Redaksi', reporter: 'Hendra Wijaya (Moderator)' },
    ]);
  }
  if (category === 'economy') {
    return rng.pick([
      { outlet: 'TV Bisnis & Ekonomi', reporter: 'Kevin Tanoto (Analis Pasar)' },
      { outlet: 'Forum Ekonomi Nasional', reporter: 'Raka Pratama (Jurnalis Ekonomi)' },
      { outlet: 'Kamar Dagang Live Talk', reporter: 'Larasati Putri (Ekonom Senior)' },
    ]);
  }
  return rng.pick([
    { outlet: 'TV Nasional "Mata Publik"', reporter: 'Raka Pratama (Presenter)' },
    { outlet: 'PodCast Nusantara Live', reporter: 'Dina Maharani (Host Podcast)' },
    { outlet: 'Debat Redaksi Malam', reporter: 'Nadia Kusuma (Jurnalis Investigasi)' },
    { outlet: 'Townhall Mahasiswa & Publik', reporter: 'Bagas Ardianto (Moderator Kampus)' },
  ]);
}

const BROADCAST_TEMPLATES: BroadcastTemplate[] = [
  {
    id: 'bq-inflation-squeeze',
    category: 'economy',
    minTier: 1,
    maxTier: 4,
    weight: (s, c) =>
      c.id === 'high_inflation' || c.id === 'stagflation'
        ? 8
        : s.economy.inflation >= 5.0
        ? 4.5
        : 1.5,
    build: (s, rng, climate) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'economy');
      const { worstProv } = getTargetProvinces(s);
      const tierTitle = CAREER_TIER_META[s.careerTier].title;
      return {
        id: `bq-inf-${s.week}`,
        templateId: 'bq-inflation-squeeze',
        topicTag: 'Iklim Ekonomi · Inflasi',
        contextNote: `${climate.label} (${s.economy.inflation.toFixed(1)}%) · Subsidi: ${s.economy.subsidyLevel}`,
        outlet,
        reporter,
        question: `Sebagai ${tierTitle}, inflasi kini ${s.economy.inflation.toFixed(1)}% dan harga sembako di ${worstProv.name} makin dikeluhkan. Mengapa pengendalian harga terasa lambat?`,
        options: finalizeOptions(
          s,
          [
            {
              id: 'inf-market-op',
              label: '“Kami perbanyak operasi pasar dan potong rantai distribusi tengkulak!”',
              tone: 'populist',
              approvalDelta: 5,
              viralDelta: 15,
              cabinetMoraleDelta: 2,
              politicalCapitalDelta: 4,
              factionsDelta: { public: 6, oligarch: -3 },
              stressDelta: 4,
              netizenReply: 'Sikat tengkulaknya! Yang penting besok harga beras dan cabai turun beneran!',
            },
            {
              id: 'inf-fiscal',
              label: '“Stabilitas harga harus dijaga lewat disiplin fiskal dan suku bunga terukur.”',
              tone: 'technocrat',
              approvalDelta: 2,
              viralDelta: 7,
              cabinetMoraleDelta: 4,
              politicalCapitalDelta: 3,
              factionsDelta: { oligarch: 5, public: -2 },
              stressDelta: 3,
              netizenReply: 'Oke pasar saham tenang, tapi dompet warga tetap butuh solusi cepat!',
            },
            {
              id: 'inf-crackdown',
              label: '“Penimbun bahan pokok akan langsung kami tindak tegas oleh aparat!”',
              tone: 'firm',
              approvalDelta: 3,
              viralDelta: 13,
              cabinetMoraleDelta: 2,
              politicalCapitalDelta: 3,
              factionsDelta: { military: 5, public: 2, oligarch: -2 },
              stressDelta: 4,
              netizenReply: 'Nah gitu dong, gudang penimbun jangan dikasih ampun!',
            },
            {
              id: 'inf-relatable',
              label: '“Saya paham harga di warung lagi naik—tim kami tiap pagi cek harga langsung.”',
              tone: 'satire',
              approvalDelta: 4,
              viralDelta: 18,
              cabinetMoraleDelta: 1,
              politicalCapitalDelta: 3,
              factionsDelta: { public: 4 },
              stressDelta: 2,
              netizenReply: 'Empatinya dapat sih, ditunggu bukti struk belanjanya turun!',
            },
          ],
          {
            id: 'inf-blunder',
            label: '“Kalau harga mahal ya jangan belanja berlebihan dong!” (Keceplosan Lelah)',
            tone: 'satire',
            isBlunder: true,
            approvalDelta: -8,
            viralDelta: 32,
            cabinetMoraleDelta: -6,
            politicalCapitalDelta: -5,
            factionsDelta: { public: -9, parliament: -4 },
            stressDelta: 8,
            netizenReply: 'HEH?! Keceplosan live! Besok pasti demo besar-besaran!',
          }
        ),
      };
    },
  },
  {
    id: 'bq-recession-jobs',
    category: 'economy',
    minTier: 1,
    maxTier: 4,
    weight: (s, c) => (c.id === 'recession' || c.id === 'stagflation' ? 8 : s.economy.gdpGrowth < 3.2 ? 4 : 1.5),
    build: (s, rng, climate) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'economy');
      return {
        id: `bq-gdp-${s.week}`,
        templateId: 'bq-recession-jobs',
        topicTag: 'Pertumbuhan & Lapangan Kerja',
        contextNote: `${climate.label} (GDP ${s.economy.gdpGrowth.toFixed(1)}%)`,
        outlet,
        reporter,
        question: `Pertumbuhan ekonomi berada di angka ${s.economy.gdpGrowth.toFixed(1)}% dan pelaku UMKM mengeluh sepi pembeli. Apa strategi pemulihan Anda dalam waktu dekat?`,
        options: finalizeOptions(s, [
          {
            id: 'gdp-umkm',
            label: '“Belanja pemerintah kami arahkan ke proyek padat karya dan produk UMKM lokal!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 14,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6, oligarch: -1 },
            stressDelta: 3,
            netizenReply: 'Padat karya mantap, pengangguran bisa langsung terserap!',
          },
          {
            id: 'gdp-invest',
            label: '“Kami pangkas hambatan izin usaha supaya investasi masuk dan ciptakan kerja.”',
            tone: 'technocrat',
            approvalDelta: 3,
            viralDelta: 8,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 3,
            factionsDelta: { oligarch: 6, parliament: 2 },
            stressDelta: 3,
            netizenReply: 'Semoga izin cepat gak cuma dinikmati perusahaan raksasa ya.',
          },
          {
            id: 'gdp-honest',
            label: '“Ekonomi global lagi berat—tapi kita tidak akan memangkas jaring pengaman warga.”',
            tone: 'firm',
            approvalDelta: 4,
            viralDelta: 12,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 3,
            factionsDelta: { public: 4, parliament: 2 },
            stressDelta: 3,
            netizenReply: 'Jujur soal tantangan tapi tetep jaga bantuan warga. Fair!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-boom-equity',
    category: 'economy',
    minTier: 1,
    maxTier: 4,
    weight: (_s, c) => (c.id === 'boom' || c.id === 'surplus' ? 7 : 1.5),
    build: (s, rng, climate) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'economy');
      return {
        id: `bq-boom-${s.week}`,
        templateId: 'bq-boom-equity',
        topicTag: 'Pemerataan Ekonomi',
        contextNote: `${climate.label} · Kas ${s.economy.treasury.toFixed(0)}M`,
        outlet,
        reporter,
        question: `Data menunjukkan ekonomi tumbuh ${s.economy.gdpGrowth.toFixed(1)}% dengan kas ${s.economy.treasury.toFixed(0)}M. Kritikus bertanya: apakah warga biasa benar-benar merasakan hasilnya?`,
        options: finalizeOptions(s, [
          {
            id: 'boom-share',
            label: '“Surplus ini langsung kami kembalikan ke infrastruktur warga, klinik, dan pasar murah!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 15,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6 },
            stressDelta: 2,
            netizenReply: 'Setuju! Angka bagus di kertas harus kerasa di dompet rakyat!',
          },
          {
            id: 'boom-reinvest',
            label: '“Kami kunci pertumbuhan ini dengan membangun industri bernilai tambah jangka panjang.”',
            tone: 'technocrat',
            approvalDelta: 4,
            viralDelta: 9,
            cabinetMoraleDelta: 5,
            politicalCapitalDelta: 4,
            factionsDelta: { oligarch: 5, parliament: 3 },
            stressDelta: 2,
            netizenReply: 'Visi jangka panjangnya oke, semoga upah pekerja juga ikut naik!',
          },
          {
            id: 'boom-flex',
            label: '“Silakan cek sendiri fakta lapangan—angka ini bukan sulap, tapi kerja tim!”',
            tone: 'satire',
            approvalDelta: 4,
            viralDelta: 19,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 3,
            factionsDelta: { public: 4, parliament: 2 },
            stressDelta: 2,
            netizenReply: 'Pede abis jawabannya, klipnya langsung dipotong buat TikTok!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-debt-treasury',
    category: 'economy',
    minTier: 2,
    maxTier: 4,
    weight: (s, c) =>
      c.id === 'debt_crunch' || s.economy.debt >= s.careerTier * 30 || s.economy.treasury < 20
        ? 7.5
        : 0,
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'economy');
      return {
        id: `bq-debt-${s.week}`,
        templateId: 'bq-debt-treasury',
        topicTag: 'Kesehatan Kas & Utang',
        contextNote: `Kas ${s.economy.treasury.toFixed(0)}M · Utang ${s.economy.debt}M (${s.economy.interestRate}%)`,
        outlet,
        reporter,
        question: `Dengan kas ${s.economy.treasury.toFixed(0)}M dan utang ${s.economy.debt}M (bunga ${s.economy.interestRate}%), apakah kebijakan belanja Anda masih berkelanjutan?`,
        options: finalizeOptions(s, [
          {
            id: 'debt-productive',
            label: '“Utang dipakai untuk aset produktif, bukan foya-foya! Pengembaliannya jelas.”',
            tone: 'technocrat',
            approvalDelta: 3,
            viralDelta: 10,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 3,
            factionsDelta: { oligarch: 4, parliament: 3 },
            stressDelta: 4,
            netizenReply: 'Asal jangan proyek mangkrak aja yang dibiayai utang!',
          },
          {
            id: 'debt-people-first',
            label: '“Saya tidak akan membiarkan rakyat kelaparan hanya demi memuaskan angka neraca!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 17,
            cabinetMoraleDelta: 1,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6, oligarch: -4 },
            stressDelta: 4,
            netizenReply: 'Kalimat pembelaan rakyatnya dapet banget malam ini!',
          },
          {
            id: 'debt-cut-waste',
            label: '“Kami langsung pangkas rapat seremonial dan kebocoran anggaran mulai besok!”',
            tone: 'firm',
            approvalDelta: 4,
            viralDelta: 14,
            cabinetMoraleDelta: -2,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 4, parliament: 2 },
            stressDelta: 3,
            netizenReply: 'Nah potong dulu tuh anggaran perjalanan dinas pejabat!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-tax-policy',
    category: 'policy',
    minTier: 1,
    maxTier: 4,
    weight: (s) => (s.economy.taxRate !== 'balanced' ? 6.5 : 2),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'policy');
      const isHigh = s.economy.taxRate === 'high';
      const isLow = s.economy.taxRate === 'low';
      return {
        id: `bq-tax-${s.week}`,
        templateId: 'bq-tax-policy',
        topicTag: 'Kebijakan Pajak',
        contextNote: `Tarif Pajak Aktif: ${s.economy.taxRate.toUpperCase()}`,
        outlet,
        reporter,
        question: isHigh
          ? `Kebijakan pajak tinggi memicu protes dari kalangan bisnis dan kelas menengah. Apakah Anda siap menurunkannya?`
          : isLow
          ? `Penerimaan kas terasa ketat di tengah pajak rendah. Mengapa Anda masih mempertahankan tarif pajak ringan?`
          : `Banyak pihak mendesak reformasi tarif pajak berimbang saat ini. Ke mana arah fiskal Anda?`,
        options: finalizeOptions(s, [
          {
            id: 'tax-fairness',
            label: isHigh
              ? '“Yang berpenghasilan raksasa harus ikut menopang fasilitas publik mayoritas!”'
              : '“Pajak ringan memancing usaha tumbuh agar lapangan kerja baru tercipta!”',
            tone: isHigh ? 'populist' : 'technocrat',
            approvalDelta: isHigh ? 5 : 3,
            viralDelta: 14,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 4,
            factionsDelta: isHigh ? { public: 6, oligarch: -4 } : { oligarch: 6, public: -2 },
            stressDelta: 3,
            netizenReply: isHigh
              ? 'Adil! Yang kaya bayar lebih banyak buat bangun jalan & RS!'
              : 'Semoga beneran jadi lapangan kerja, bukan cuma tebelin kantong bos!',
          },
          {
            id: 'tax-review',
            label: '“Setiap tarif selalu kami evaluasi tiap minggu berbasis daya beli dan kas negara.”',
            tone: 'technocrat',
            approvalDelta: 3,
            viralDelta: 7,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 3,
            factionsDelta: { parliament: 3, oligarch: 2 },
            stressDelta: 2,
            netizenReply: 'Jawaban aman dan terukur, yang penting jangan mendadak naik!',
          },
          {
            id: 'tax-crackdown',
            label: '“Masalah utama bukan tarifnya, tapi kebocoran dan pengemplang yang akan kami kejar!”',
            tone: 'firm',
            approvalDelta: 5,
            viralDelta: 16,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 5, military: 2 },
            stressDelta: 3,
            netizenReply: 'Betul!! Kejar dulu tuh mafia pajak daripada malak rakyat kecil!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-subsidy-policy',
    category: 'policy',
    minTier: 1,
    maxTier: 4,
    weight: (s) => (s.economy.subsidyLevel !== 'moderate' ? 6.5 : 2),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'policy');
      const isGenerous = s.economy.subsidyLevel === 'generous';
      const isMinimal = s.economy.subsidyLevel === 'minimal';
      return {
        id: `bq-sub-${s.week}`,
        templateId: 'bq-subsidy-policy',
        topicTag: 'Kebijakan Subsidi',
        contextNote: `Subsidi Aktif: ${s.economy.subsidyLevel.toUpperCase()}`,
        outlet,
        reporter,
        question: isGenerous
          ? `Subsidi besar-besaran saat ini disukai warga, tapi ekonom khawatir kas tergerus dan rawan salah sasaran. Tanggapan Anda?`
          : isMinimal
          ? `Pemangkasan subsidi ke level minimal memukul biaya hidup masyarakat kecil. Tidakkah kebijakan ini terlalu keras?`
          : `Bagaimana Anda memastikan subsidi moderat saat ini benar-benar menyentuh kelompok rentan?`,
        options: finalizeOptions(s, [
          {
            id: 'sub-empathy',
            label: isMinimal
              ? '“Kami siapkan bantuan tepat sasaran agar warga miskin tetap terlindungi!”'
              : '“Selama rakyat butuh bantalan hidup, negara wajib hadir membantu!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 14,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6, oligarch: -2 },
            stressDelta: 3,
            netizenReply: 'Pastikan datanya akurat ya, jangan orang mampu ikut antre bansos!',
          },
          {
            id: 'sub-data',
            label: '“Kami pakai audit data real-time agar subsidi efisien dan tidak membebani kas.”',
            tone: 'technocrat',
            approvalDelta: 3,
            viralDelta: 8,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 3,
            factionsDelta: { oligarch: 4, parliament: 3 },
            stressDelta: 2,
            netizenReply: 'Kalau datanya beneran real-time dan bersih, kami dukung!',
          },
          {
            id: 'sub-humor',
            label: '“Yang jelas subsidi bukan buat beli kopi kekinian pejabat—semua diaudit!”',
            tone: 'satire',
            approvalDelta: 4,
            viralDelta: 20,
            cabinetMoraleDelta: 1,
            politicalCapitalDelta: 3,
            factionsDelta: { public: 5 },
            stressDelta: 2,
            netizenReply: 'WKWK nyindir halus tapi ngena! Kawal terus!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-censorship-press',
    category: 'policy',
    minTier: 2,
    maxTier: 4,
    weight: (s) =>
      s.economy.censorshipActive || s.enactedBillIds.includes('bill-press-freedom') ? 7.5 : 1.5,
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'policy');
      const censored = s.economy.censorshipActive;
      return {
        id: `bq-press-${s.week}`,
        templateId: 'bq-censorship-press',
        topicTag: censored ? 'Sensor Media Sosial' : 'Kebebasan Pers',
        contextNote: censored ? 'Sensor Media Aktif' : 'Pers & Sosmed Terbuka',
        outlet,
        reporter,
        question: censored
          ? `Aktivis menyebut sensor media sosial sebagai pembungkaman kritik warga. Kapan pembatasan ini dicabut?`
          : `Di tengah riuhnya kritik pedas netizen dan jurnalis, apakah Anda tergoda membatasi ruang komentar publik?`,
        options: finalizeOptions(s, [
          {
            id: 'press-firm',
            label: censored
              ? '“Kebebasan bukan berarti hoaks dan provokasi kerusuhan boleh dibiarkan!”'
              : '“Selama tidak menghasut kerusuhan, kritik tetap kami hormati sesuai hukum.”',
            tone: 'firm',
            approvalDelta: censored ? -2 : 4,
            viralDelta: 14,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 3,
            factionsDelta: censored ? { military: 5, public: -5 } : { military: 2, public: 3 },
            stressDelta: 4,
            netizenReply: censored
              ? 'Halah alasan hoaks melulu, padahal takut dikritik!'
              : 'Nah jaga komitmen itu, jangan tiba-tiba blokir akun besok!',
          },
          {
            id: 'press-open',
            label: '“Kritik tajam itu vitamin bagi pemimpin—kami siap berdebat dengan data!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 16,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6, military: -2 },
            stressDelta: 3,
            netizenReply: 'Respect! Pemimpin keren itu tahan kritik bukan anti-komentar!',
          },
          {
            id: 'press-meme',
            label: '“Netizen kita kreatif banget, bahkan sindiran pedas pun kami jadikan masukan!”',
            tone: 'satire',
            approvalDelta: 4,
            viralDelta: 21,
            cabinetMoraleDelta: 1,
            politicalCapitalDelta: 3,
            factionsDelta: { public: 5 },
            stressDelta: 2,
            netizenReply: 'Wkwk oke lah, buktiin jangan cuma manis pas live doang!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-focus-progress',
    category: 'policy',
    minTier: 1,
    maxTier: 4,
    weight: (s) => (s.activeFocus ? 6.5 : 0),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'policy');
      const node = FOCUS_TREE_NODES.find((n) => n.id === s.activeFocus?.nodeId);
      const focusTitle = node?.title ?? 'Agenda Prioritas';
      return {
        id: `bq-focus-${s.week}`,
        templateId: 'bq-focus-progress',
        topicTag: 'Progres Focus Tree',
        contextNote: `Fokus Aktif: ${focusTitle} (${s.activeFocus?.progressWeeks ?? 0}/${s.activeFocus?.totalWeeks ?? 1} mgg)`,
        outlet,
        reporter,
        question: `Anda tengah menjalankan agenda "${focusTitle}". Sebagian pihak menilai hasilnya belum langsung terasa. Apa target konkretnya?`,
        options: finalizeOptions(s, [
          {
            id: 'focus-commit',
            label: `“"${focusTitle}" bukan proyek pencitraan semalam—hasilnya akan mengunci stabilitas jangka panjang!”`,
            tone: 'technocrat',
            approvalDelta: 4,
            viralDelta: 9,
            cabinetMoraleDelta: 5,
            politicalCapitalDelta: 4,
            factionsDelta: { parliament: 3, oligarch: 3 },
            stressDelta: 2,
            netizenReply: 'Oke ditunggu realisasinya pas minggu penutupan nanti!',
          },
          {
            id: 'focus-citizen',
            label: '“Kami buka pengawasan publik langsung agar setiap rupiah di agenda ini bisa dicek warga!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 15,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 5,
            factionsDelta: { public: 5 },
            stressDelta: 3,
            netizenReply: 'Kawal bareng-bareng biar programnya beneran tuntas!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-unrest-region',
    category: 'crisis',
    minTier: 1,
    maxTier: 4,
    weight: (s) => {
      const { worstProv } = getTargetProvinces(s);
      return worstProv.unrest >= 45 ? 7.5 : 2;
    },
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'crisis');
      const { worstProv } = getTargetProvinces(s);
      return {
        id: `bq-unrest-${s.week}`,
        templateId: 'bq-unrest-region',
        topicTag: 'Stabilitas Wilayah',
        contextNote: `Keresahan ${worstProv.name}: ${worstProv.unrest}%`,
        outlet,
        reporter,
        question: `Ketegangan di ${worstProv.name} sudah menyentuh ${worstProv.unrest}%. Apakah Anda akan turun langsung berdialog atau mengerahkan pendekatan keamanan?`,
        options: finalizeOptions(s, [
          {
            id: 'unrest-visit',
            label: `“Saya akan turun langsung mendengarkan keluhan warga ${worstProv.name} tanpa sekat!”`,
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 16,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6 },
            stressDelta: 4,
            netizenReply: `Ditunggu kehadirannya di ${worstProv.name}! Jangan cuma kirim utusan!`,
          },
          {
            id: 'unrest-order',
            label: '“Aspirasi boleh, tapi anarkisme dan blokade jalan akan ditertibkan tegas!”',
            tone: 'firm',
            approvalDelta: s.ideology === 'authoritarian' ? 4 : -1,
            viralDelta: 14,
            cabinetMoraleDelta: 1,
            politicalCapitalDelta: 3,
            factionsDelta: { military: 6, public: -3 },
            stressDelta: 4,
            netizenReply: 'Hati-hati jangan represif, nanti malah makin panas suasananya!',
          },
          {
            id: 'unrest-project',
            label: '“Akar masalahnya ekonomi—kami siapkan proyek lapangan kerja dan pasar murah di sana.”',
            tone: 'technocrat',
            approvalDelta: 4,
            viralDelta: 10,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 3,
            factionsDelta: { public: 3, oligarch: 3 },
            stressDelta: 3,
            netizenReply: 'Solusi konkret! Warga tenang kalau kerjaan dan harga pangan beres.',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-social-media-buzzer',
    category: 'crisis',
    minTier: 1,
    maxTier: 4,
    weight: (s) =>
      s.weeklyClipCreated || s.buzzerOpsActive || s.investigationHeat >= 35 ? 7 : 1.5,
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'crisis');
      const hasBuzzer = s.buzzerOpsActive || s.buzzerExposureCount > 0;
      return {
        id: `bq-sosmed-${s.week}`,
        templateId: 'bq-social-media-buzzer',
        topicTag: hasBuzzer ? 'Investigasi Opini & Buzzer' : 'Strategi Media Sosial',
        contextNote: `Skor Viral: ${s.totalViralScore} · Heat: ${s.investigationHeat}%`,
        outlet,
        reporter,
        question: hasBuzzer
          ? `Ada tuduhan tagar pendukung Anda digerakkan oleh operasi akun terkoordinasi dan dana taktis. Bagaimana Anda menjawabnya secara langsung?`
          : `Anda aktif memproduksi konten pendek dan viral (skor viral ${s.totalViralScore}). Apakah pemerintahan tidak sedang terlalu sibuk pencitraan?`,
        options: finalizeOptions(s, [
          {
            id: 'sos-transparent',
            label: '“Komunikasi digital penting agar rakyat tahu progres kerja—semua bisa dicek publik!”',
            tone: 'populist',
            approvalDelta: hasBuzzer ? 2 : 5,
            viralDelta: 15,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 3,
            factionsDelta: { public: 4 },
            stressDelta: 3,
            netizenReply: 'Konten boleh jalan terus asal proyek di dunia nyata juga beres!',
          },
          {
            id: 'sos-satire',
            label: '“Kalau kerja nyata dikemas menarik lalu viral, masa kita harus tampil kaku terus?”',
            tone: 'satire',
            approvalDelta: 4,
            viralDelta: 22,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 5, military: -1 },
            stressDelta: 2,
            netizenReply: 'Wkwk bener juga, yang penting jangan ngandelin bot buat nutupin masalah!',
          },
          {
            id: 'sos-deny',
            label: '“Tuduhan itu tidak berdasar! Fokus kami bekerja, bukan mengurus gosip akun anonim.”',
            tone: 'firm',
            approvalDelta: hasBuzzer ? -2 : 2,
            viralDelta: 10,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 2,
            factionsDelta: { military: 3, public: -2 },
            stressDelta: 4,
            netizenReply: 'Hmm agak defensif nih nadanya waktu ditanya soal dana narasi...',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-team-governance',
    category: 'governance',
    minTier: 1,
    maxTier: 4,
    weight: (s) => 4.5 + (s.cabinet.some((c) => !c.minister) ? 3 : 0),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'governance');
      const tierMeta = CAREER_TIER_META[s.careerTier];
      const vacantCount = s.cabinet.filter((c) => c.minister === null).length;
      const lowMorale = s.cabinet.filter((c) => c.minister && c.minister.morale < 50).length;
      return {
        id: `bq-team-${s.week}`,
        templateId: 'bq-team-governance',
        topicTag: `Tata Kelola ${tierMeta.staffTitle}`,
        contextNote:
          vacantCount > 0
            ? `${vacantCount} Kursi Kosong`
            : lowMorale > 0
            ? `${lowMorale} Staf Moral Rendah`
            : `Usia ${s.president.age} Thn · Tahun ke-${s.tenureInCurrentTier + 1}`,
        outlet,
        reporter,
        question:
          vacantCount > 0
            ? `Ada ${vacantCount} posisi ${tierMeta.staffTitle} yang masih kosong! Apakah Anda kesulitan mencari figur yang loyal dan kompeten?`
            : lowMorale > 0
            ? `Beredar kabar moral kerja di internal ${tierMeta.staffTitle} sedang menurun. Apakah terjadi gesekan visi di tim Anda?`
            : `Di tahun ke-${s.tenureInCurrentTier + 1} pada usia ${s.president.age} tahun, bagaimana Anda menjaga kinerja ${tierMeta.staffTitle} tetap tajam?`,
        options: finalizeOptions(s, [
          {
            id: 'team-back',
            label: `“${tierMeta.staffTitle} kami solid dan bekerja terukur—setiap evaluasi berbasis KPI!”`,
            tone: 'technocrat',
            approvalDelta: vacantCount > 0 ? -2 : 4,
            viralDelta: 8,
            cabinetMoraleDelta: 8,
            politicalCapitalDelta: 3,
            factionsDelta: { parliament: 4 },
            stressDelta: 2,
            netizenReply: 'Buktikan lewat hasil kerja tiap bidang dong, jangan cuma kompak di foto!',
          },
          {
            id: 'team-warn',
            label: '“Siapa pun pejabat di bawah saya yang lambat melayani rakyat siap-siap dievaluasi!”',
            tone: 'firm',
            approvalDelta: 5,
            viralDelta: 17,
            cabinetMoraleDelta: -6,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 5, parliament: -3 },
            stressDelta: 4,
            netizenReply: 'Waduh anak buahnya langsung keringet dingin nonton live ini!',
          },
          {
            id: 'team-open',
            label: '“Kami membuka ruang bagi talenta profesional terbaik, bukan sekadar bagi-bagi kursi.”',
            tone: 'populist',
            approvalDelta: 4,
            viralDelta: 13,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 4, oligarch: 1 },
            stressDelta: 3,
            netizenReply: 'Mantap! Pilih yang ahli di bidangnya, jangan titipan partai semua!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-parliament-ideology',
    category: 'governance',
    minTier: 2,
    maxTier: 4,
    weight: (s) => (s.factions.parliament < 50 ? 6 : 3),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'governance');
      const ideoLabel = IDEOLOGY_META[s.ideology].label;
      return {
        id: `bq-parl-${s.week}`,
        templateId: 'bq-parliament-ideology',
        topicTag: `Parlemen & Ideologi ${IDEOLOGY_META[s.ideology].short}`,
        contextNote: `Dukungan Parlemen: ${s.factions.parliament}%`,
        outlet,
        reporter,
        question: `Dengan arah haluan ${ideoLabel} dan dukungan legislatif ${s.factions.parliament}%, apakah agenda Anda tidak terancam macet di parlemen?`,
        options: finalizeOptions(s, [
          {
            id: 'parl-coalition',
            label: '“Pintu dialog dengan semua fraksi selalu terbuka demi kepentingan warga.”',
            tone: 'technocrat',
            approvalDelta: 3,
            viralDelta: 8,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { parliament: 6 },
            stressDelta: 3,
            netizenReply: 'Bagus dialog, asal bukan deal-dealan proyek di ruang gelap!',
          },
          {
            id: 'parl-mandate',
            label: '“Mandat kami datang langsung dari rakyat—fraksi yang menghambat akan dinilai pemilih!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 16,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6, parliament: -4 },
            stressDelta: 4,
            netizenReply: 'Gas! Biar publik tahu siapa yang beneran kerja dan siapa yang cuma ribut!',
          },
          {
            id: 'parl-authority',
            label: '“Kepemimpinan tidak boleh ragu mengambil keputusan cepat saat situasi genting!”',
            tone: 'firm',
            approvalDelta: s.ideology === 'authoritarian' ? 4 : 0,
            viralDelta: 13,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 3,
            factionsDelta: { military: 4, parliament: -2 },
            stressDelta: 4,
            netizenReply: 'Tegas sih tegas, tapi mekanisme pengawasan tetap wajib ada ya!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-geopolitics-national',
    category: 'governance',
    minTier: 4,
    maxTier: 4,
    weight: (s) => (s.geopolitics.west < 45 || s.geopolitics.east < 45 ? 6 : 3),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'governance');
      return {
        id: `bq-geo-${s.week}`,
        templateId: 'bq-geopolitics-national',
        topicTag: 'Geopolitik & Diplomasi',
        contextNote: `Barat ${s.geopolitics.west}% · Timur ${s.geopolitics.east}% · Regional ${s.geopolitics.regional}%`,
        outlet,
        reporter,
        question: `Relasi dengan Blok Barat (${s.geopolitics.west}%) dan Blok Timur (${s.geopolitics.east}%) ikut memengaruhi arus dagang nasional. Posisi diplomasi apa yang Anda ambil?`,
        options: finalizeOptions(s, [
          {
            id: 'geo-nonaligned',
            label: '“Kami bebas aktif: bermitra dengan siapa pun yang menghormati kedaulatan nasional!”',
            tone: 'firm',
            approvalDelta: 5,
            viralDelta: 15,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 5, military: 3 },
            stressDelta: 3,
            netizenReply: 'Bebas aktif! Jangan jadi negara yang gampang didikte blok mana pun!',
          },
          {
            id: 'geo-trade',
            label: '“Diplomasi kami fokus membuka pasar ekspor dan investasi teknologi bernilai tinggi.”',
            tone: 'technocrat',
            approvalDelta: 3,
            viralDelta: 9,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 3,
            factionsDelta: { oligarch: 5, parliament: 2 },
            stressDelta: 2,
            netizenReply: 'Asal alih teknologinya nyata buat tenaga kerja lokal, sikat!',
          },
        ]),
      };
    },
  },
  // === 12 ADDITIONAL INTERVIEW / BROADCAST TEMPLATES ===
  {
    id: 'bq-energy-cost',
    category: 'economy',
    minTier: 1,
    maxTier: 4,
    weight: (s, c) =>
      c.id === 'high_inflation' || c.id === 'stagflation' || s.economy.subsidyLevel === 'minimal'
        ? 6.5
        : 2,
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'economy');
      return {
        id: `bq-energy-${s.week}`,
        templateId: 'bq-energy-cost',
        topicTag: 'Biaya Energi & Transportasi',
        contextNote: `Inflasi ${s.economy.inflation.toFixed(1)}% · Subsidi ${sLabelSubsidy(s.economy.subsidyLevel)}`,
        outlet,
        reporter,
        question: `Ongkos transportasi dan tarif energi ikut membebani pengeluaran harian warga. Apakah pemerintah siap menambah bantalan energi atau tetap mengejar efisiensi kas?`,
        options: finalizeOptions(s, [
          {
            id: 'energy-shield',
            label: '“Angkutan umum dan pelaku usaha kecil akan mendapat skema tarif energi khusus!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 15,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6, oligarch: -2 },
            stressDelta: 3,
            netizenReply: 'Nah gitu dong, selamatkan ongkos harian pekerja dulu!',
          },
          {
            id: 'energy-grid',
            label: '“Jangka menengahnya adalah efisiensi logistik dan transisi energi murah berbasis data.”',
            tone: 'technocrat',
            approvalDelta: 3,
            viralDelta: 8,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 3,
            factionsDelta: { oligarch: 5, parliament: 2 },
            stressDelta: 2,
            netizenReply: 'Visinya bagus, jangan kelamaan nunggu realisasinya aja!',
          },
          {
            id: 'energy-strict',
            label: '“Kami awasi SPBU dan distribusi energi—yang main curang langsung dicabut izinnya!”',
            tone: 'firm',
            approvalDelta: 4,
            viralDelta: 14,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 3,
            factionsDelta: { military: 4, public: 3 },
            stressDelta: 3,
            netizenReply: 'Tegas! Mafia distribusi energi memang harus disikat!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-investor-confidence',
    category: 'economy',
    minTier: 2,
    maxTier: 4,
    weight: (s, c) =>
      s.economy.taxRate === 'high' || c.id === 'debt_crunch' || c.id === 'boom' ? 6 : 2,
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'economy');
      return {
        id: `bq-inv-${s.week}`,
        templateId: 'bq-investor-confidence',
        topicTag: 'Iklim Investasi & Pasar',
        contextNote: `GDP ${s.economy.gdpGrowth.toFixed(1)}% · Bunga ${s.economy.interestRate}% · Pajak ${s.economy.taxRate}`,
        outlet,
        reporter,
        question: `Dengan suku bunga ${s.economy.interestRate}% dan tarif pajak "${s.economy.taxRate}", pelaku pasar menimbang kepastian iklim usaha. Pesan apa yang Anda sampaikan ke investor?`,
        options: finalizeOptions(s, [
          {
            id: 'inv-certainty',
            label: '“Kepastian hukum dan percepatan izin adalah prioritas kami tanpa mengorbankan hak pekerja.”',
            tone: 'technocrat',
            approvalDelta: 4,
            viralDelta: 9,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 4,
            factionsDelta: { oligarch: 5, public: 2 },
            stressDelta: 2,
            netizenReply: 'Seimbang nih—investor tenang, buruh juga gak dikorbankan!',
          },
          {
            id: 'inv-people',
            label: '“Investasi harus tunduk pada kepentingan warga lokal, bukan sebaliknya!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 17,
            cabinetMoraleDelta: 1,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6, oligarch: -4 },
            stressDelta: 3,
            netizenReply: 'Mantap! Jangan sampai warga sendiri jadi penonton di daerahnya!',
          },
          {
            id: 'inv-joke',
            label: '“Pasar jangan gampang baper—data pertumbuhan kami membuktikan arah kerja yang nyata!”',
            tone: 'satire',
            approvalDelta: 3,
            viralDelta: 20,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 3,
            factionsDelta: { public: 4, oligarch: -1 },
            stressDelta: 2,
            netizenReply: 'WKWKWK "pasar jangan baper"! Bakal jadi headline koran bisnis besok!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-bill-legacy',
    category: 'policy',
    minTier: 2,
    maxTier: 4,
    weight: (s) => (s.enactedBillIds.length > 0 ? 7 : 0),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'policy');
      const latestId = s.enactedBillIds[s.enactedBillIds.length - 1];
      const billTitle = STRATEGIC_BILLS.find((b) => b.id === latestId)?.title ?? 'RUU Strategis';
      return {
        id: `bq-bill-${s.week}`,
        templateId: 'bq-bill-legacy',
        topicTag: 'Dampak Legalisasi RUU',
        contextNote: `RUU Terakhir: ${billTitle}`,
        outlet,
        reporter,
        question: `Pengesahan "${billTitle}" memicu pro-kontra tajam di masyarakat dan parlemen. Mengapa Anda ngotot meloloskan aturan tersebut?`,
        options: finalizeOptions(s, [
          {
            id: 'bill-defend',
            label: '“Aturan ini dibutuhkan untuk membenahi struktur kekuasaan dan anggaran jangka panjang!”',
            tone: 'firm',
            approvalDelta: 4,
            viralDelta: 14,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 4,
            factionsDelta: { parliament: 3, military: 2 },
            stressDelta: 3,
            netizenReply: 'Berani pasang badan buat RUU yang disahkan—ditunggu dampaknya!',
          },
          {
            id: 'bill-review',
            label: '“Kami terbuka mengevaluasi aturan turunannya bersama masyarakat sipil.”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 15,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6, parliament: -2 },
            stressDelta: 3,
            netizenReply: 'Bagus kalau masih mau dengerin masukan aturan pelaksananya!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-lifestyle-dynasty',
    category: 'governance',
    minTier: 2,
    maxTier: 4,
    weight: (s) => (s.president.lifestyleLevel >= 2 || s.president.dynastyCount > 0 ? 7.5 : 0),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'governance');
      return {
        id: `bq-dynasty-${s.week}`,
        templateId: 'bq-lifestyle-dynasty',
        topicTag: 'Gaya Hidup & Kekerabatan',
        contextNote: `Gaya Hidup Lv.${s.president.lifestyleLevel} · Kerabat di Tim: ${s.president.dynastyCount}`,
        outlet,
        reporter,
        question: `Netizen menyoroti gaya hidup elit dan keterlibatan lingkaran dekat Anda di pemerintahan. Bagaimana Anda membantah tudingan konflik kepentingan?`,
        options: finalizeOptions(s, [
          {
            id: 'dyn-merit',
            label: '“Setiap orang di tim dinilai dari kinerja dan target, bukan kedekatan pribadi!”',
            tone: 'firm',
            approvalDelta: 1,
            viralDelta: 14,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 2,
            factionsDelta: { parliament: 2, public: -2 },
            stressDelta: 5,
            netizenReply: 'Semua pejabat ngomongnya gitu, padahal di belakang layar bagi-bagi posisi!',
          },
          {
            id: 'dyn-audit',
            label: '“Saya siap membuka laporan harta kekayaan dan mengevaluasi fasilitas protokoler kami.”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 16,
            cabinetMoraleDelta: -2,
            politicalCapitalDelta: 5,
            factionsDelta: { public: 6 },
            stressDelta: 4,
            netizenReply: 'Nah buka aja LHKPN-nya secara transparan biar gak ada fitnah!',
          },
          {
            id: 'dyn-satire',
            label: '“Saya kerja 7 hari seminggu, masa urusan minum kopi aja dipelototin?”',
            tone: 'satire',
            approvalDelta: 2,
            viralDelta: 22,
            cabinetMoraleDelta: 1,
            politicalCapitalDelta: 2,
            factionsDelta: { public: 2, military: -1 },
            stressDelta: 3,
            netizenReply: 'WKWKWK agak nyolot dikit tapi rame banget di live chat!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-scandal-integrity',
    category: 'crisis',
    minTier: 1,
    maxTier: 4,
    weight: (s) =>
      s.investigationHeat >= 30 || s.cabinet.some((c) => c.minister?.scandalExposed) ? 7.5 : 1.5,
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'crisis');
      const exposed = s.cabinet.find((c) => c.minister?.scandalExposed)?.minister;
      return {
        id: `bq-scandal-${s.week}`,
        templateId: 'bq-scandal-integrity',
        topicTag: 'Integritas & Anti-Korupsi',
        contextNote: `Heat Investigasi: ${s.investigationHeat}%`,
        outlet,
        reporter,
        question: exposed
          ? `Skandal proyek yang menyeret ${exposed.name} mencoreng citra pemerintahan Anda. Mengapa pengawasan internal bisa kecolongan?`
          : `Tingginya sorotan investigasi (${s.investigationHeat}%) memicu spekulasi soal transparansi proyek. Apa jaminan Anda bersih dari markup anggaran?`,
        options: finalizeOptions(s, [
          {
            id: 'scand-clean',
            label: '“Siapa pun yang bermain anggaran akan saya serahkan ke proses hukum tanpa pandang bulu!”',
            tone: 'firm',
            approvalDelta: 5,
            viralDelta: 16,
            cabinetMoraleDelta: -3,
            politicalCapitalDelta: 5,
            factionsDelta: { public: 6, parliament: -2 },
            stressDelta: 4,
            netizenReply: 'Buktikan! Jangan cuma pencitraan pas live lalu di belakang damai!',
          },
          {
            id: 'scand-system',
            label: '“Kami perkuat sistem e-budgeting terbuka agar celah permainan proyek tertutup permanen.”',
            tone: 'technocrat',
            approvalDelta: 4,
            viralDelta: 10,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 4, oligarch: 2 },
            stressDelta: 3,
            netizenReply: 'Sistem terbuka wajib! Kalau manual terus pasti ada oknum main mata.',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-age-leadership',
    category: 'governance',
    minTier: 1,
    maxTier: 4,
    weight: (s) => (s.president.age <= 32 || s.president.age >= 58 ? 6.5 : 2),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'governance');
      const isYoung = s.president.age <= 34;
      return {
        id: `bq-age-${s.week}`,
        templateId: 'bq-age-leadership',
        topicTag: isYoung ? 'Kepemimpinan Muda' : 'Faktor Usia & Stamina',
        contextNote: `Usia ${s.president.age} Thn · Stamina ${s.president.stamina}/${s.president.maxStamina}`,
        outlet,
        reporter,
        question: isYoung
          ? `Banyak politisi senior meragukan kematangan Anda di usia ${s.president.age} tahun dalam menghadapi tekanan krisis. Bagaimana Anda menjawabnya?`
          : `Di usia ${s.president.age} tahun dengan beban kerja tinggi, pengamat menanyakan soal stamina dan regenerasi kepemimpinan. Apakah Anda masih siap tancap gas?`,
        options: finalizeOptions(s, [
          {
            id: 'age-energy',
            label: isYoung
              ? '“Usia muda justru membuat saya gesit turun ke lapangan dan paham denyut generasi baru!”'
              : '“Jam terbang dan ketenangan menghadapi krisis tidak bisa dibeli dalam semalam!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 17,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 5 },
            stressDelta: 2,
            netizenReply: isYoung
              ? 'Muda dan sat-set! Yang tua kadang kebanyakan rapat doang!'
              : 'Pengalaman memang beda, asal kesehatan tetap dijaga Pak/Bu!',
          },
          {
            id: 'age-data',
            label: '“Kepemimpinan diukur dari indikator kinerja dan stabilitas, bukan angka di KTP!”',
            tone: 'technocrat',
            approvalDelta: 4,
            viralDelta: 12,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 3,
            factionsDelta: { parliament: 3, oligarch: 3 },
            stressDelta: 2,
            netizenReply: 'Setuju, yang penting hasilnya nyata buat warga!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-incumbent-record',
    category: 'governance',
    minTier: 1,
    maxTier: 4,
    weight: (s) => (s.tenureInCurrentTier >= 1 || s.totalYearsServed >= 2 ? 5.5 : 0),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'governance');
      return {
        id: `bq-record-${s.week}`,
        templateId: 'bq-incumbent-record',
        topicTag: 'Rapor Masa Jabatan',
        contextNote: `${s.totalYearsServed} Thn Mengabdi · Karir Tier ${s.careerTier}`,
        outlet,
        reporter,
        question: `Sudah ${s.totalYearsServed} tahun Anda mengabdi di panggung pemerintahan. Apa pencapaian paling nyata yang layak membuat warga terus mempercayai Anda?`,
        options: finalizeOptions(s, [
          {
            id: 'rec-track',
            label: '“Lihat rekam jejak kami: dari proyek wilayah hingga pengawalan ekonomi tetap berjalan!”',
            tone: 'technocrat',
            approvalDelta: 4,
            viralDelta: 11,
            cabinetMoraleDelta: 5,
            politicalCapitalDelta: 4,
            factionsDelta: { parliament: 3, public: 3 },
            stressDelta: 2,
            netizenReply: 'Oke rapornya kelihatan, tinggal tuntaskan PR yang masih kurang!',
          },
          {
            id: 'rec-humble',
            label: '“Kami akui masih banyak PR—karena itu saya butuh kawalan langsung dari warga!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 16,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6 },
            stressDelta: 2,
            netizenReply: 'Jarang-jarang pemimpin mau ngaku masih ada PR, jempol sih!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-province-specialty',
    category: 'crisis',
    minTier: 2,
    maxTier: 4,
    weight: () => 4.2,
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'crisis');
      const { worstProv } = getTargetProvinces(s);
      const roleDesc: Record<string, string> = {
        capital: 'pusat pemerintahan dan jasa',
        industrial: 'kawasan pabrik dan buruh',
        agrarian: 'lumbung pangan dan petani',
        port: 'jalur pelabuhan dan logistik',
        mining: 'wilayah tambang dan sumber daya',
        border: 'kawasan perbatasan strategis',
      };
      return {
        id: `bq-prov-${s.week}`,
        templateId: 'bq-province-specialty',
        topicTag: `Sorotan Daerah: ${worstProv.name}`,
        contextNote: `Sektor ${roleDesc[worstProv.role] ?? worstProv.role} · Support ${worstProv.support}%`,
        outlet,
        reporter,
        question: `${worstProv.name} sebagai ${roleDesc[worstProv.role] ?? 'wilayah kunci'} memiliki dukungan ${worstProv.support}% dan unrest ${worstProv.unrest}%. Apa rencana spesifik Anda di sana?`,
        options: finalizeOptions(s, [
          {
            id: 'prov-build',
            label: `“Kami prioritaskan pembangunan infrastruktur dan layanan publik langsung di ${worstProv.name}!”`,
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 14,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 5 },
            stressDelta: 3,
            netizenReply: `Warga ${worstProv.name} dengerin nih, tagih janji pembangunan minggu depan!`,
          },
          {
            id: 'prov-econ',
            label: `“Kami dongkrak produktivitas sektor unggulan ${worstProv.name} agar daya serap kerja naik.”`,
            tone: 'technocrat',
            approvalDelta: 3,
            viralDelta: 9,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 3,
            factionsDelta: { oligarch: 5, parliament: 2 },
            stressDelta: 2,
            netizenReply: 'Fokus sektor unggulan masuk akal biar PAD dan ekonomi lokal ikut naik!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-tier1-grassroots',
    category: 'governance',
    minTier: 1,
    maxTier: 1,
    weight: () => 5.5,
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'governance');
      const { homeProv } = getTargetProvinces(s);
      return {
        id: `bq-t1-${s.week}`,
        templateId: 'bq-tier1-grassroots',
        topicTag: 'Transparansi Dana Desa',
        contextNote: `Wilayah ${homeProv.name} · Kas ${s.economy.treasury.toFixed(0)}M`,
        outlet,
        reporter,
        question: `Warga ${homeProv.name} bertanya di grup komunitas soal prioritas penggunaan dana kas (${s.economy.treasury.toFixed(0)}M) minggu ini. Apa laporan terbuka Anda?`,
        options: finalizeOptions(s, [
          {
            id: 't1-board',
            label: '“Semua rincian kas kami tempel di balai warga dan grup komunitas—nol rahasia!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 15,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 5,
            factionsDelta: { public: 6 },
            stressDelta: 2,
            netizenReply: 'Kades/Lurah transparan gini nih yang layak dicalonkan jadi Wali Kota!',
          },
          {
            id: 't1-save',
            label: '“Kami tahan belanja tak perlu agar cadangan kas siap menghadapi kondisi darurat.”',
            tone: 'technocrat',
            approvalDelta: 3,
            viralDelta: 8,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 3,
            factionsDelta: { parliament: 3, oligarch: 2 },
            stressDelta: 2,
            netizenReply: 'Hemat boleh, asal jalan berlubang dan saluran air tetap dirawat ya!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-opposition-rumor',
    category: 'crisis',
    minTier: 2,
    maxTier: 4,
    weight: (s) => (s.president.approval < 50 || s.factions.public < 48 ? 7 : 1.8),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'crisis');
      return {
        id: `bq-opp-${s.week}`,
        templateId: 'bq-opposition-rumor',
        topicTag: 'Tekanan Oposisi & Kepercayaan Publik',
        contextNote: `Approval ${s.president.approval}% · Dukungan Rakyat ${s.factions.public}%`,
        outlet,
        reporter,
        question: `Dengan tingkat kepuasan ${s.president.approval}%, oposisi mulai menggalang opini bahwa kepemimpinan Anda kehilangan momentum. Apa jawaban Anda?`,
        options: finalizeOptions(s, [
          {
            id: 'opp-counter',
            label: '“Kritik oposisi sehat, tapi biarkan kerja nyata di lapangan yang menjawab!”',
            tone: 'firm',
            approvalDelta: 4,
            viralDelta: 15,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 4, parliament: 2 },
            stressDelta: 3,
            netizenReply: 'Jangan cuma ngomong, buktikan di angka inflasi dan harga pangan!',
          },
          {
            id: 'opp-roast',
            label: '“Oposisi silakan bikin acara tandingan—kami sibuk membereskan masalah warga!”',
            tone: 'satire',
            approvalDelta: 4,
            viralDelta: 22,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 5, parliament: -3 },
            stressDelta: 3,
            netizenReply: 'WKWKWK pedes banget balesannya, studio langsung riuh!',
          },
        ]),
      };
    },
  },
  // === 10 ADDITIONAL CONSEQUENCE & LIFE-OF-NATION INTERVIEW TEMPLATES ===
  {
    id: 'bq-blunder-followup',
    category: 'crisis',
    minTier: 1,
    maxTier: 4,
    weight: (s) => ((s.storyFlags ?? []).includes('blunder_done') ? 10 : 0),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'crisis');
      return {
        id: `bq-blunder-${s.week}`,
        templateId: 'bq-blunder-followup',
        topicTag: 'Klarifikasi Blunder Viral',
        contextNote: 'Menjawab Ucapan Pekan Lalu',
        outlet,
        reporter,
        question: `Pekan lalu pernyataan Anda sempat memicu gelombang kritik di media sosial. Apakah Anda mengakui itu kekeliruan akibat tekanan kerja?`,
        options: finalizeOptions(s, [
          {
            id: 'bl-own-it',
            label: '“Ya, saya manusia biasa yang bisa keliru saat lelah. Saya minta maaf dan langsung berbenah!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 17,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6 },
            stressDelta: 2,
            netizenReply: 'Nah gitu dong, jantan ngaku salah tanpa nyalahin pihak lain!',
            hostReaction: `${reporter} mengangguk: "Sikap terbuka seperti itu jarang terdengar di panggung politik."`,
          },
          {
            id: 'bl-deflect',
            label: '“Fokuslah pada substansi kebijakan kami, bukan satu kalimat yang dipotong di internet!”',
            tone: 'firm',
            approvalDelta: -1,
            viralDelta: 15,
            cabinetMoraleDelta: 1,
            politicalCapitalDelta: 2,
            factionsDelta: { military: 2, public: -3 },
            stressDelta: 4,
            netizenReply: 'Masih aja nyalahin netizen yang motong klip, padahal ucapannya utuh!',
            hostReaction: `${reporter} menimpali tajam: "Namun pemirsa melihat seluruh tayangan live tersebut tanpa terpotong."`,
          },
        ]),
      };
    },
  },
  {
    id: 'bq-reshuffle-why',
    category: 'governance',
    minTier: 1,
    maxTier: 4,
    weight: (s) => ((s.storyFlags ?? []).includes('reshuffle_done') ? 9.5 : 0),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'governance');
      const tierMeta = CAREER_TIER_META[s.careerTier];
      return {
        id: `bq-resh-${s.week}`,
        templateId: 'bq-reshuffle-why',
        topicTag: `Evaluasi Reshuffle ${tierMeta.staffTitle}`,
        contextNote: 'Perombakan Tim Terbaru',
        outlet,
        reporter,
        question: `Anda baru saja melakukan perombakan di jajaran ${tierMeta.staffTitle}. Apakah pencopotan itu bukti salah pilih orang sejak awal?`,
        options: finalizeOptions(s, [
          {
            id: 'resh-kpi',
            label: '“Siapa pun yang tidak mencapai target pelayanan warga wajib diganti—itu bentuk tanggung jawab saya!”',
            tone: 'firm',
            approvalDelta: 5,
            viralDelta: 15,
            cabinetMoraleDelta: -2,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 5, parliament: -2 },
            stressDelta: 3,
            netizenReply: 'Betul! Daripada mempertahankan pejabat santai yang makan gaji buta!',
          },
          {
            id: 'resh-refresh',
            label: '“Situasi ekonomi berubah cepat, maka formasi tim pun harus adaptif mengikuti kebutuhan.”',
            tone: 'technocrat',
            approvalDelta: 3,
            viralDelta: 9,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 3,
            factionsDelta: { parliament: 3, oligarch: 2 },
            stressDelta: 2,
            netizenReply: 'Asal penggantinya beneran kompeten dan bukan sekadar bagi kursi ya!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-loan-accountability',
    category: 'economy',
    minTier: 2,
    maxTier: 4,
    weight: (s) => ((s.storyFlags ?? []).includes('loan_taken') ? 9.5 : 0),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'economy');
      return {
        id: `bq-loan-${s.week}`,
        templateId: 'bq-loan-accountability',
        topicTag: 'Akuntabilitas Pinjaman Baru',
        contextNote: `Total Utang ${s.economy.debt}M · Bunga ${s.economy.interestRate}%`,
        outlet,
        reporter,
        question: `Pemerintah baru saja menarik pinjaman baru hingga total utang ${s.economy.debt}M. Apa jaminan utang ini tidak menjadi beban generasi mendatang?`,
        options: finalizeOptions(s, [
          {
            id: 'loan-roi',
            label: '“Setiap rupiah pinjaman masuk ke proyek produktif dan pemulihan ekonomi yang bisa diaudit publik!”',
            tone: 'technocrat',
            approvalDelta: 4,
            viralDelta: 10,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { oligarch: 4, parliament: 3 },
            stressDelta: 3,
            netizenReply: 'Catat janjinya! Jangan sampai utangnya cair tapi proyeknya mangkrak!',
          },
          {
            id: 'loan-social',
            label: '“Dalam situasi genting, menyelamatkan daya beli rakyat hari ini lebih utama daripada menunda!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 15,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 3,
            factionsDelta: { public: 5, oligarch: -3 },
            stressDelta: 3,
            netizenReply: 'Masuk akal sih kalau memang buat nyelamatin ekonomi rakyat kecil!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-background-roots',
    category: 'governance',
    minTier: 1,
    maxTier: 4,
    weight: () => 3.5,
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'governance');
      const bgLabels: Record<string, string> = {
        activist: 'aktivis & kreator konten',
        bureaucrat: 'birokrat teknokrat',
        party_cadre: 'kader partai politik',
        military_vet: 'purnawirawan aparat',
        tycoon: 'pengusaha daerah',
      };
      const bgText = bgLabels[s.president.background] ?? s.president.background;
      return {
        id: `bq-bg-${s.week}`,
        templateId: 'bq-background-roots',
        topicTag: 'Jejak Latar Belakang',
        contextNote: `Latar Belakang: ${bgText}`,
        outlet,
        reporter,
        question: `Berangkat dari latar belakang ${bgText}, sebagian pengamat menilai gaya kepemimpinan Anda terlalu terbawa kebiasaan lama. Komentar Anda?`,
        options: finalizeOptions(s, [
          {
            id: 'bg-strength',
            label: `“Justru pengalaman sebagai ${bgText} memberi saya kepekaan praktis yang tidak diajarkan di buku teks!”`,
            tone: 'firm',
            approvalDelta: 4,
            viralDelta: 14,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 4, parliament: 2 },
            stressDelta: 2,
            netizenReply: 'Pede banget! Yang penting kelebihan latar belakangnya dipakai buat warga!',
          },
          {
            id: 'bg-evolve',
            label: '“Jabatan ini memaksa saya belajar mendengar semua sudut pandang—bukan cuma lingkaran lama.”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 15,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 5 },
            stressDelta: 2,
            netizenReply: 'Jawaban dewasa dan merangkul semua golongan!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-healthcare-education',
    category: 'policy',
    minTier: 1,
    maxTier: 4,
    weight: () => 4.2,
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'policy');
      return {
        id: `bq-health-${s.week}`,
        templateId: 'bq-healthcare-education',
        topicTag: 'Layanan Dasar: Kesehatan & Sekolah',
        contextNote: `Kas ${s.economy.treasury.toFixed(0)}M · Subsidi ${sLabelSubsidy(s.economy.subsidyLevel)}`,
        outlet,
        reporter,
        question: `Warga mengeluhkan antrean klinik/rumah sakit dan biaya pendidikan. Mengapa layanan dasar masih sering kalah prioritas dari agenda politik elit?`,
        options: finalizeOptions(s, [
          {
            id: 'health-commit',
            label: '“Pelayanan kesehatan dan sekolah yang layak adalah hak dasar—alokasi anggarannya kami jaga ketat!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 15,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6 },
            stressDelta: 2,
            netizenReply: 'Jangan cuma slogan ya! Cek langsung antrean puskesmas dan RS daerah!',
          },
          {
            id: 'health-reform',
            label: '“Kami benahi tata kelola anggaran agar dana pendidikan & kesehatan langsung sampai ke fasilitas, bukan habis di rapat.”',
            tone: 'technocrat',
            approvalDelta: 4,
            viralDelta: 11,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 4, parliament: 2 },
            stressDelta: 2,
            netizenReply: 'Bener banget, selama ini anggarannya bocor di biaya administrasi & seremoni!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-youth-future',
    category: 'policy',
    minTier: 1,
    maxTier: 4,
    weight: (s) => (s.economy.gdpGrowth < 4.0 || s.president.age <= 38 ? 5 : 2.8),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'policy');
      return {
        id: `bq-youth-${s.week}`,
        templateId: 'bq-youth-future',
        topicTag: 'Masa Depan Anak Muda & Kerja',
        contextNote: `GDP ${s.economy.gdpGrowth.toFixed(1)}% · Inflasi ${s.economy.inflation.toFixed(1)}%`,
        outlet,
        reporter,
        question: `Anak muda dan fresh graduate mengeluh makin sulit mencari pekerjaan layak dan membeli rumah. Apa terobosan nyata pemerintahan Anda?`,
        options: finalizeOptions(s, [
          {
            id: 'youth-skills',
            label: '“Kami dorong ekonomi digital, pelatihan kerja terhubung industri, dan ruang kreatif anak muda!”',
            tone: 'technocrat',
            approvalDelta: 4,
            viralDelta: 13,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 4, oligarch: 3 },
            stressDelta: 2,
            netizenReply: 'Jangan lupa syarat lokernya jangan minta pengalaman 5 tahun buat fresh graduate!',
          },
          {
            id: 'youth-protect',
            label: '“Kami hentikan praktik kontrak kerja eksploitatif dan buka akses modal usaha bagi anak muda!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 18,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6, oligarch: -3 },
            stressDelta: 3,
            netizenReply: 'Sikat tuh loker gaji di bawah UMR yang kerja rodi 12 jam!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-food-security',
    category: 'economy',
    minTier: 1,
    maxTier: 4,
    weight: (s) => (s.economy.inflation >= 4.5 ? 5 : 2.5),
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'economy');
      return {
        id: `bq-food-${s.week}`,
        templateId: 'bq-food-security',
        topicTag: 'Ketahanan Pangan & Petani',
        contextNote: `Inflasi ${s.economy.inflation.toFixed(1)}%`,
        outlet,
        reporter,
        question: `Saat panen petani kadang merugi karena harga jatuh, sementara saat kemarau konsumen tercekik harga mahal. Kapan rantai pangan kita benar-benar beres?`,
        options: finalizeOptions(s, [
          {
            id: 'food-direct',
            label: '“Kami potong jalur tengkulak lewat gudang penyangga dan pembelian langsung dari petani!”',
            tone: 'populist',
            approvalDelta: 5,
            viralDelta: 14,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 6, oligarch: -3 },
            stressDelta: 3,
            netizenReply: 'Kalau petani sejahtera dan konsumen dapat harga wajar, itu baru juara!',
          },
          {
            id: 'food-tech',
            label: '“Modernisasi irigasi, logistik berpendingin, dan pemetaan stok digital adalah kuncinya.”',
            tone: 'technocrat',
            approvalDelta: 4,
            viralDelta: 9,
            cabinetMoraleDelta: 4,
            politicalCapitalDelta: 3,
            factionsDelta: { oligarch: 3, public: 3 },
            stressDelta: 2,
            netizenReply: 'Gudang pendingin penting biar hasil panen gak busuk sebelum nyampe pasar!',
          },
        ]),
      };
    },
  },
  {
    id: 'bq-cyber-data',
    category: 'policy',
    minTier: 2,
    maxTier: 4,
    weight: () => 3.5,
    build: (s, rng) => {
      const { outlet, reporter } = pickOutletAndReporter(s, rng, 'policy');
      return {
        id: `bq-cyber-${s.week}`,
        templateId: 'bq-cyber-data',
        topicTag: 'Keamanan Data & Layanan Digital',
        contextNote: `Era Digital · ${s.countryName}`,
        outlet,
        reporter,
        question: `Warga makin cemas soal keamanan data pribadi di sistem layanan pemerintah dan maraknya penipuan online. Mengapa perlindungan digital terasa tertinggal?`,
        options: finalizeOptions(s, [
          {
            id: 'cyber-shield',
            label: '“Kami perketat audit keamanan server dan menindak tegas pelaku kejahatan siber!”',
            tone: 'firm',
            approvalDelta: 4,
            viralDelta: 14,
            cabinetMoraleDelta: 3,
            politicalCapitalDelta: 4,
            factionsDelta: { public: 4, military: 3 },
            stressDelta: 2,
            netizenReply: 'Wajib! Jangan sampai data KTP warga terus-terusan bocor!',
          },
          {
            id: 'cyber-meme',
            label: '“Betul, keamanan siber bukan cuma soal ganti password jadi 123456—anggaran IT kami rombak!”',
            tone: 'satire',
            approvalDelta: 4,
            viralDelta: 21,
            cabinetMoraleDelta: 2,
            politicalCapitalDelta: 3,
            factionsDelta: { public: 5 },
            stressDelta: 2,
            netizenReply: 'WKWKWK nyindir admin server nih! Beneran upgrade keamanannya ya!',
          },
        ]),
      };
    },
  },
];

export function deriveHostReaction(q: BroadcastQuestion, opt: BroadcastOption): string {
  if (opt.hostReaction) return opt.hostReaction;
  if (opt.isBlunder) {
    return `${q.reporter} terdiam sejenak lalu menimpali: "Pernyataan barusan langsung memicu gelombang komentar keras di layar siaran kami!"`;
  }
  if (opt.tone === 'populist') {
    return `${q.reporter} mencatat: "Pesan yang kuat untuk masyarakat luas—tantangannya kini membuktikan realisasi di lapangan."`;
  }
  if (opt.tone === 'technocrat') {
    return `${q.reporter} merespons: "Penjelasan berbasis data yang rapi, meski sebagian warga menunggu dampaknya di harga harian."`;
  }
  if (opt.tone === 'firm') {
    return `${q.reporter} menanggapi: "Nada bicara yang tegas malam ini—pasar dan aparat pasti mencatat komitmen tersebut."`;
  }
  return `${q.reporter} tersenyum tipis: "Gaya santai yang langsung ramai dibahas pemirsa, meski pengamat tetap menagih langkah konkret."`;
}

export function buildMidweekEvent(
  state: GameState,
  day: number,
  rng: SeededRNG
): InboxMessage | null {
  const climate = getEconomicClimate(state);
  const { homeProv, worstProv } = getTargetProvinces(state);
  const tierMeta = CAREER_TIER_META[state.careerTier];

  if (day === 2) {
    const filledSlots = state.cabinet.filter((s) => s.minister !== null);
    const slot = filledSlots.length > 0 ? rng.pick(filledSlots) : null;
    const staff = slot?.minister;

    if (!staff || !slot) {
      return {
        id: `mid-tue-${state.week}`,
        sender: `Sekretariat ${tierMeta.staffTitle}`,
        category: 'cabinet',
        title: 'Meja Kerja Kosong: Beban Koordinasi Menumpuk',
        body: `Salah satu kursi ${tierMeta.staffTitle} masih lowong di tengah ${climate.label.toLowerCase()}. Staf yang tersisa kewalahan membagi tugas harian.`,
        mandatory: false,
        resolved: false,
        choices: [
          {
            id: 'mid-pitch-in',
            label: 'Turun Tangan Ambil Alih Berkas Mendesak (Stamina -10)',
            hint: 'Stamina -10, Modal Politik +3, Moral Tim +4',
            effects: {
              stamina: -10,
              stress: 3,
              politicalCapital: 3,
              cabinetMorale: 4,
              logText: 'Memimpin langsung penanganan berkas dari posisi tim yang kosong.',
              netizenReaction: 'Pemimpinnya ikut ngebut ngerjain berkas sampai kursi baru terisi!',
            },
          },
          {
            id: 'mid-hire-temp',
            label: 'Sewa Konsultan Teknis Sementara (-4M)',
            hint: 'Kas -4M, Stres -3, Efisiensi terjaga',
            effects: {
              treasury: -4,
              stress: -3,
              cabinetMorale: 3,
              logText: 'Konsultan teknis membantu menutup kekosongan koordinasi sementara.',
              netizenReaction: 'Cepat tanggap pakai tenaga teknis sementara agar layanan tidak macet.',
            },
          },
        ],
      };
    }

    return {
      id: `mid-tue-${state.week}`,
      sender: `${staff.name} (${slot.title})`,
      category: 'cabinet',
      title: `Bisikan Ruang Kerja: Usulan ${staff.name} Hadapi "${climate.label}"`,
      body:
        staff.morale < 55
          ? `${staff.name} masuk dengan wajah tegang (Moral ${staff.morale}%): "Tekanan minggu ini berat sekali di sektor ${slot.sectorLabel}. Bagaimana arahan Anda?"`
          : `${staff.name} membawa map laporan ${slot.sectorLabel}: "Di tengah inflasi ${state.economy.inflation.toFixed(1)}% dan pajak ${state.economy.taxRate}, saya usul penyesuaian cepat di lapangan."`,
      mandatory: false,
      resolved: false,
      choices: [
        {
          id: 'mid-back-staff',
          label: `Beri Kepercayaan Penuh kepada ${staff.name}`,
          hint: 'Moral Tim +6, Modal Politik +2, Stres -2%',
          effects: {
            stress: -2,
            politicalCapital: 2,
            cabinetMorale: 6,
            factions: { parliament: 2 },
            logText: `Memberikan dukungan penuh atas inisiatif ${staff.name} di ${slot.title}.`,
            netizenReaction: `Kompak! ${staff.name} langsung tancap gas eksekusi program minggu ini.`,
          },
        },
        {
          id: 'mid-citizen-tweak',
          label: 'Minta Fokus Diarahkan Langsung ke Keluhan Warga (Stamina -6)',
          hint: 'Stamina -6, Approval +2, Rakyat +4, Moral Tim -2',
          effects: {
            stamina: -6,
            approval: 2,
            politicalCapital: 2,
            cabinetMorale: -2,
            targetProvinceId: worstProv.id,
            provinceUnrest: -4,
            factions: { public: 4 },
            logText: `Mengarahkan ${staff.name} memprioritaskan keluhan warga di ${worstProv.name}.`,
            netizenReaction: 'Arahan yang berpihak ke warga! Langsung terasa di lapangan.',
          },
        },
      ],
    };
  }

  if (day === 3) {
    if (state.careerTier === 1) {
      return {
        id: `mid-wed-${state.week}`,
        sender: `Tokoh Masyarakat ${homeProv.name}`,
        category: 'parliament',
        title: `Rembug Warga Rabu: Arah Prioritas ${homeProv.name}`,
        body: `Dalam pertemuan balai warga hari Rabu, perwakilan RT menanyakan fokus kebijakanmu di tengah ${climate.label.toLowerCase()}.`,
        mandatory: false,
        resolved: false,
        choices: [
          {
            id: 'mid-warga-listen',
            label: 'Akomodasi Usulan Perbaikan Fasilitas Warga (-3M)',
            hint: 'Kas -3M, Dukungan +6%, Approval +3, Rakyat +4',
            effects: {
              treasury: -3,
              approval: 3,
              politicalCapital: 3,
              targetProvinceId: homeProv.id,
              provinceSupport: 6,
              provinceUnrest: -5,
              factions: { public: 4 },
              logText: `Hasil rembug warga di ${homeProv.name} langsung dieksekusi (-3M).`,
              netizenReaction: 'Rembug warga beneran didengar, bukan cuma acara foto-foto!',
            },
          },
          {
            id: 'mid-warga-save',
            label: 'Jelaskan Pentingnya Menjaga Kas & Fokus Jangka Panjang',
            hint: 'Modal Politik +2, Stamina -5',
            effects: {
              stamina: -5,
              politicalCapital: 2,
              factions: { parliament: 2 },
              logText: 'Memberi pemahaman soal pengelolaan kas jangka panjang dalam rembug warga.',
              netizenReaction: 'Penjelasannya masuk akal, warga diajak ikut paham kondisi kas.',
            },
          },
        ],
      };
    }

    const party = rng.pick(state.parliamentParties);
    return {
      id: `mid-wed-${state.week}`,
      sender: `Pimpinan ${party.name} (${party.shortName})`,
      category: 'parliament',
      title: `Pertemuan Lobi Rabu: Sikap ${party.shortName} (${party.seats} Kursi)`,
      body: party.inCoalition
        ? `${party.name} mendukung arah ${IDEOLOGY_META[state.ideology].short}, tetapi meminta sinyal konkret agar koalisi tetap solid menghadapi ${climate.label.toLowerCase()}.`
        : `${party.name} mengkritik kebijakan pajak (${state.economy.taxRate}) & subsidi (${sLabelSubsidy(state.economy.subsidyLevel)}), namun siap berdialog jika ada titik temu.`,
      mandatory: false,
      resolved: false,
      choices: [
        {
          id: 'mid-parl-deal',
          label: 'Tawarkan Dialog Kebijakan & Ruang Masukan (Stamina -8)',
          hint: 'Stamina -8, Parlemen +5, Modal Politik +3',
          effects: {
            stamina: -8,
            stress: 3,
            politicalCapital: 3,
            factions: { parliament: 5 },
            logText: `Dialog intensif dengan ${party.shortName} memperkuat stabilitas parlemen.`,
            netizenReaction: 'Komunikasi politik cair, rapat RUU minggu ini gak ricuh!',
          },
        },
        {
          id: 'mid-parl-firm',
          label: 'Tegaskan Arah Ideologi Pemerintah Tidak Bisa Ditawar',
          hint: 'Approval +3, Rakyat +4, Parlemen -4',
          effects: {
            approval: 3,
            politicalCapital: 2,
            factions: { public: 4, parliament: -4 },
            logText: `Menolak tawar-menawar politik dari ${party.shortName} demi konsistensi visi.`,
            netizenReaction: 'Tegas! Jangan mau disetir partai di ruang belakang!',
          },
        },
      ],
    };
  }

  if (day === 5) {
    return {
      id: `mid-fri-${state.week}`,
      sender: 'Juru Bicara & Tim Media',
      category: 'intel',
      title: 'Simulasi Pertanyaan Jurnalis Menjelang Live Sabtu',
      body: `Redaksi media besok dipastikan akan mengejar isu ${climate.label.toLowerCase()} dan kondisi ${worstProv.name} (Unrest ${worstProv.unrest}%). Mau latihan pendekatan seperti apa?`,
      mandatory: false,
      resolved: false,
      choices: [
        {
          id: 'mid-rehearse-data',
          label: 'Bedah Angka & Latihan Jawab Pertanyaan Sulit (Stamina -8)',
          hint: 'Stamina -8, Modal Politik +3, Stres -4% besok siap mental',
          effects: {
            stamina: -8,
            stress: -4,
            politicalCapital: 3,
            cabinetMorale: 2,
            logText: 'Latihan data dan simulasi wawancara rampung bersama tim media.',
            netizenReaction: 'Kelihatannya sudah siap data banget buat tampil live besok malam!',
          },
        },
        {
          id: 'mid-behind-scenes',
          label: 'Unggah Cuplikan Persiapan Kerja Sebelum Live',
          hint: 'Approval +2, Rakyat +3, Stres +2%',
          effects: {
            approval: 2,
            stress: 2,
            politicalCapital: 2,
            factions: { public: 3 },
            logText: 'Cuplikan persiapan di balik layar membangun antusiasme publik menjelang Sabtu.',
            netizenReaction: 'Wah ada bocoran persiapan live besok! Bakal seru nih!',
          },
        },
      ],
    };
  }

  return null;
}

export function getBreakingNewsTicker(state: GameState): string[] {
  const climate = getEconomicClimate(state);
  const { worstProv } = getTargetProvinces(state);
  const tierTitle = CAREER_TIER_META[state.careerTier].title;
  const focusTitle = state.activeFocus
    ? FOCUS_TREE_NODES.find((n) => n.id === state.activeFocus?.nodeId)?.title
    : null;
  const flags = state.storyFlags ?? [];

  const items: string[] = [
    `EKONOMI: ${climate.label} — Inflasi ${state.economy.inflation.toFixed(1)}%, GDP ${state.economy.gdpGrowth.toFixed(1)}%, Kas ${state.economy.treasury.toFixed(0)}M`,
    `KEBIJAKAN: Pajak ${state.economy.taxRate.toUpperCase()} · Subsidi ${sLabelSubsidy(state.economy.subsidyLevel).toUpperCase()}${state.economy.censorshipActive ? ' · SENSOR MEDIA AKTIF' : ''}`,
    `DAERAH: ${worstProv.name} mencatat Unrest ${worstProv.unrest}% & Dukungan ${worstProv.support}%`,
  ];

  if (focusTitle) {
    items.push(`AGENDA NASIONAL: Focus "${focusTitle}" berjalan (${state.activeFocus?.progressWeeks}/${state.activeFocus?.totalWeeks} minggu)`);
  }
  if (flags.includes('blunder_done')) {
    items.push(`VIRAL: Cuplikan ucapan ${state.president.name} masih ramai jadi bahan meme warganet`);
  } else if (flags.includes('reshuffle_done')) {
    items.push(`KABINET: Perombakan jajaran ${CAREER_TIER_META[state.careerTier].staffTitle} menjadi sorotan utama pengamat`);
  } else if (flags.includes('loan_taken')) {
    items.push(`FISKAL: Penerbitan utang baru (${state.economy.debt}M) diawasi ketat oleh pasar & dewan`);
  } else {
    items.push(`KARIR: ${state.president.name} (${state.president.age} thn) memimpin sebagai ${tierTitle} — Approval ${state.president.approval}%`);
  }

  return items;
}

export function buildBroadcastQuestions(state: GameState, rng: SeededRNG): BroadcastQuestion[] {
  const climate = getEconomicClimate(state);
  const recent = state.recentBroadcastIds ?? [];
  const chosen: BroadcastQuestion[] = [];
  const usedIds = new Set<string>();

  // Pick up to 3 questions across distinct thematic angles:
  // 1) Economy / Fiscal climate, 2) Active Policy / Crisis, 3) Governance / Media / Leadership
  const categoryBuckets: Array<BroadcastTemplate['category'][]> = [
    ['economy'],
    ['policy', 'crisis'],
    ['governance', 'crisis', 'policy'],
  ];

  for (let i = 0; i < categoryBuckets.length; i++) {
    const allowedCats = categoryBuckets[i];
    const candidates = BROADCAST_TEMPLATES.filter(
      (t) =>
        state.careerTier >= t.minTier &&
        state.careerTier <= t.maxTier &&
        allowedCats.includes(t.category) &&
        !usedIds.has(t.id)
    ).map((t) => ({
      item: t,
      weight: t.weight(state, climate),
    }));

    const picked = pickWeightedTemplate(candidates, recent, rng.fork(`bq-${i}`));
    if (picked) {
      usedIds.add(picked.id);
      chosen.push(picked.build(state, rng.fork(`bqb-${i}`), climate));
    }
  }

  // Fallback if any bucket had fewer matches
  if (chosen.length < 2) {
    const fallbackPool = BROADCAST_TEMPLATES.filter(
      (t) => state.careerTier >= t.minTier && state.careerTier <= t.maxTier && !usedIds.has(t.id)
    ).map((t) => ({ item: t, weight: Math.max(1, t.weight(state, climate)) }));
    const extra = pickWeightedTemplate(fallbackPool, recent, rng.fork('bq-fallback'));
    if (extra) chosen.push(extra.build(state, rng.fork('bq-fb'), climate));
  }

  return chosen;
}

// === DYNAMIC DAILY NARRATIVE & MID-WEEK WORLD PULSE ===

export interface DailyBriefInfo {
  climate: EconomicClimateInfo;
  policyTags: string[];
  dayNarrative: string;
}

export function getDailyBrief(state: GameState): DailyBriefInfo {
  const climate = getEconomicClimate(state);
  const policyTags = getPolicyTags(state);
  const { homeProv, worstProv } = getTargetProvinces(state);
  const focusNode = state.activeFocus
    ? FOCUS_TREE_NODES.find((n) => n.id === state.activeFocus?.nodeId)
    : null;
  const vacantCount = state.cabinet.filter((c) => c.minister === null).length;
  const variant = (state.week + state.day) % 3;

  let dayNarrative = '';
  switch (state.day) {
    case 1:
      if (variant === 0) {
        dayNarrative = `Memasuki Minggu ${state.week} di iklim ${climate.label.toLowerCase()}. Prioritas Senin: tanggapi laporan strategis di Inbox sesuai arah pajak (${state.economy.taxRate}) dan subsidi (${sLabelSubsidy(state.economy.subsidyLevel)}).`;
      } else if (variant === 1) {
        dayNarrative = `Pekan baru (${state.currentYear}): dinamika ${climate.label.toLowerCase()} mulai memengaruhi sentimen di ${worstProv.name} (Unrest ${worstProv.unrest}%). Tentukan sikap awalmu di Inbox.`;
      } else {
        dayNarrative = `Laporan meja pimpinan Senin: kas tercatat ${state.economy.treasury.toFixed(0)}M dengan inflasi ${sNum(state.economy.inflation)}%. Keputusan Inbox hari ini akan membentuk opini publik sepanjang pekan.`;
      }
      break;
    case 2:
      if (vacantCount > 0) {
        dayNarrative = `Di tengah ${climate.label.toLowerCase()}, ada ${vacantCount} kursi tim kosong yang memangkas efektivitas kerja. Segera isi atau evaluasi di tab Tim/Kabinet.`;
      } else if (variant === 0) {
        dayNarrative = `Rapat Selasa meninjau daya tahan tim menghadapi ${climate.label.toLowerCase()} (inflasi ${sNum(state.economy.inflation)}%, kas ${state.economy.treasury.toFixed(0)}M). Cek loyalitas & moral agar tidak muncul pembelotan.`;
      } else if (variant === 1) {
        dayNarrative = `Selasa evaluasi kinerja: tim membantu mengeksekusi kebijakan pajak ${state.economy.taxRate} & subsidi ${sLabelSubsidy(state.economy.subsidyLevel)}. Pastikan moral staf aman dari tekanan opini.`;
      } else {
        dayNarrative = `Agenda koordinasi internal: di situasi ${climate.label.toLowerCase()}, staf berintegritas rendah rawan terseret rumor proyek. Lakukan 1-on-1 atau scouting kandidat bila perlu.`;
      }
      break;
    case 3:
      if (focusNode) {
        dayNarrative =
          variant === 0
            ? `Rabu fokus mengawal "${focusNode.title}" (${state.activeFocus?.progressWeeks}/${state.activeFocus?.totalWeeks} mgg). Evaluasi apakah pajak (${state.economy.taxRate}) & subsidi (${sLabelSubsidy(state.economy.subsidyLevel)}) sudah selaras dengan ${climate.label.toLowerCase()}.`
            : `Pertengahan pekan: proyek "${focusNode.title}" terus berjalan. Kamu dapat menyetel ulang pajak, subsidi, atau melakukan lobi RUU di tab Ideologi bila dukungan politik berubah.`;
      } else {
        dayNarrative = `Belum ada Focus Tree berjalan! Di tengah ${climate.label.toLowerCase()}, menentukan prioritas pembangunan & penyetelan kebijakan hari ini akan mengarahkan narasi minggu depan.`;
      }
      break;
    case 4:
      if (worstProv.unrest >= 45) {
        dayNarrative = `Situasi lapangan di ${worstProv.name} memanas (Unrest ${worstProv.unrest}%) dipicu isu ${climate.label.toLowerCase()}. Turun sidak langsung atau amankan dukungan lewat lobi elit hari ini.`;
      } else if (variant === 1) {
        dayNarrative = `Kamis turun lapangan di ${sLabelScope(state, homeProv)}: warga menanti kehadiran pemimpin melihat langsung dampak kebijakan subsidi (${sLabelSubsidy(state.economy.subsidyLevel)}).`;
      } else {
        dayNarrative = `Agenda Kamis di ${sLabelScope(state, homeProv)}: kondisi relatif terkendali; manfaatkan stamina (${state.president.stamina}/${state.president.maxStamina}) untuk memperkuat basis dukungan atau mengebut Focus Tree.`;
      }
      break;
    case 5:
      dayNarrative =
        variant === 0
          ? `Jumat menjelang Live Broadcast! Pengamat menyoroti ${climate.label.toLowerCase()} dan kebijakan ${state.economy.censorshipActive ? 'sensor media aktif' : `pajak ${state.economy.taxRate} & subsidi ${sLabelSubsidy(state.economy.subsidyLevel)}`}. Siapkan gaya pidato besok.`
          : `Redaksi media sudah menyusun daftar pertanyaan tajam soal inflasi ${sNum(state.economy.inflation)}% dan situasi ${worstProv.name}. Selaraskan gaya komunikasimu hari ini untuk bonus Approval besok.`;
      break;
    case 6:
      dayNarrative = `Kamera studio menyala! Jurnalis menguji sikapmu soal iklim ekonomi (${climate.label}) dan dampak nyata kebijakan yang sedang kamu jalankan.`;
      break;
    case 7:
      dayNarrative = `Minggu penutup sebelum rekap anggaran minggu ${state.week}. Dengan stres ${state.president.stress}% dan kesehatan ${state.president.health}%, pulihkan kondisi agar siap menghadapi dinamika baru pekan depan.`;
      break;
  }

  return { climate, policyTags, dayNarrative };
}

function sNum(n: number): string {
  return n.toFixed(1);
}

function sLabelSubsidy(sub: GameState['economy']['subsidyLevel']): string {
  return sub === 'generous' ? 'besar' : sub === 'minimal' ? 'minimal' : 'moderat';
}

function sLabelScope(state: GameState, homeProv: Province): string {
  return state.careerTier <= 2 ? homeProv.name : state.countryName;
}

export function generateDailyPulse(
  state: GameState,
  rng: SeededRNG
): {
  post?: { handle: string; text: string; sentiment: NetizenPost['sentiment']; likes: number };
  log?: { text: string; type: WeeklyLogEntry['type'] };
} {
  const climate = getEconomicClimate(state);
  const { worstProv } = getTargetProvinces(state);

  if (state.day === 2) {
    const logPool: Array<{ text: string; type: WeeklyLogEntry['type'] }> = [];
    if (climate.id === 'high_inflation' || climate.id === 'stagflation') {
      logPool.push({
        text: `Laporan Selasa: Harga pangan di ${worstProv.name} masih bergejolak (inflasi ${state.economy.inflation.toFixed(1)}%). Tim evaluasi opsi stabilisasi.`,
        type: 'warning',
      });
      logPool.push({
        text: `Pantauan Pasar Selasa: Pedagang di ${worstProv.name} mengeluhkan ongkos distribusi naik seiring inflasi ${state.economy.inflation.toFixed(1)}%.`,
        type: 'warning',
      });
    } else if (climate.id === 'boom' || climate.id === 'surplus') {
      logPool.push({
        text: `Laporan Selasa: Sentimen pasar positif terhadap pertumbuhan ${state.economy.gdpGrowth.toFixed(1)}% dan kas ${state.economy.treasury.toFixed(0)}M.`,
        type: 'success',
      });
      logPool.push({
        text: `Briefing Ekonomi: Ekspansi usaha di ${worstProv.name} menyerap tenaga kerja baru minggu ini.`,
        type: 'info',
      });
    } else {
      logPool.push({
        text: `Laporan Selasa: Koordinasi internal berjalan di tengah ${climate.label.toLowerCase()} (pajak ${state.economy.taxRate}, subsidi ${sLabelSubsidy(state.economy.subsidyLevel)}).`,
        type: 'info',
      });
    }
    return { log: rng.pick(logPool) };
  }

  if (state.day === 3) {
    const candidates: Array<{
      handle: string;
      text: string;
      sentiment: NetizenPost['sentiment'];
      likes: number;
    }> = [];

    if (state.economy.censorshipActive) {
      candidates.push({
        handle: '@suara_vpn',
        text: `Hari Rabu masih kena filter sosmed, tapi obrolan soal ${climate.label.toLowerCase()} tetap rame di grup tertutup!`,
        sentiment: 'negative',
        likes: 640 + state.week * 18,
      });
    }
    if (state.economy.taxRate === 'high') {
      candidates.push({
        handle: '@pengamat_fiskal',
        text: `Pajak tinggi mulai kerasa di pelaku usaha minggu ini—publik menunggu hasil nyatanya buat layanan warga.`,
        sentiment: 'satire',
        likes: 510 + state.week * 15,
      });
    }
    if (state.economy.subsidyLevel === 'minimal') {
      candidates.push({
        handle: '@warga_hemat',
        text: `Subsidi dipangkas tipis banget, ongkos & belanja mingguan makin kerasa naik di ${worstProv.name}!`,
        sentiment: 'negative',
        likes: 730 + state.week * 20,
      });
    }
    if (state.economy.subsidyLevel === 'generous') {
      candidates.push({
        handle: '@ibu_warung',
        text: `Program subsidi besar lumayan ngebantu belanja dapur minggu ini, asal jangan sampai salah sasaran ya!`,
        sentiment: 'positive',
        likes: 540 + state.week * 14,
      });
    }
    if (climate.id === 'boom' || climate.id === 'surplus') {
      candidates.push({
        handle: '@ekonomi_lokal',
        text: `Data ekonomi ${state.economy.gdpGrowth.toFixed(1)}% lumayan bikin pelaku UMKM di ${worstProv.name} optimistis minggu ini.`,
        sentiment: 'positive',
        likes: 590 + state.week * 15,
      });
    }
    candidates.push({
      handle: '@pantau_kebijakan',
      text: `Rabu evaluasi arah kebijakan: inflasi ${state.economy.inflation.toFixed(1)}%, kas ${state.economy.treasury.toFixed(0)}M, dan publik terus memantau gerak ${state.president.name}.`,
      sentiment: 'satire',
      likes: 420 + state.week * 12,
    });

    return { post: rng.pick(candidates) };
  }

  if (state.day === 4) {
    const text =
      worstProv.unrest >= 50
        ? `Info Lapangan Kamis: Aksi warga di ${worstProv.name} (Unrest ${worstProv.unrest}%) menuntut perhatian langsung pemerintah.`
        : `Agenda Lapangan Kamis: Aktivitas warga di ${worstProv.name} dipantau tim untuk mengukur efektivitas kebijakan pekan ini.`;
    return { log: { text, type: worstProv.unrest >= 50 ? 'warning' : 'info' } };
  }

  if (state.day === 5) {
    const teasers: Array<{ text: string; sentiment: NetizenPost['sentiment'] }> = [];
    if (worstProv.unrest >= 50) {
      teasers.push({
        text: `Menjelang wawancara besok, jurnalis menyiapkan pertanyaan tajam soal keresahan ${worstProv.name} (${worstProv.unrest}%)!`,
        sentiment: 'negative',
      });
    }
    if (state.economy.inflation >= 6.0) {
      teasers.push({
        text: `Redaksi media besok bakal menguliti soal inflasi ${state.economy.inflation.toFixed(1)}% dan kebijakan subsidi ${sLabelSubsidy(state.economy.subsidyLevel)}!`,
        sentiment: 'negative',
      });
    }
    if (state.economy.debt >= state.careerTier * 35) {
      teasers.push({
        text: `Panelis ekonomi besok kabarnya bakal mencecar isu utang ${state.economy.debt}M saat siaran langsung!`,
        sentiment: 'satire',
      });
    }
    teasers.push({
      text: `Netizen menanti siaran Sabtu besok untuk mendengar sikap ${state.president.name} soal ${climate.label.toLowerCase()}.`,
      sentiment: 'satire',
    });
    const chosen = rng.pick(teasers);
    return {
      post: {
        handle: '@redaksi_malam',
        text: chosen.text,
        sentiment: chosen.sentiment,
        likes: 680 + state.week * 22,
      },
    };
  }

  return {};
}
