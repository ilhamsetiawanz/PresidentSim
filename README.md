# President Sim

Simulator karir politik & kepresidenan bergaya **pixel art** berbasis **Web PWA** (React + TypeScript + Tailwind CSS + PixiJS 8).

## Fitur Utama
- **Jenjang Karir Berjenjang (Tier 1–4):** Mulai dari Kepala Desa/Lurah, Wali Kota/Bupati, Gubernur, hingga Presiden Republik—atau pilih langsung jenjang awal dan provinsi asal di peta prosedural.
- **Usia, Penuaan & Masa Jabatan:** Tahun berjalan (`52 minggu = 1 tahun`), usia karakter & pejabat bertambah otomatis, memengaruhi stamina, stres, wibawa, rambut memutih di usia 60+, dan risiko pensiun/kesehatan.
- **Peta Negara Prosedural:** Generator pulau/benua deterministik berbasis *seed* dengan 7 provinsi *clickable*, proyek pembangunan wilayah, dan indikator *Unrest*.
- **Manajemen Kabinet & Dinasti:** Pilih jumlah kursi kabinet (`4 / 6 / 8`) dan ubah lewat RUU parlemen; atribut 1–20, moral, skandal, *scouting*, *reshuffle*, dan pengangkatan kerabat.
- **Ideologi, Parlemen 100 Kursi & Diplomasi:** Kompas 2-sumbu, 15 node Pohon Fokus Nasional, diagram setengah lingkaran 100 kursi parlemen, lobi fraksi, voting RUU, serta misi diplomasi luar negeri.
- **Siklus Mingguan & Media Sosial:** Agenda Senin–Minggu dengan *Live Broadcast* Sabtu, studio klip pendek, operasi narasi, *Heat Investigasi*, Debat Kandidat 3 ronde, Kartu Legacy, dan Hall of Fame.
- **PWA Offline & Audio Web Audio API:** Dapat dipasang di desktop maupun ponsel dengan autosave lokal berversi, export/import JSON, serta efek suara sintetis ringan.

## Menjalankan Lokal
```bash
npm install
npm run dev
```

## Build & Test
```bash
npm test
npm run build
```
