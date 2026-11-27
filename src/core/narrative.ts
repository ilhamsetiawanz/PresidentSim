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
    ]);
  }
  if (tier <= 3) {
    return rng.pick([
      { outlet: 'TV Daerah Prime Time', reporter: 'Raka Pratama (Jurnalis)' },
      { outlet: 'Podcast Politik Regional', reporter: 'Dina Maharani (Host)' },
      { outlet: 'Forum Redaksi Kota', reporter: 'Hendra Wijaya (Pemred)' },
    ]);
  }
  if (state.economy.censorshipActive) {
    return rng.pick([
      { outlet: 'Siaran Resmi Kenegaraan', reporter: 'Anchor Resmi (Dengan Live Chat Publik)' },
      { outlet: 'Konferensi Pers Istana', reporter: 'Nadia Kusuma (Koresponden)' },
    ]);
  }
  if (category === 'economy') {
    return rng.pick([
      { outlet: 'TV Bisnis & Ekonomi', reporter: 'Kevin Tanoto (Analis Pasar)' },
      { outlet: 'Forum Ekonomi Nasional', reporter: 'Raka Pratama (Jurnalis Ekonomi)' },
    ]);
  }
  return rng.pick([
    { outlet: 'TV Nasional "Mata Publik"', reporter: 'Raka Pratama (Presenter)' },
    { outlet: 'PodCast Nusantara Live', reporter: 'Dina Maharani (Host Podcast)' },
    { outlet: 'Debat Redaksi Malam', reporter: 'Nadia Kusuma (Jurnalis Investigasi)' },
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
];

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

  let dayNarrative = '';
  switch (state.day) {
    case 1:
      dayNarrative = `Memasuki Minggu ${state.week} di iklim ${climate.label.toLowerCase()}. Prioritas Senin: tanggapi laporan strategis di Inbox sesuai arah kebijakan pajak (${state.economy.taxRate}) dan subsidi (${sLabelSubsidy(state.economy.subsidyLevel)}).`;
      break;
    case 2:
      dayNarrative =
        vacantCount > 0
          ? `Di tengah ${climate.label.toLowerCase()}, ada ${vacantCount} kursi tim kosong yang memangkas efektivitas kerja. Segera isi atau lakukan rapat evaluasi sebelum tekanan meningkat.`
          : `Rapat Selasa meninjau daya tahan tim menghadapi ${climate.label.toLowerCase()} (inflasi ${sNum(state.economy.inflation)}%, kas ${state.economy.treasury.toFixed(0)}M). Cek loyalitas & moral agar tidak muncul pembelotan.`;
      break;
    case 3:
      dayNarrative = focusNode
        ? `Rabu fokus mengawal "${focusNode.title}" (${state.activeFocus?.progressWeeks}/${state.activeFocus?.totalWeeks} mgg). Evaluasi apakah tarif pajak (${state.economy.taxRate}) dan subsidi (${sLabelSubsidy(state.economy.subsidyLevel)}) sudah selaras dengan iklim ${climate.label.toLowerCase()}.`
        : `Belum ada Focus Tree berjalan! Di tengah ${climate.label.toLowerCase()}, menentukan prioritas pembangunan & penyetelan pajak/subsidi hari ini akan membentuk arah narasi minggu depan.`;
      break;
    case 4:
      dayNarrative =
        worstProv.unrest >= 45
          ? `Situasi lapangan di ${worstProv.name} memanas (Unrest ${worstProv.unrest}%) dipicu isu ${climate.label.toLowerCase()}. Turun sidak langsung atau amankan dukungan lewat lobi elit hari ini.`
          : `Agenda Kamis di ${sLabelScope(state, homeProv)}: wilayah relatif kondusif, manfaatkan stamina (${state.president.stamina}/${state.president.maxStamina}) untuk memperkuat basis dukungan atau mengebut Focus Tree.`;
      break;
    case 5:
      dayNarrative = `Jumat menjelang Live Broadcast! Publik dan pengamat sedang menyoroti ${climate.label.toLowerCase()} serta kebijakan ${state.economy.censorshipActive ? 'sensor media aktif' : `pajak ${state.economy.taxRate} & subsidi ${sLabelSubsidy(state.economy.subsidyLevel)}`}. Siapkan gaya komunikasi terbaik untuk wawancara besok.`;
      break;
    case 6:
      dayNarrative = `Kamera studio menyala! Pertanyaan jurnalis hari ini menyoroti langsung iklim ekonomi (${climate.label}) dan kebijakan yang sedang kamu jalankan.`;
      break;
    case 7:
      dayNarrative = `Minggu penutup sebelum rekap APBN & putaran minggu berikutnya. Dengan stres ${state.president.stress}% dan kesehatan ${state.president.health}%, pulihkan kondisi agar siap menghadapi dinamika minggu ${state.week + 1}.`;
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
    const text =
      climate.id === 'high_inflation' || climate.id === 'stagflation'
        ? `Laporan Selasa: Harga pangan di ${worstProv.name} masih bergejolak (inflasi ${state.economy.inflation.toFixed(1)}%). Tim evaluasi opsi stabilisasi.`
        : climate.id === 'boom' || climate.id === 'surplus'
        ? `Laporan Selasa: Sentimen pasar positif terhadap pertumbuhan ${state.economy.gdpGrowth.toFixed(1)}% dan kas ${state.economy.treasury.toFixed(0)}M.`
        : `Laporan Selasa: Koordinasi internal berjalan di tengah ${climate.label.toLowerCase()} (pajak ${state.economy.taxRate}, subsidi ${sLabelSubsidy(state.economy.subsidyLevel)}).`;
    return { log: { text, type: climate.id === 'stagflation' ? 'warning' : 'info' } };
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
    } else if (state.economy.subsidyLevel === 'minimal') {
      candidates.push({
        handle: '@warga_hemat',
        text: `Subsidi dipangkas tipis banget, ongkos & belanja mingguan makin kerasa naik di ${worstProv.name}!`,
        sentiment: 'negative',
        likes: 730 + state.week * 20,
      });
    } else if (climate.id === 'boom' || climate.id === 'surplus') {
      candidates.push({
        handle: '@ekonomi_lokal',
        text: `Data ekonomi ${state.economy.gdpGrowth.toFixed(1)}% lumayan bikin pelaku UMKM di ${worstProv.name} optimistis minggu ini.`,
        sentiment: 'positive',
        likes: 590 + state.week * 15,
      });
    } else {
      candidates.push({
        handle: '@pantau_kebijakan',
        text: `Rabu evaluasi arah kebijakan: dengan inflasi ${state.economy.inflation.toFixed(1)}% & kas ${state.economy.treasury.toFixed(0)}M, langkah apa yang bakal diambil?`,
        sentiment: 'satire',
        likes: 420 + state.week * 12,
      });
    }

    return { post: rng.pick(candidates) };
  }

  if (state.day === 5) {
    const teaser =
      worstProv.unrest >= 50
        ? `Menjelang wawancara besok, jurnalis menyiapkan pertanyaan tajam soal keresahan ${worstProv.name} (${worstProv.unrest}%)!`
        : state.economy.inflation >= 6.0
        ? `Redaksi media besok bakal menguliti soal inflasi ${state.economy.inflation.toFixed(1)}% dan kebijakan subsidi ${sLabelSubsidy(state.economy.subsidyLevel)}!`
        : `Netizen menanti siaran Sabtu besok untuk mendengar sikap ${state.president.name} soal ${climate.label.toLowerCase()}.`;
    return {
      post: {
        handle: '@redaksi_malam',
        text: teaser,
        sentiment: worstProv.unrest >= 50 || state.economy.inflation >= 6.0 ? 'negative' : 'satire',
        likes: 680 + state.week * 22,
      },
    };
  }

  return {};
}
