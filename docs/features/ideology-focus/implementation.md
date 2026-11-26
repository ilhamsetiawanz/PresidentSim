# Ideology & focus tree: implementation

**Updated:** 2026-11-26 · [Design](design.md) · [Testing](testing.md) · [Architecture](../../ARCHITECTURE.md)

## Approach
Posisi negara dihitung lewat 2 sumbu (`axis.authority`, `axis.economy` di `-100..100`) yang diturunkan menjadi `IdeologyId` via `deriveIdeologyFromAxis`. `FOCUS_TREE_NODES` berisi 15 node di 3 cabang (`politics`, `economy`, `security`). `evaluateTriggers` memeriksa kondisi kudeta, impeachment, revolusi, dan snap election setiap ada perubahan faksi/unrest.

## Code map
| File / module | Role in this feature |
|---|---|
| `src/core/data.ts` | `IDEOLOGY_META`, `FOCUS_TREE_NODES` (15 nodes) |
| `src/core/simulation.ts` | `deriveIdeologyFromAxis`, `startFocusNode`, `enactPolicyChange`, `resolveElectionChoice`, `evaluateTriggers` |
| `src/components/panels/IdeologyPanel.tsx` | UI kompas ideologi, 4 bar faksi, kebijakan fiskal/sensor, & Focus Tree |
| `src/components/ElectionAndGameOverModal.tsx` | Modal Pemilu Reguler, Pemilu Darurat (demo), dan 5 layar Game Over |

## Data and config
- **Config constants:** `nextRegularElectionWeek = 52` di `createNewGame`; `avgUnrest >= 75 || factions.public <= 25` di `evaluateTriggers` memicu `snap_protest`.
- **Persistence:** `ideology`, `axis`, `factions`, `completedFocusIds`, `activeFocus`, `election`, `gameOver` di `GameState`.

## Deviations from design
- Batas langsung `military <= 10` (bukan 15) dan `parliament <= 10` untuk pemicu kudeta/impeachment agar memberi ruang pemulihan di awal permainan.

## History
- 2026-11-26: implemented in MVP PWA build.
