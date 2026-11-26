# Cabinet manager: implementation

**Updated:** 2026-11-26 · [Design](design.md) · [Testing](testing.md) · [Architecture](../../ARCHITECTURE.md)

## Approach
Jumlah kursi kabinet dipilih pada `CountrySetup` (`4`, `6`, atau `8` kursi) menggunakan `CABINET_PORTFOLIOS[cabinetSize]`. Setiap menteri digenerate deterministik oleh `generateMinister` dengan 5 atribut skala `1–20`, `morale`, `traits`, `ideology`, dan avatar pixel. `getCabinetSynergy` menghitung kompetensi efektif, beban gaji mingguan, serta penalti benturan ideologi atau kursi kosong.

## Code map
| File / module | Role in this feature |
|---|---|
| `src/core/data.ts` | `CABINET_PORTFOLIOS`, `generateMinister`, `createRandomAvatar` |
| `src/core/simulation.ts` | `getCabinetSynergy`, `manageMinisterAction`, `reshuffleMinister`, `appointMinister`, `scoutNewCandidates` |
| `src/components/panels/CabinetPanel.tsx` | Kartu menteri & staf, grid atribut 5 kolom, aksi 1-on-1, pengangkatan kerabat, & bursa scouting |

## Data and config
- **Config constants:** `CABINET_PORTFOLIOS` (`4`, `6`, `8` slot) di `src/core/data.ts`; biaya gaji `2.5M/menteri/minggu` di `getCabinetSynergy`.
- **Persistence:** `cabinetSize`, `cabinet`, `candidatePool` di `GameState`.

## Deviations from design
- Perubahan jumlah kursi di tengah permainan via Focus Tree belum ditambahkan pada MVP (pemilihan jumlah kursi dilakukan di awal negara baru).

## History
- 2026-11-26: implemented in MVP PWA build.
