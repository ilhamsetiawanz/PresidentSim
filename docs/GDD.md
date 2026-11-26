# President Sim — Game Design Document

**Version:** 0.5 · **Updated:** 2026-11-27 · [Architecture](ARCHITECTURE.md) · [Features](#feature-index) · [Decisions](#decisions) · [Change log](#change-log)

## Summary
Pemain memulai karir politik dari jenjang pilihan (Kepala Desa/Lurah, Wali Kota/Bupati, Gubernur, atau langsung Presiden Republik) di wilayah pilihan pada peta prosedural, mengelola rutinitas mingguan, membentuk tim dan kabinet dengan atribut terperinci, serta mengarahkan negara lewat ideologi, pemungutan suara RUU parlemen, diplomasi luar negeri, dan Pohon Fokus Nasional. Usia politisi dan pejabat bertambah setiap tahun (52 minggu), masa jabatan memengaruhi pengalaman dan kejenuhan publik, dan permainan berlanjut hingga kalah pemilu, terguling, bangkrut, atau pensiun usia lanjut—dengan catatan sejarah di Hall of Fame.

| | |
|---|---|
| Genre and camera | Political Life Sim × Cabinet Manager × Grand Strategy · 2D Pixel Diorama + OS Dashboard |
| Audience | Pemain strategi, sim manajemen, & penikmat satir politik (casual–core) |
| Platforms and input | Web Browser PWA (Desktop, Tablet, Mobile) · Mouse / Touch |
| Session | 15–45 menit per sesi; mode *endless* hingga digulingkan atau pensiun |
| Engine | React + TypeScript + Tailwind CSS + PixiJS 8 + Vite PWA |
| Scope | Complete playable Career & Modern Political Sim PWA |
| References | Original political life, cabinet roster, and grand strategy mechanics |

## Pillars
1. **Politik Manusiawi di Atas Angka Makro.** Setiap kebijakan dijalankan oleh pejabat dengan kepribadian, konflik internal, politik dinasti, dan risiko skandal—bukan sekadar menggeser slider abstrak.
2. **Ideologi Mengubah Aturan Main.** Memilih atau menggeser ideologi mengubah cara RUU disahkan parlemen, reaksi faksi, mekanisme pemilu, diplomasi, dan jalur kejatuhan.
3. **Satir Publik Berdampingan dengan Krisis Serius.** Angka ekonomi, utang, dan investigasi media terasa serius dan menuntut strategi, sementara *Live Chat* netizen dan drama media menghadirkan humor satir.
4. **Satu Layar Terpadu untuk Semua Device (PWA).** Visual pixel art pemimpin selalu hidup di bagian atas/kiri tanpa mengorbankan keterbacaan tabel kabinet, pohon fokus, parlemen, dan peta di layar HP maupun desktop.

## Core loop
```
Inbox & Briefing Staf (Sen) → Kelola Tim/Kabinet (Sel) → Focus Tree & RUU (Rab) → Aksi Pixel/Sidak (Kam)
→ Strategi Media (Jum) → Live Broadcast & Pers (Sab) → Pemulihan Gaya Hidup & Rekap (Min) → Minggu Berikutnya
```
- **Seconds:** Membaca pesan inbox, menggeser/menegur pejabat, mengklik provinsi di peta, melobi fraksi parlemen, atau memilih respons saat Live Broadcast ([weekly-cycle](features/weekly-cycle/design.md), [cabinet-manager](features/cabinet-manager/design.md)).
- **Minutes:** Menyelesaikan node Pohon Fokus Nasional (1–3 minggu), mengesahkan RUU, membangun proyek wilayah, menjalankan diplomasi, dan menjaga keseimbangan 4 faksi ([ideology-focus](features/ideology-focus/design.md)).
- **Session and between sessions:** Naik pangkat dari Kades hingga Presiden, melewati debat kandidat dan pemilu, memecahkan rekor tahun berkuasa di Hall of Fame, dan tersimpan otomatis offline di browser.

## Feature index

| Feature | Status | Scope | Summary | Docs |
|---|---|---|---|---|
| Weekly cycle | implemented | MVP | Siklus Senin–Minggu (Inbox, Briefing Staf, Kabinet, Focus, Sidak, Media, Live, Istirahat) dengan skip cepat | [design](features/weekly-cycle/design.md) |
| Ideology & focus tree | implemented | MVP | Kompas 4 poros ideologi, 100 kursi parlemen & voting RUU, Balance of Power 4 faksi, dan Pohon Fokus | [design](features/ideology-focus/design.md) |
| Cabinet manager | implemented | MVP | Jumlah kursi dipilih pemain & bisa diubah via RUU; atribut (1–20), politik dinasti, scouting, reshuffle | [design](features/cabinet-manager/design.md) |
| Country setup | idea | MVP | Input nama negara, nama tokoh, skenario krisis, avatar pixel, tier awal, wilayah, & Hall of Fame | — |
| Procedural map | idea | MVP | Generator peta pulau/benua pixel prosedural 7 provinsi clickable, proyek wilayah & unrest lokal | — |
| Live broadcast | idea | MVP | Siaran langsung Sabtu + konferensi pers, klip pendek, operasi buzzer, & debat kandidat 3 ronde | — |
| Overthrow & elections | idea | MVP | Pemilu reguler, snap election dipicu demo minta mundur, kampanye promosi, & 6 kondisi akhir | — |
| Pixel office scene | idea | MVP | Kantor pixel art 4 jenjang (Balai Desa hingga Istana) dengan penuaan rambut & upgrade gaya hidup | — |
| PWA save system | idea | later | Autosave lokal berversi dengan backup `.bak`, export/import JSON, & manifest offline PWA | — |

## Milestones
1. **M1, greybox core loop:** Setup negara + Peta prosedural + Siklus mingguan + Kabinet & Ideologi dasar · done when: pemain bisa membuat negara, menjalankan siklus penuh Senin–Minggu, dan memicu kondisi pemilu/kalah.
2. **M2, pixel life & career:** Scene Kantor Pixel Art 4 tier + Tangga karir Kades–Presiden + Penuaan & masa jabatan · done when: seluruh jenjang karir dan rescaling mobile/desktop berjalan mulus.
3. **M3, modern depth & PWA ship:** RUU parlemen, diplomasi aktif, heat investigasi, gaya hidup/dinasti, debat 3 ronde, Hall of Fame, & Web Audio SFX · done when: build produksi lolos audit PWA offline dan seluruh test lolos.

## Decisions

| ID | Date | Decision | Alternatives considered | Why | Affects |
|---|---|---|---|---|---|
| D-001 | 2026-11-26 | Negara fiktif dengan nama & ideologi awal ditentukan pemain | Negara tetap | Memberi kebebasan roleplay & menghindari batas sensitivitas dunia nyata | — |
| D-002 | 2026-11-26 | Siklus mingguan penuh (Senin–Minggu) dengan aksi puncak Sabtu | Turn bulanan murni; real-time jam harian | Ritme persiapan mingguan menuju siaran akhir pekan yang padat namun terstruktur | [weekly-cycle](features/weekly-cycle/design.md) |
| D-003 | 2026-11-26 | Jumlah kursi kabinet ditentukan pemain (4/6/8) dan dapat diubah via RUU | Jumlah kursi dikunci tetap | Pemain bisa memilih gaya kabinet ramping vs koalisi besar | [cabinet-manager](features/cabinet-manager/design.md) |
| D-004 | 2026-11-26 | Mode survival hingga digulingkan/pensiun; demo besar memicu Pemilu Darurat | Batas 1–2 periode saja; tanpa pemilu | Menjaga ketegangan endless sambil tetap realistis terhadap tekanan massa | [ideology-focus](features/ideology-focus/design.md) |
| D-005 | 2026-11-26 | Target Web PWA (React + TypeScript + Tailwind + PixiJS 8) | Engine native desktop | Cepat untuk UI manajemen padat + akses lintas device via browser | — |
| D-006 | 2026-11-27 | Tambah Career Ladder Tier 1–4, pemilihan wilayah/latar, penuaan tahunan, RUU, diplomasi & Hall of Fame | Mulai langsung sebagai Presiden saja | Memberi progresi karir mendalam dari Kades hingga Presiden dan dampak nyata usia/masa jabatan | [weekly-cycle](features/weekly-cycle/design.md) |

## Open questions
- **Assumptions to confirm:** Nilai awal tuning (`[ASSUMPTION]`): durasi pemilu reguler `52 minggu`, skala atribut `1–20`, ambang `Unrest >= 75%` untuk Pemilu Darurat.
- **Risks:** Konten event & dialog perlu terus diperluas secara berkala agar tidak terasa berulang di sesi jangka panjang.

## Change log
**0.5 (2026-11-27):** Complete feature expansion (Lifestyle/Dynasty, Parliamentary Bills voting, Active Diplomacy, Investigation Heat, Monthly Staff Briefing, Hall of Fame & Crisis Scenarios) + removed all external game references.
**0.4 (2026-11-27):** Modern Polish — Sparkline trends, Parliament hemicycle & party lobbying, Short-Video/Buzzer sosmed ops, 3-round Rival Debate, Web Audio SFX, and Shareable Legacy Card + Seed Challenges.
**0.3 (2026-11-27):** Career Edition upgrade — Tier 1–4 progression, starting setup (tier/province/background/age), annual aging & tenure effects, debt/bonds, and regional projects; D-006 logged.
**0.2 (2026-11-26):** MVP vertical slice implemented in React/TS/PixiJS PWA; [Architecture](ARCHITECTURE.md) and core feature implementation/testing docs added.
**0.1 (2026-11-26):** first draft GDD + 3 core-loop feature designs; D-001..D-005 logged.
