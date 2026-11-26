# Cabinet manager

**Status:** implemented · **Updated:** 2026-11-26 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

Menghadirkan manajemen kabinet dan staf daerah di mana pemain menentukan sendiri jumlah kursi menteri saat awal permainan (dan dapat mengubahnya lewat RUU), merekrut kandidat dengan profil atribut terperinci, menjaga harmoni ruang rapat, serta menangani politik dinasti atau skandal.

## Rules
1. Saat setup negara baru, pemain memilih **Jumlah Kursi Kabinet** dari preset (`4 Kursi - Ramping`, `6 Kursi - Standar`, `8 Kursi - Koalisi Besar`) atau kustomisasi peran portofolio yang aktif.
2. **Trade-off Jumlah Kursi:**
   - **Lebih sedikit kursi (4):** Biaya gaji rendah, konflik *chemistry* minimal, keputusan cepat; tetapi setiap menteri merangkap 2 bidang sehingga beban kerja tinggi dan slot jatah partai koalisi terbatas.
   - **Lebih banyak kursi (8):** Tiap sektor mendapat bonus spesialisasi penuh dan mudah memuaskan banyak faksi koalisi; tetapi biaya anggaran tinggi, risiko skandal/korupsi berlipat, dan *chemistry* lebih sulit dijaga.
3. Setiap menteri memiliki 5 atribut utama skala `1–20` (`Kompetensi`, `Loyalitas`, `Karisma`, `Integritas`, `Negosiasi`), afiliasi faksi/ideologi, `Moral (0–100)`, serta 1–2 **Traits** unik (misal *Anak Emas Partai*, *Raja Konten*, *Pemburu Proyek*, *Teknokrat Dingin*).
4. **Chemistry Kabinet:** Menteri yang memiliki ideologi berlawanan dengan Presiden atau rekan satu kabinetnya mengalami penurunan `Moral` mingguan dan berpotensi saling serang di media sosial.
5. **Tindakan Manajemen (Hari Selasa & Krisis):** Pemain dapat men-*scout* pool kandidat (`Koalisi`, `Profesional`, `Loyalis`), melakukan `Reshuffle` (memecat menteri memicu penalti faksi pengusungnya), atau melakukan pembicaraan `1-on-1` (*Puji*, *Peringatkan*, *Beri Target KPI*, atau *Tutupi Skandal*).

## Numbers
| Name | Value | Unit | What to watch in playtests |
|---|---|---|---|
| `CABINET_SEAT_OPTIONS` | 4 / 6 / 8 | kursi `[ASSUMPTION]` | Perbedaan tingkat kesulitan antara 4 vs 8 kursi |
| `MINISTER_ATTR_MIN_MAX` | 1–20 | skala atribut `[ASSUMPTION]` | Keterbacaan angka di layar mobile |
| `LOW_INTEGRITY_SCANDAL_BASE` | 8 | %/minggu jika Integritas ≤ 6 `[ASSUMPTION]` | Frekuensi skandal korupsi agar seru tapi tidak terasa RNG menyebalkan |
| `RESHUFFLE_FACTION_PENALTY` | -12 | poin dukungan faksi asal `[ASSUMPTION]` | Apakah pemain masih berani memecat menteri yang buruk |

## Edge cases
- Jika kursi menteri dibiarkan kosong (*Vacant*) setelah pemecatan, sektor tersebut mengalami penalti efisiensi `-35%` sampai pengganti dilantik.
- Menteri dengan `Loyalitas <= 4` dan `Moral <= 25` dapat membocorkan dokumen rahasia ke pers sebelum mengundurkan diri.

## Open questions
- [ASSUMPTION] Apakah jumlah kursi kabinet juga boleh diubah di tengah permainan lewat Focus Tree reformasi birokrasi (misal merampingkan kabinet dari 8 ke 6)?

## History
- 2026-11-26: designed (D-003).
