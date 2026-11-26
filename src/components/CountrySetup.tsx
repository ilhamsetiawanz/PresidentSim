import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Dices,
  Flag,
  Flame,
  MapPin,
  Play,
  RefreshCw,
  Shield,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  BACKGROUND_META,
  CAREER_TIER_META,
  HAIR_COLORS,
  IDEOLOGY_META,
  SCENARIO_META,
  SKIN_TONES,
  SUIT_COLORS,
  TIE_COLORS,
} from '../core/data';
import { loadHallOfFame } from '../core/hallOfFame';
import { generateProceduralMap } from '../core/mapGen';
import { getAgeModifiers } from '../core/simulation';
import type {
  AvatarConfig,
  BackgroundOrigin,
  CabinetSizeOption,
  CareerTier,
  CountrySetupInput,
  FlagConfig,
  IdeologyId,
  StartingScenario,
} from '../core/types';
import { AvatarPreview } from './AvatarPreview';
import { ProceduralMapView } from './ProceduralMapView';

interface CountrySetupProps {
  hasSavedGame: boolean;
  onResumeSaved: () => void;
  onStartNew: (input: CountrySetupInput) => void;
}

const HAIR_STYLES: Array<{ id: AvatarConfig['hairStyle']; label: string }> = [
  { id: 'neat', label: 'Rapi' },
  { id: 'parted', label: 'Belah' },
  { id: 'curly', label: 'Ikal' },
  { id: 'bob', label: 'Panjang' },
  { id: 'bald', label: 'Plontos' },
];

