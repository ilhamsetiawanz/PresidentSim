import { describe, expect, it } from 'vitest';
import {
  advanceDay,
  answerBroadcastOption,
  answerDebateRound,
  appointRelativeToCabinet,
  buildProvinceProject,
  canAdvanceDay,
  createNewGame,
  createShortClip,
  deployBuzzerOperation,
  enactPolicyChange,
  evaluateTriggers,
  fastForwardToDecision,
  flexLifestyleOnSosmed,
  getAgeModifiers,
  getCoalitionSeats,
  getPromotionStatus,
  getStaffBriefing,
  lobbyParliamentParty,
  performDiplomacyAction,
  performSundayRecovery,
  proposeAndVoteBill,
  repayDebt,
  resolveElectionChoice,
  resolveInboxChoice,
  startFocusNode,
  startPromotionCampaign,
  takeLoan,
  upgradeLifestyle,
} from '../src/core/simulation';
import {
  loadHallOfFame,
  recordHallOfFameEntry,
} from '../src/core/hallOfFame';
import {
  loadGameFromStorage,
  migrateAndValidateSave,
  SAVE_VERSION,
  saveGameToStorage,
} from '../src/core/save';
import type { CountrySetupInput } from '../src/core/types';

function makeSetup(overrides: Partial<CountrySetupInput> = {}): CountrySetupInput {
  return {
    countryName: 'Republik Uji',
    presidentName: 'Arya Tes',
    startingAge: 28,
    startingYear: 2026,
    background: 'activist',
    scenario: 'normal',
    startingTier: 4,
    startingProvinceIndex: 0,
    avatar: {
      skinTone: '#e5b88f',
      hairStyle: 'neat',
      hairColor: '#111827',
      suitColor: '#1e3a8a',
      tieColor: '#ef4444',
      glasses: false,
    },
    flag: {
      primaryColor: '#dc2626',
      secondaryColor: '#f8fafc',
      emblem: 'star',
    },
    cabinetSize: 6,
    startingIdeology: 'reformist',
    mapSeed: 12345,
    ...overrides,
  };
}

