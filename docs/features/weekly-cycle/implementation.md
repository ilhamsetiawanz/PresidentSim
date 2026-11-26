# Weekly cycle: implementation

**Updated:** 2026-11-26 · [Design](design.md) · [Testing](testing.md) · [Architecture](../../ARCHITECTURE.md)

## Approach
Siklus 7 hari dimodelkan sebagai transisi murni pada `GameState.day` (`1..7`) dan `GameState.week` di `src/core/simulation.ts`. Hari wajib (Senin Inbox dan Sabtu Broadcast) menahan `canAdvanceDay` sampai diselesaikan, sedangkan `fastForwardToDecision` melompati hari biasa otomatis.

## Code map
| File / module | Role in this feature |
|---|---|
| `src/core/simulation.ts` | `advanceDay`, `fastForwardToDecision`, `canAdvanceDay`, `processWeeklyRollover`, `performFieldAction`, `performSundayRecovery` |
| `src/core/data.ts` | `buildWeeklyInbox`, `buildBroadcastQuestions` |
| `src/components/panels/AgendaPanel.tsx` | Panel agenda harian Senin–Minggu & tombol skip/next day |
| `src/components/BroadcastModal.tsx` | Modal Live Broadcast Sabtu dengan live chat penonton |

## Data and config
- **Config constants:** `DAY_NAMES`, `DAY_SHORT` di `src/core/simulation.ts`; `stress >= 85` memicu opsi blunder pada `buildBroadcastQuestions` (`highStressWeeks >= 3` memicu kolaps).
- **Persistence:** `week`, `day`, `dayActionDone`, `inbox`, `broadcast`, `highStressWeeks` tersimpan di `GameState` (`src/core/save.ts`).

## Deviations from design
- Ambang blunder di `buildBroadcastQuestions` dimulai dari `stress >= 85` (lebih cepat dari batas `STRESS_BURNOUT_THRESHOLD` 90% untuk burnout mingguan).

## History
- 2026-11-26: implemented in MVP PWA build.
