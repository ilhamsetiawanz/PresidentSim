# Cabinet manager: testing

**Updated:** 2026-11-26 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Pemilihan `4` vs `8` kursi menghasilkan jumlah slot kabinet dan kas awal yang berbeda sesuai trade-off. *(tests/simulation.test.ts › creates custom cabinet size (4 / 6 / 8) and starting ideology)*
- [x] Roster 8 kursi kabinet dengan avatar pixel, 5 atribut, moral, dan tombol aksi tampil tanpa overlap di desktop maupun mobile. *(browser check 2026-11-26: Playwright Chromium 1280x800 & 390x844, http://127.0.0.1:4173)*
- [ ] Scouting, reshuffle, dan pelantikan dari kandidat pool diuji di unit test terpisah. *(not proven: baru terverifikasi lewat typecheck & manual UI)*

## History
- 2026-11-26: criteria written & verified.