describe('President Sim simulation engine', () => {
  it('supports starting from Tier 1 (Kades) or Tier 4 (Presiden) with chosen seats and province', () => {
    const t1 = createNewGame(
      makeSetup({ startingTier: 1, startingProvinceIndex: 3, background: 'activist', startingAge: 26 })
    );
    expect(t1.careerTier).toBe(1);
    expect(t1.cabinet).toHaveLength(2);
    expect(t1.homeProvinceId).toBe(t1.map.provinces[3].id);
    expect(t1.president.maxStamina).toBe(110);

    const g4 = createNewGame(makeSetup({ cabinetSize: 4, startingIdeology: 'authoritarian' }));
    expect(g4.cabinet).toHaveLength(4);
    expect(g4.ideology).toBe('authoritarian');

    const g8 = createNewGame(makeSetup({ cabinetSize: 8, startingIdeology: 'socialist' }));
    expect(g8.cabinet).toHaveLength(8);
    expect(g8.ideology).toBe('socialist');
  });

  it('completes a full Monday-to-Sunday cycle and advances a 1-week focus node', () => {
    let state = createNewGame(makeSetup());
    expect(canAdvanceDay(state).ok).toBe(false);
    const firstMsg = state.inbox[0];
    state = resolveInboxChoice(state, firstMsg.id, firstMsg.choices[0].id);
    expect(canAdvanceDay(state).ok).toBe(true);

    state = startFocusNode(state, 'pol-mandate');
    expect(state.activeFocus?.nodeId).toBe('pol-mandate');

    for (let d = 1; d <= 5; d++) {
      state = advanceDay(state);
    }
    expect(state.day).toBe(6);
    expect(state.broadcast).not.toBeNull();
    expect(canAdvanceDay(state).ok).toBe(false);

    while (state.broadcast && !state.broadcast.completed) {
      const q = state.broadcast.questions[state.broadcast.currentIndex];
      state = answerBroadcastOption(state, q.options[0].id);
    }
    expect(canAdvanceDay(state).ok).toBe(true);

    state = advanceDay(state);
    expect(state.day).toBe(7);
    state = performSundayRecovery(state, 'family');

    state = advanceDay(state);
    expect(state.week).toBe(2);
    expect(state.day).toBe(1);
    expect(state.completedFocusIds).toContain('pol-mandate');
    expect(state.activeFocus).toBeNull();
    expect(state.historySnapshots).toHaveLength(2);
  });

  it('ages character & ministers every 52 weeks and updates tenure/year', () => {
    let state = createNewGame(makeSetup({ startingTier: 1, startingAge: 34, startingYear: 2026 }));
    // Simulate 52 full weeks cleanly until Week 53 (start of Year 2027)
    for (let guard = 0; guard < 65 && state.week < 53; guard++) {
      if (state.election && !state.election.resolved) {
        state = resolveElectionChoice(state, 'accept');
      }
      if (state.gameOver) break;

      if (state.day === 1) {
        for (const msg of state.inbox.filter((m) => m.mandatory && !m.resolved)) {
          state = resolveInboxChoice(state, msg.id, msg.choices[0].id);
        }
      }
      state = fastForwardToDecision(state);
      if (state.day === 6 && state.broadcast && !state.broadcast.completed) {
        while (state.broadcast && !state.broadcast.completed) {
          const q = state.broadcast.questions[state.broadcast.currentIndex];
          state = answerBroadcastOption(state, q.options[0].id);
        }
      }
      if (state.day === 6) {
        state = advanceDay(state); // Sat -> Sun
      }
      if (state.day === 7) {
        state = performSundayRecovery(state, 'sleep');
        state = advanceDay(state); // Sun -> next week Mon
      }
    }

    expect(state.week).toBe(53);
    expect(state.currentYear).toBe(2027);
    expect(state.president.age).toBe(35);
    expect(state.totalYearsServed).toBe(1);
    expect(state.tenureInCurrentTier).toBe(1);
    expect(getAgeModifiers(state.president.age).label).toBe('Usia Prima');
  });

  it('allows career promotion from Tier 1 to Tier 2 when tenure/capital/approval are met', () => {
    const base = createNewGame(makeSetup({ startingTier: 1, startingAge: 28 }));
    const ready = {
      ...base,
      tenureInCurrentTier: 1,
      president: {
        ...base.president,
        politicalCapital: 40,
        approval: 75,
      },
      factions: { ...base.factions, public: 75 },
    };

    const promo = getPromotionStatus(ready);
    expect(promo.canAttempt).toBe(true);
    expect(promo.nextTier).toBe(2);

    const campaigning = startPromotionCampaign(ready);
    expect(campaigning.election?.type).toBe('promotion_campaign');

    const promoted = resolveElectionChoice(campaigning, 'accept');
    expect(promoted.careerTier).toBe(2);
    expect(promoted.cabinet).toHaveLength(4);
    expect(promoted.tenureInCurrentTier).toBe(0);
    expect(promoted.careerHistory).toHaveLength(2);
    expect(promoted.careerHistory[0].outcome).toBe('promoted');
  });

  it('handles debt loans, repayments, and regional infrastructure projects', () => {
    let state = createNewGame(makeSetup({ startingTier: 2 }));
    const startTreasury = state.economy.treasury;
    state = takeLoan(state, 25);
    expect(state.economy.debt).toBe(25);
    expect(state.economy.treasury).toBe(startTreasury + 25);

    const built = buildProvinceProject(state, state.homeProvinceId, 'welfare');
    expect(built.blockedReason).toBeUndefined();
    const home = built.state.map.provinces.find((p) => p.id === state.homeProvinceId)!;
    expect(home.projectsBuilt).toContain('welfare');

    const repaid = repayDebt(built.state, 25);
    expect(repaid.economy.debt).toBe(0);
  });

  it('enforces ideology rules (authoritarian unlocks censorship, reformist locks it)', () => {
    const refState = createNewGame(makeSetup({ startingIdeology: 'reformist' }));
    const blocked = enactPolicyChange(refState, 'censorship', true);
    expect(blocked.blockedReason).toBeTruthy();

    const authState = createNewGame(makeSetup({ startingIdeology: 'authoritarian' }));
    const allowed = enactPolicyChange(authState, 'censorship', true);
    expect(allowed.blockedReason).toBeUndefined();
    expect(allowed.state.economy.censorshipActive).toBe(true);
  });

  it('triggers snap election when protests surge and military coup at Tier 4', () => {
    const base = createNewGame(makeSetup({ startingTier: 4 }));
    const highUnrest = {
      ...base,
      map: {
        ...base.map,
        provinces: base.map.provinces.map((p) => ({ ...p, unrest: 78 })),
      },
    };
    const evaluated = evaluateTriggers(highUnrest);
    expect(evaluated.election?.type).toBe('snap_protest');

    const coupState = evaluateTriggers({
      ...base,
      factions: { ...base.factions, military: 8 },
    });
    expect(coupState.gameOver?.reason).toBe('military_coup');
    expect(coupState.gameOver?.epithet).toBeTruthy();
  });

  it('supports parliament coalition lobbying, short clips, buzzer ops, and 3-round debate', () => {
    let state = createNewGame(makeSetup({ startingTier: 4, startingIdeology: 'reformist' }));
    const initialSeats = getCoalitionSeats(state);
    const oppParty = state.parliamentParties.find((p) => !p.inCoalition)!;
    const lobbied = lobbyParliamentParty(state, oppParty.id, 'treasury');
    expect(lobbied.blockedReason).toBeUndefined();
    expect(getCoalitionSeats(lobbied.state)).toBe(initialSeats + oppParty.seats);
    state = lobbied.state;

    const clip = createShortClip(state, 'satire');
    expect(clip.blockedReason).toBeUndefined();
    expect(clip.state.weeklyClipCreated).toBe(true);
    expect(clip.state.totalViralScore).toBeGreaterThan(0);
    expect(createShortClip(clip.state, 'clarify').blockedReason).toBeTruthy();
    state = clip.state;

    const buz = deployBuzzerOperation(state);
    expect(buz.blockedReason).toBeUndefined();
    expect(buz.state.buzzerOpsActive).toBe(true);

    // Trigger promotion debate on Tier 1
    const t1 = createNewGame(makeSetup({ startingTier: 1, startingAge: 28 }));
    let promoState = startPromotionCampaign({
      ...t1,
      tenureInCurrentTier: 1,
      president: { ...t1.president, politicalCapital: 40, approval: 60 },
    });
    expect(promoState.election?.debateRounds).toHaveLength(3);
    const voteBefore = promoState.election!.projectedVoteShare;
    while (promoState.election && !promoState.election.debateCompleted) {
      const r = promoState.election.debateRounds[promoState.election.debateRoundIndex];
      promoState = answerDebateRound(promoState, r.options[0].id);
    }
    expect(promoState.election?.debateCompleted).toBe(true);
    expect(promoState.election!.projectedVoteShare).toBeGreaterThan(voteBefore);
  });

  it('supports lifestyle upgrades, dynasty nepotism, legislative bills voting, diplomacy, scenarios, and Hall of Fame', () => {
    // Inflation crisis scenario
    let state = createNewGame(
      makeSetup({ startingTier: 4, scenario: 'inflation_crisis', cabinetSize: 6 })
    );
    expect(state.economy.inflation).toBeCloseTo(11.2);

    // Upgrade lifestyle with personalWealth
    state = {
      ...state,
      president: { ...state.president, personalWealth: 40 },
    };
    const up = upgradeLifestyle(state);
    expect(up.blockedReason).toBeUndefined();
    expect(up.state.president.lifestyleLevel).toBe(2);
    state = flexLifestyleOnSosmed(up.state);
    expect(state.investigationHeat).toBeGreaterThan(8);

    // Dynasty nepotism on slot 0
    state = appointRelativeToCabinet(state, state.cabinet[0].id);
    expect(state.president.dynastyCount).toBe(1);

    // Parliament bill voting (shrink cabinet from 6 to 4 via decree or majority)
    const shrink = proposeAndVoteBill(state, 'bill-cabinet-shrink', false);
    if (shrink.voteResult?.passed) {
      expect(shrink.state.cabinet).toHaveLength(4);
      state = shrink.state;
    }

    // Active Diplomacy (Tier 4)
    const dip = performDiplomacyAction(state, 'summit_west');
    expect(dip.blockedReason).toBeUndefined();
    expect(dip.state.geopolitics.west).toBeGreaterThan(state.geopolitics.west);
    state = dip.state;

    // Staff briefing
    const briefing = getStaffBriefing(state);
    expect(briefing.hotProvince.name).toBeTruthy();

    // Hall of Fame recording on Game Over
    const mem = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
      removeItem: (k: string) => mem.delete(k),
      clear: () => mem.clear(),
      key: () => null,
      get length() {
        return mem.size;
      },
    } as Storage;

    const ended = evaluateTriggers({ ...state, factions: { ...state.factions, military: 5 } });
    expect(ended.gameOver).not.toBeNull();
    recordHallOfFameEntry(ended, mockStorage);
    const hof = loadHallOfFame(mockStorage);
    expect(hof).toHaveLength(1);
    expect(hof[0].epithet).toBe(ended.gameOver!.epithet);
  });
});

