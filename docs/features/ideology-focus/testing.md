# Ideology & focus tree: testing

**Updated:** 2026-11-26 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Kebijakan sensor media dikunci pada ideologi `reformist` dan terbuka pada `authoritarian`. *(tests/simulation.test.ts › enforces ideology rules)*
- [x] Rata-rata `unrest >= 75%` otomatis memicu `election.type === 'snap_protest'`. *(tests/simulation.test.ts › triggers snap election when protests surge)*
- [x] Dukungan militer `<= 10` memicu `gameOver.reason === 'military_coup'`. *(tests/simulation.test.ts › triggers military coup overthrow)*
- [x] Node `pol-mandate` berdurasi 1 minggu selesai saat rollover minggu. *(tests/simulation.test.ts › completes a full Monday-to-Sunday cycle and advances a 1-week focus node)*
- [x] Lobi partai oposisi menaikkan total kursi koalisi parlemen (`getCoalitionSeats`). *(tests/simulation.test.ts › supports parliament coalition lobbying, short clips, buzzer ops, and 3-round debate)*
- [x] Debat 3 ronde melawan kandidat rival memajukan ronde debat dan menaikkan proyeksi suara. *(tests/simulation.test.ts › supports parliament coalition lobbying, short clips, buzzer ops, and 3-round debate)*
- [x] Voting RUU parlemen, diplomasi aktif, skenario awal, gaya hidup, dinasti, briefing staf, dan Hall of Fame terverifikasi. *(tests/simulation.test.ts › supports lifestyle upgrades, dynasty nepotism, legislative bills voting, diplomacy, scenarios, and Hall of Fame)*

## History
- 2026-11-26: criteria written & verified.
