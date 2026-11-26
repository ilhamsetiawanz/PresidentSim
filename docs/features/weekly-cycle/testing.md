# Weekly cycle: testing

**Updated:** 2026-11-26 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Senin menahan `canAdvanceDay` sebelum pesan Inbox wajib diselesaikan. *(tests/simulation.test.ts › completes a full Monday-to-Sunday cycle and advances a 1-week focus node)*
- [x] Sabtu memunculkan `broadcast` dan menahan `canAdvanceDay` hingga seluruh pertanyaan dijawab. *(tests/simulation.test.ts › completes a full Monday-to-Sunday cycle and advances a 1-week focus node)*
- [x] Minggu ditutup lewat `advanceDay` menjadi Minggu ke-2 Hari ke-1 dan memajukan progres Focus Tree. *(tests/simulation.test.ts › completes a full Monday-to-Sunday cycle and advances a 1-week focus node)*
- [x] `Skip ke Agenda Wajib` melompat dari Senin ke Sabtu Live Broadcast di browser. *(browser check 2026-11-26: Playwright Chromium 1280x800, http://127.0.0.1:4173)*
- [x] Simulasi 52 minggu memajukan tahun (`2026 → 2027`), usia karakter (`+1 thn`), dan masa jabatan. *(tests/simulation.test.ts › ages character & ministers every 52 weeks and updates tenure/year)*
- [x] Promosi karir Tier 1 → Tier 2 berhasil saat syarat masa jabatan, modal politik, dan approval terpenuhi. *(tests/simulation.test.ts › allows career promotion from Tier 1 to Tier 2)*

## History
- 2026-11-26: criteria written & verified.
