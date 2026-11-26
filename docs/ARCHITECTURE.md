# President Sim — Architecture

**Updated:** 2026-11-26 · [GDD](GDD.md)

## 1. Stack
| | |
|---|---|
| Engine / framework | React 19 + PixiJS 8 (`pixi.js ^8.9.2`) |
| Language | TypeScript (`strict: true`) |
| Build / bundler | Vite 6 + `@tailwindcss/vite` 4 + `vite-plugin-pwa` 1 |
| Target runtime | Modern Desktop & Mobile Browsers (PWA offline-capable) |
| Key libraries | `lucide-react`, `vitest` |
| Hosting / distribution | Static Web / PWA (`dist/manifest.webmanifest`, `dist/sw.js`) |

## 2. Structure
```
CountrySetup (Title + Avatar + Map Seed + Cabinet Size + Ideology)
  └─▶ Main Game Shell (App.tsx owns GameState)
        ├─ Top/Left Stage: PixelOfficeCanvas (PixiJS v8) + Vitals + 7-Day Strip
        ├─ Right/Bottom Panel: Agenda | Peta (ProceduralMapView) | Kabinet | Ideologi | Sosmed
        └─ Modals: BroadcastModal (Sabtu) · ElectionAndGameOverModal (Pemilu / Overthrow)
```
Seluruh logika simulasi bersifat *pure immutable transitions* di `src/core/simulation.ts`. UI React memanggil fungsi transisi dan melakukan autosave ke `localStorage`.

## 3. Module map
| Module / folder | Responsibility | Used by features |
|---|---|---|
| `src/core/types.ts` | Domain types (`GameState`, `Minister`, `Province`, `FocusNode`) | Semua fitur |
| `src/core/rng.ts` | Deterministic Mulberry32 `SeededRNG` & `hashSeed` | [weekly-cycle](features/weekly-cycle/implementation.md), procedural-map |
| `src/core/mapGen.ts` | Generator peta pixel prosedural 6–8 provinsi terhubung | procedural-map |
| `src/core/data.ts` | Meta ideologi, portofolio kursi 4/6/8, 15 Focus Tree nodes, inbox & broadcast generator | [ideology-focus](features/ideology-focus/implementation.md), [cabinet-manager](features/cabinet-manager/implementation.md) |
| `src/core/simulation.ts` | State machine Senin–Minggu, ekonomi, skandal, pemilu, 5 overthrow endings | [weekly-cycle](features/weekly-cycle/implementation.md), [ideology-focus](features/ideology-focus/implementation.md), [cabinet-manager](features/cabinet-manager/implementation.md) |
| `src/core/save.ts` | Versioned JSON save (`SAVE_VERSION = 1`), backup `.bak` rotation, export/import | pwa-save-system |
| `src/components/PixelOfficeCanvas.tsx` | PixiJS v8 diorama kantor presiden & podium live pixel art | pixel-office-scene |
| `src/components/ProceduralMapView.tsx` | Interactive clickable province map canvas | procedural-map |

## 4. Cross-cutting conventions
- **Persistence:** Autosave ke `localStorage` (`president_sim_save_v1` + `president_sim_save_v1_bak`, `SAVE_VERSION = 3` dengan migrasi `v1 → v2 → v3`), disertai export/import JSON di tab Sosmed.
- **Audio:** `src/core/audio.ts` menyediakan Web Audio API synthesizer tanpa aset eksternal dengan tombol mute tersimpan di `localStorage`.
- **Randomness:** Semua generasi peta & event memakai `SeededRNG` agar deterministik berdasarkan `mapSeed` dan nomor `week`.
- **Rendering / UI layering:** PixiJS `Application` dibatasi pada wadah `PixelOfficeCanvas` dengan `roundPixels: true` dan `antialias: false`; seluruh HUD, tabel kabinet, dan *Focus Tree* berada di DOM Tailwind responsif dengan `safe-pt`/`safe-pb`.

## 5. File layout
```
src/
  core/          # Pure TypeScript simulation, procedural map, RNG, data, save system
  components/    # PixiJS office canvas, procedural map view, setup screen, modals
    panels/      # AgendaPanel, CabinetPanel, IdeologyPanel, SocialPanel
tests/           # Vitest unit tests & 200-seed procedural sweep
docs/            # GDD.md, ARCHITECTURE.md, features/<slug>/
```

## 6. Testing and tooling
- **Unit tests:** `npm test` (`vitest run`) mencakup `tests/mapGen.test.ts` (200-seed sweep) dan `tests/simulation.test.ts`.
- **Typecheck & PWA Build:** `npm run build` (`tsc -b && vite build`).
- **Preview:** `npx vite preview --port 4173`.
