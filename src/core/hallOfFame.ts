import type { CareerTier, GameState, IdeologyId, OverthrowReason } from './types';

export interface HallOfFameEntry {
  id: string;
  countryName: string;
  presidentName: string;
  epithet: string;
  highestTier: CareerTier;
  yearsServed: number;
  weeksSurvived: number;
  finalAge: number;
  ideology: IdeologyId;
  endReason: OverthrowReason;
  endTitle: string;
  seed: number;
  yearEnded: number;
}

const HOF_KEY = 'president_sim_hof_v1';

export function loadHallOfFame(storage: Storage = window.localStorage): HallOfFameEntry[] {
  try {
    const raw = storage.getItem(HOF_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordHallOfFameEntry(
  state: GameState,
  storage: Storage = window.localStorage
): HallOfFameEntry[] {
  if (!state.gameOver) return loadHallOfFame(storage);
  const go = state.gameOver;
  const entryId = `${state.seed}-${state.president.name}-${state.week}-${state.currentYear}`;
  const existing = loadHallOfFame(storage);
  if (existing.some((e) => e.id === entryId)) {
    return existing;
  }

  const next: HallOfFameEntry = {
    id: entryId,
    countryName: state.countryName,
    presidentName: state.president.name,
    epithet: go.epithet,
    highestTier: go.highestTier,
    yearsServed: go.yearsServed,
    weeksSurvived: go.weeksSurvived,
    finalAge: go.finalAge,
    ideology: state.ideology,
    endReason: go.reason,
    endTitle: go.title,
    seed: state.seed,
    yearEnded: state.currentYear,
  };

  const updated = [next, ...existing].slice(0, 20);
  try {
    storage.setItem(HOF_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
  return updated;
}
