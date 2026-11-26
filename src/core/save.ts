import type { GameState } from './types';

export const SAVE_VERSION = 4;
const PRIMARY_KEY = 'president_sim_save_v1';
const BACKUP_KEY = 'president_sim_save_v1_bak';

export type SaveMigration = (data: Record<string, unknown>) => Record<string, unknown>;

const MIGRATIONS: Record<number, SaveMigration> = {
  1: (d) => {
    const pres = (d.president ?? {}) as Record<string, unknown>;
    const econ = (d.economy ?? {}) as Record<string, unknown>;
    const map = (d.map ?? {}) as Record<string, unknown>;
    const provs: Array<Record<string, unknown>> = Array.isArray(map.provinces)
      ? (map.provinces as Array<Record<string, unknown>>).map((p) => ({
          ...p,
          infrastructureLevel: typeof p.infrastructureLevel === 'number' ? p.infrastructureLevel : 1,
          projectsBuilt: Array.isArray(p.projectsBuilt) ? p.projectsBuilt : [],
        }))
      : [];
    const week = typeof d.week === 'number' ? d.week : 1;

    return {
      ...d,
      weekOfYear: ((week - 1) % 52) + 1,
      currentYear: 2026 + Math.floor((week - 1) / 52),
      totalYearsServed: Math.floor((week - 1) / 52),
      tenureInCurrentTier: Math.floor((week - 1) / 52),
      careerTier: 4,
      homeProvinceId: typeof provs[0]?.id === 'string' ? provs[0].id : 'prov-0',
      geopolitics: { west: 55, east: 50, regional: 60 },
      president: {
        ...pres,
        age: 42 + Math.floor((week - 1) / 52),
        startingAge: 42,
        background: 'party_cadre',
        maxStamina: 100,
        health: 95,
        politicalCapital: 35,
        skills: { leadership: 12, rhetoric: 12, economics: 11, intrigue: 11 },
        officeTier: pres.officeTier ?? 4,
      },
      economy: {
        ...econ,
        debt: 0,
        interestRate: 5.0,
      },
      map: { ...map, provinces: provs },
      careerHistory: [
        {
          tier: 4,
          roleTitle: 'Presiden Republik',
          jurisdictionName: String(d.countryName ?? 'Republik'),
          startYear: 2026,
          endYear: null,
          outcome: 'active',
        },
      ],
    };
  },
  2: (d) => {
    const pres = (d.president ?? {}) as Record<string, unknown>;
    const econ = (d.economy ?? {}) as Record<string, unknown>;
    const week = typeof d.week === 'number' ? d.week : 1;
    return {
      ...d,
      weeklyClipCreated: false,
      buzzerOpsActive: false,
      buzzerExposureCount: 0,
      parliamentParties: [
        { id: 'p-ref', name: 'Partai Reformasi Sipil', shortName: 'PRS', color: '#38bdf8', seats: 28, ideology: 'reformist', inCoalition: true, relation: 68 },
        { id: 'p-nas', name: 'Barisan Nasionalis', shortName: 'BN', color: '#f43f5e', seats: 24, ideology: 'authoritarian', inCoalition: false, relation: 45 },
        { id: 'p-bur', name: 'Partai Buruh & Tani', shortName: 'PBT', color: '#ef4444', seats: 20, ideology: 'socialist', inCoalition: true, relation: 60 },
        { id: 'p-tek', name: 'Aliansi Teknokrat', shortName: 'AT', color: '#10b981', seats: 16, ideology: 'technocrat', inCoalition: true, relation: 62 },
        { id: 'p-ind', name: 'Fraksi Independen', shortName: 'IND', color: '#a855f7', seats: 12, ideology: 'reformist', inCoalition: false, relation: 50 },
      ],
      historySnapshots: [
        {
          week,
          approval: typeof pres.approval === 'number' ? pres.approval : 55,
          treasury: typeof econ.treasury === 'number' ? econ.treasury : 80,
          inflation: typeof econ.inflation === 'number' ? econ.inflation : 3.4,
          unrest: 20,
          debt: typeof econ.debt === 'number' ? econ.debt : 0,
        },
      ],
    };
  },
  3: (d) => {
    const pres = (d.president ?? {}) as Record<string, unknown>;
    return {
      ...d,
      scenario: 'normal',
      diplomacyDoneThisWeek: false,
      investigationHeat: 10,
      termLimitRemoved: false,
      enactedBillIds: [],
      lastBillVote: null,
      president: {
        ...pres,
        personalWealth: typeof pres.personalWealth === 'number' ? pres.personalWealth : 18,
        lifestyleLevel: typeof pres.lifestyleLevel === 'number' ? pres.lifestyleLevel : 1,
        dynastyCount: typeof pres.dynastyCount === 'number' ? pres.dynastyCount : 0,
      },
    };
  },
};

function isValidStateShape(obj: unknown): obj is GameState {
  if (!obj || typeof obj !== 'object') return false;
  const d = obj as Record<string, unknown>;
  return (
    typeof d.version === 'number' &&
    typeof d.countryName === 'string' &&
    typeof d.week === 'number' &&
    typeof d.day === 'number' &&
    typeof d.careerTier === 'number' &&
    Boolean(d.president) &&
    Boolean(d.map) &&
    Array.isArray(d.cabinet) &&
    Array.isArray(d.parliamentParties)
  );
}

export function migrateAndValidateSave(raw: unknown): GameState {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format file save tidak valid.');
  }
  let data: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  let version = typeof data.version === 'number' ? Math.floor(data.version) : 1;

  if (version > SAVE_VERSION) {
    throw new Error(`Save berasal dari versi lebih baru (v${version} > v${SAVE_VERSION}).`);
  }

  while (version < SAVE_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) {
      throw new Error(`Migrasi save dari v${version} tidak tersedia.`);
    }
    data = migrate(data);
    version += 1;
    data.version = version;
  }

  if (!isValidStateShape(data)) {
    throw new Error('Data save rusak atau tidak lengkap.');
  }

  return data;
}

export function saveGameToStorage(state: GameState, storage: Storage = window.localStorage): boolean {
  try {
    const payload = JSON.stringify({ ...state, version: SAVE_VERSION });
    const existing = storage.getItem(PRIMARY_KEY);
    if (existing) {
      storage.setItem(BACKUP_KEY, existing);
    }
    storage.setItem(PRIMARY_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function loadGameFromStorage(storage: Storage = window.localStorage): {
  state: GameState | null;
  recoveredFromBackup: boolean;
} {
  for (const [idx, key] of [PRIMARY_KEY, BACKUP_KEY].entries()) {
    const rawStr = storage.getItem(key);
    if (!rawStr) continue;
    try {
      const parsed = JSON.parse(rawStr);
      const state = migrateAndValidateSave(parsed);
      return { state, recoveredFromBackup: idx === 1 };
    } catch {
      // Try backup next
    }
  }
  return { state: null, recoveredFromBackup: false };
}

export function clearSavedGame(storage: Storage = window.localStorage): void {
  storage.removeItem(PRIMARY_KEY);
  storage.removeItem(BACKUP_KEY);
}

export function exportSaveJson(state: GameState): string {
  return JSON.stringify({ ...state, version: SAVE_VERSION }, null, 2);
}

export function importSaveJson(jsonText: string): GameState {
  const parsed = JSON.parse(jsonText);
  return migrateAndValidateSave(parsed);
}