export const CountrySetup: React.FC<CountrySetupProps> = ({
  hasSavedGame,
  onResumeSaved,
  onStartNew,
}) => {
  const [countryName, setCountryName] = useState('Republik Nusantara Baru');
  const [presidentName, setPresidentName] = useState('Arya Wijaya');
  const [startingTier, setStartingTier] = useState<CareerTier>(1);
  const [background, setBackground] = useState<BackgroundOrigin>('activist');
  const [scenario, setScenario] = useState<StartingScenario>('normal');
  const [startingAge, setStartingAge] = useState<number>(26);
  const [startingYear, setStartingYear] = useState<number>(2026);
  const [cabinetSize, setCabinetSize] = useState<CabinetSizeOption>(6);
  const [startingIdeology, setStartingIdeology] = useState<IdeologyId>('reformist');
  const [mapSeed, setMapSeed] = useState<number>(() => Math.floor(10000 + Math.random() * 89999));
  const [startingProvinceIndex, setStartingProvinceIndex] = useState<number>(0);
  const [showHof, setShowHof] = useState<boolean>(false);

  const [avatar, setAvatar] = useState<AvatarConfig>({
    skinTone: SKIN_TONES[1],
    hairStyle: 'neat',
    hairColor: HAIR_COLORS[0],
    suitColor: SUIT_COLORS[0],
    tieColor: TIE_COLORS[0],
    glasses: false,
  });

  const [flag, setFlag] = useState<FlagConfig>({
    primaryColor: '#dc2626',
    secondaryColor: '#f8fafc',
    emblem: 'star',
  });

  const previewMap = useMemo(() => generateProceduralMap(mapSeed, 7), [mapSeed]);
  const selectedProv = previewMap.provinces[startingProvinceIndex] ?? previewMap.provinces[0];
  const ageMods = getAgeModifiers(startingAge);
  const hofEntries = useMemo(() => loadHallOfFame(), []);

  const handleBackgroundPick = (bg: BackgroundOrigin) => {
    setBackground(bg);
    setStartingAge(BACKGROUND_META[bg].defaultAge);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartNew({
      countryName,
      presidentName,
      startingAge,
      startingYear,
      background,
      scenario,
      startingTier,
      startingProvinceIndex,
      avatar,
      flag,
      cabinetSize,
      startingIdeology,
      mapSeed,
    });
  };

  return (
    <div className="min-h-full bg-slate-950 px-3 py-5 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-0.5 text-xs font-medium text-amber-300">
              Career Edition · Dari Kades Hingga Presiden · PWA
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              President Sim: Republik Fiktif
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Pilih mulai dari jenjang terendah atau langsung ke kursi kepresidenan: tentukan asal wilayah, usia, latar belakang, kabinet, skenario krisis, dan ideologimu!
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowHof((v) => !v)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
            >
              <Trophy className="h-4 w-4" /> Hall of Fame ({hofEntries.length})
            </button>
            {hasSavedGame && (
              <button
                type="button"
                onClick={onResumeSaved}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
              >
                <Play className="h-4 w-4" /> Lanjutkan Save Terakhir
              </button>
            )}
          </div>
        </header>

        {/* Hall of Fame Archive */}
        {showHof && (
          <section className="rounded-2xl border border-amber-500/40 bg-slate-900/90 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-amber-300">
                <Trophy className="h-4 w-4" /> Hall of Fame — Arsip Mantan Pemimpin
              </h2>
              <button
                type="button"
                onClick={() => setShowHof(false)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Tutup
              </button>
            </div>
            {hofEntries.length === 0 ? (
              <p className="text-xs text-slate-400">
                Belum ada arsip pemimpin. Selesaikan satu perjalanan karir (menang/kalah pemilu, pensiun, atau terguling) untuk mencatat sejarah di sini!
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {hofEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-100">{entry.presidentName}</span>
                      <span className="font-mono text-[10px] text-amber-300">Seed #{entry.seed}</span>
                    </div>
                    <div className="text-[11px] font-semibold text-amber-400">&ldquo;{entry.epithet}&rdquo;</div>
                    <div className="text-[11px] text-slate-400">
                      {entry.countryName} · {CAREER_TIER_META[entry.highestTier].title}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {entry.yearsServed} thn ({entry.weeksSurvived} mgg) · Usia {entry.finalAge} thn · {entry.endTitle}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <form onSubmit={handleSubmit} className="grid gap-5 lg:grid-cols-12">
          {/* Left Column */}
          <div className="space-y-5 lg:col-span-7">
            {/* Identity, Age, Year & Avatar */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 space-y-4">
              <h2 className="flex items-center gap-2 text-base font-semibold text-amber-300">
                <Flag className="h-4 w-4" /> Identitas Politisi, Usia & Negara
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs text-slate-300">
                  Nama Negara Fiktif
                  <input
                    type="text"
                    required
                    maxLength={36}
                    value={countryName}
                    onChange={(e) => setCountryName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                  />
                </label>
                <label className="block text-xs text-slate-300">
                  Nama Karaktermu
                  <input
                    type="text"
                    required
                    maxLength={28}
                    value={presidentName}
                    onChange={(e) => setPresidentName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
                <div className="sm:col-span-2">
                  <div className="flex justify-between">
                    <span className="text-slate-300">Usia Awal: <strong className="text-amber-300">{startingAge} tahun</strong></span>
                    <span className="text-sky-300">{ageMods.label} (Max Stam {ageMods.maxStamina})</span>
                  </div>
                  <input
                    type="range"
                    min={24}
                    max={65}
                    value={startingAge}
                    onChange={(e) => setStartingAge(Number(e.target.value))}
                    className="mt-2 w-full accent-amber-400"
                  />
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    Usia bertambah tiap 52 minggu. Usia muda lebih viral & berstamina; usia senior lebih disegani elit tapi cepat lelah.
                  </div>
                </div>
                <label className="block text-slate-300">
                  Tahun Mulai
                  <input
                    type="number"
                    min={1990}
                    max={2100}
                    value={startingYear}
                    onChange={(e) => setStartingYear(Number(e.target.value) || 2026)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-sm text-slate-100"
                  />
                </label>
              </div>

              {/* Avatar Customizer */}
              <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:flex-row sm:items-center">
                <div className="flex flex-col items-center gap-2">
                  <AvatarPreview avatar={avatar} age={startingAge} size={84} />
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <span>Bendera:</span>
                    <input
                      type="color"
                      aria-label="Warna utama bendera"
                      value={flag.primaryColor}
                      onChange={(e) => setFlag({ ...flag, primaryColor: e.target.value })}
                      className="h-5 w-6 cursor-pointer rounded bg-transparent"
                    />
                    <input
                      type="color"
                      aria-label="Warna kedua bendera"
                      value={flag.secondaryColor}
                      onChange={(e) => setFlag({ ...flag, secondaryColor: e.target.value })}
                      className="h-5 w-6 cursor-pointer rounded bg-transparent"
                    />
                  </div>
                </div>

                <div className="flex-1 space-y-2.5 text-xs">
                  <div>
                    <span className="text-slate-400">Gaya Rambut:</span>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {HAIR_STYLES.map((hs) => (
                        <button
                          key={hs.id}
                          type="button"
                          onClick={() => setAvatar({ ...avatar, hairStyle: hs.id })}
                          className={`rounded-md px-2.5 py-1 border ${
                            avatar.hairStyle === hs.id
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-slate-700 bg-slate-900 text-slate-300'
                          }`}
                        >
                          {hs.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setAvatar({ ...avatar, glasses: !avatar.glasses })}
                        className={`rounded-md px-2.5 py-1 border ${
                          avatar.glasses
                            ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                            : 'border-slate-700 bg-slate-900 text-slate-300'
                        }`}
                      >
                        Kacamata
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      { label: 'Kulit', list: SKIN_TONES, key: 'skinTone' as const },
                      { label: 'Rambut', list: HAIR_COLORS, key: 'hairColor' as const },
                      { label: 'Jas', list: SUIT_COLORS, key: 'suitColor' as const },
                      { label: 'Dasi', list: TIE_COLORS, key: 'tieColor' as const },
                    ].map((group) => (
                      <div key={group.key}>
                        <span className="text-[11px] text-slate-400">{group.label}</span>
                        <div className="mt-1 flex gap-1">
                          {group.list.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setAvatar({ ...avatar, [group.key]: c })}
                              className={`h-5 w-5 rounded border ${
                                avatar[group.key] === c ? 'border-white scale-110' : 'border-slate-700'
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Starting Career Tier */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-base font-semibold text-amber-300">
                <Briefcase className="h-4 w-4" /> Pilih Jenjang Mulai Karir
              </h2>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {([1, 2, 3, 4] as CareerTier[]).map((tier) => {
                  const meta = CAREER_TIER_META[tier];
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setStartingTier(tier)}
                      className={`rounded-xl border p-3 text-left transition ${
                        startingTier === tier
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-slate-100">
                          Tier {tier}: {meta.title}
                        </span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                          {tier === 4 ? `${cabinetSize} Kursi` : `${meta.defaultSeats} Staf`}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">{meta.description}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Starting Scenario & Origin Background */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 space-y-4">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold text-amber-300">
                  <Flame className="h-4 w-4" /> Skenario Kondisi Awal Negara
                </h2>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                  {(Object.keys(SCENARIO_META) as StartingScenario[]).map((sc) => {
                    const m = SCENARIO_META[sc];
                    return (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setScenario(sc)}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          scenario === sc
                            ? 'border-rose-400 bg-rose-500/15'
                            : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-slate-100">{m.label}</span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-amber-300">
                            {m.badge}
                          </span>
                        </div>
                        <p className="mt-1 text-[10px] text-slate-400 leading-snug">{m.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold text-amber-300">
                  <UserCheck className="h-4 w-4" /> Latar Belakang & Pengalaman
                </h2>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                  {(Object.keys(BACKGROUND_META) as BackgroundOrigin[]).map((bg) => {
                    const meta = BACKGROUND_META[bg];
                    return (
                      <button
                        key={bg}
                        type="button"
                        onClick={() => handleBackgroundPick(bg)}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          background === bg
                            ? 'border-sky-400 bg-sky-500/15'
                            : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-100">{meta.label}</div>
                        <p className="mt-1 text-[10px] text-slate-400 leading-snug">{meta.summary}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Cabinet Size & Starting Ideology */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 space-y-4">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold text-amber-300">
                  <Users className="h-4 w-4" /> Formasi Kursi Kabinet Nasional (Saat Jadi Presiden)
                </h2>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                  {([4, 6, 8] as CabinetSizeOption[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setCabinetSize(sz)}
                      className={`rounded-xl border p-2.5 text-left text-xs transition ${
                        cabinetSize === sz
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                      }`}
                    >
                      <div className="font-bold text-slate-100">{sz} Kursi Menteri</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {sz === 4 ? 'Hemat & lincah' : sz === 6 ? 'Seimbang' : 'Koalisi besar'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold text-amber-300">
                  <Shield className="h-4 w-4" /> Ideologi Awal
                </h2>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {(Object.keys(IDEOLOGY_META) as IdeologyId[]).map((id) => {
                    const meta = IDEOLOGY_META[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setStartingIdeology(id)}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          startingIdeology === id
                            ? 'border-amber-400 bg-slate-900 ring-1 ring-amber-400/40'
                            : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-100">{meta.label}</span>
                          <span className={`rounded border px-1.5 py-0.5 text-[10px] ${meta.badgeBg}`}>
                            {meta.short}
                          </span>
                        </div>
                        <p className="mt-1 text-[10px] text-slate-400">{meta.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Procedural Map & Starting Province Picker */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-5">
            <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-amber-300">Peta & Provinsi Asal</h2>
                  <p className="text-xs text-slate-400">Klik wilayah di peta untuk memilih tempat kamu mulai menjabat</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMapSeed(Math.floor(10000 + Math.random() * 89999))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-400"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Acak Peta
                </button>
              </div>

              <ProceduralMapView
                map={previewMap}
                selectedProvinceId={selectedProv.id}
                homeProvinceId={selectedProv.id}
                onSelectProvince={(id) => {
                  const idx = previewMap.provinces.findIndex((p) => p.id === id);
                  if (idx >= 0) setStartingProvinceIndex(idx);
                }}
                compact
              />

              <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-3 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-sky-300">
                  <MapPin className="h-3.5 w-3.5" /> Wilayah Mulai: {selectedProv.name} ({selectedProv.role})
                </div>
                <div className="mt-1 text-[11px] text-slate-300">
                  GDP Awal: +{selectedProv.gdpOutput} · Dukungan Awal: {selectedProv.support}% · Unrest: {selectedProv.unrest}%
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {previewMap.provinces.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setStartingProvinceIndex(idx)}
                    className={`rounded-lg border px-2 py-1.5 text-left text-[11px] ${
                      idx === startingProvinceIndex
                        ? 'border-sky-400 bg-sky-500/15 text-sky-200 font-semibold'
                        : 'border-slate-800 bg-slate-950 text-slate-400'
                    }`}
                  >
                    {p.name} ({p.role})
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Dices className="h-4 w-4 text-slate-400" />
                <input
                  type="number"
                  aria-label="Seed peta prosedural"
                  value={mapSeed}
                  onChange={(e) => setMapSeed(Number(e.target.value) || 1)}
                  className="w-28 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-200"
                />
                <span className="text-xs text-slate-400">Seed</span>
                <button
                  type="button"
                  onClick={() => setMapSeed(20260)}
                  className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-amber-300 hover:border-amber-400"
                >
                  Tantangan #20260
                </button>
                <button
                  type="button"
                  onClick={() => setMapSeed(88811)}
                  className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-sky-300 hover:border-sky-400"
                >
                  Tantangan #88811
                </button>
              </div>
            </section>

            <button
              type="submit"
              className="w-full rounded-2xl bg-amber-500 px-6 py-4 text-base font-bold text-slate-950 shadow-xl shadow-amber-500/20 transition hover:bg-amber-400 active:scale-[0.99]"
            >
              Mulai Karir Politik sebagai {CAREER_TIER_META[startingTier].title} →
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