describe('Save system roundtrip, v1->v2 migration, and backup recovery', () => {
  it('saves, loads, migrates v1 saves, and recovers from backup on corruption', () => {
    const mem = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
      removeItem: (k: string) => {
        mem.delete(k);
      },
      clear: () => mem.clear(),
      key: () => null,
      get length() {
        return mem.size;
      },
    } as Storage;

    const s1 = createNewGame(makeSetup({ countryName: 'Negara Satu' }));
    const s2 = { ...s1, week: 3, countryName: 'Negara Dua' };

    expect(saveGameToStorage(s1, mockStorage)).toBe(true);
    expect(saveGameToStorage(s2, mockStorage)).toBe(true);

    const loaded = loadGameFromStorage(mockStorage);
    expect(loaded.recoveredFromBackup).toBe(false);
    expect(loaded.state?.countryName).toBe('Negara Dua');

    mockStorage.setItem('president_sim_save_v1', '{broken json');
    const recovered = loadGameFromStorage(mockStorage);
    expect(recovered.recoveredFromBackup).toBe(true);
    expect(recovered.state?.countryName).toBe('Negara Satu');

    // v1 -> v2 migration test
    const v1Sample = {
      version: 1,
      countryName: 'Republik Lama',
      week: 5,
      day: 2,
      president: { name: 'Bung Lama', stamina: 80, stress: 10, approval: 60 },
      economy: { treasury: 50, gdpGrowth: 4, inflation: 3 },
      map: { provinces: [{ id: 'prov-0', name: 'Ibu Kota' }] },
      cabinet: [],
    };
    const migrated = migrateAndValidateSave(v1Sample);
    expect(migrated.version).toBe(SAVE_VERSION);
    expect(migrated.careerTier).toBe(4);
    expect(migrated.currentYear).toBe(2026);
    expect(migrated.parliamentParties).toHaveLength(5);
    expect(migrated.historySnapshots).toHaveLength(1);

    expect(() => migrateAndValidateSave({ version: 999 })).toThrow();
  });
});
