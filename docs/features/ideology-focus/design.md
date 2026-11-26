# Ideology & focus tree

**Status:** implemented · **Updated:** 2026-11-26 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

Menyediakan sistem ideologi mendalam di mana pemain memilih ideologi awal negara, menggesernya lewat keputusan, voting RUU parlemen, serta **Pohon Fokus Nasional**, dan menjaga keseimbangan kekuatan 4 faksi agar tidak memicu demo besar (Pemilu Darurat) atau kudeta.

## Rules
1. Negara memiliki posisi di **4 Poros Ideologi** (`Demokrasi Reformis`, `Nasionalis Otoriter`, `Sosialis Populis`, `Teknokrat Korporat`) yang direpresentasikan lewat kompas 2-sumbu (`Otoritas ↔ Kebebasan` dan `Pasar ↔ Negara`, masing-masing `-100` sampai `+100`).
2. Ideologi aktif mengubah aturan main:
   - **Demokrasi Reformis:** Pengesahan UU butuh dukungan `Parlemen >= 50%`; pemilu reguler berjalan otomatis tiap `52 minggu`; sensor media dikunci.
   - **Nasionalis Otoriter:** Dapat menerbitkan Dekrit tanpa parlemen dan mengaktifkan sensor sosmed, tetapi penalti `Unrest` lebih besar jika ekonomi turun.
   - **Sosialis Populis:** Bonus popularitas rakyat bawah & subsidi, tetapi kepercayaan `Oligarki/Bisnis` turun lebih cepat saat pajak dinaikkan.
   - **Teknokrat Korporat:** Bonus efisiensi output menteri dan pertumbuhan GDP, tetapi membutuhkan usaha lebih keras di Live Broadcast agar tidak dicap anti-rakyat.
3. **National Focus Tree** terdiri dari 3 cabang paralel (**Politik & Ideologi**, **Ekonomi & Infrastruktur**, **Media & Keamanan**). Hanya 1 node yang aktif dikerjakan pada satu waktu; tiap node butuh `1–3 minggu` progres.
4. **4 Faksi (Balance of Power):** `Rakyat/Netizen`, `Parlemen`, `Militer/Keamanan`, dan `Oligarki/Bisnis` (masing-masing `0–100`).
5. **Pemicu Demo & Pemilu Darurat:** Jika `Rakyat/Netizen <= 25` atau rata-rata `Unrest` provinsi `>= 75%`, muncul gelombang **Demo Tuntut Mundur** yang memicu **Pemilu Darurat (Snap Election)**—kecuali Presiden otoriter menolaknya dengan risiko tinggi revolusi/kudeta.

## Numbers
| Name | Value | Unit | What to watch in playtests |
|---|---|---|---|
| `REGULAR_ELECTION_INTERVAL` | 52 | minggu `[ASSUMPTION]` | Apakah 52 minggu terasa pas untuk 1 siklus masa jabatan |
| `SNAP_ELECTION_UNREST_TRIGGER` | 75 | % unrest rata-rata `[ASSUMPTION]` | Jangan sampai snap election muncul terlalu mudah di 5 minggu awal |
| `FACTION_COUP_THRESHOLD` | 15 | poin Militer `[ASSUMPTION]` | Memberi peringatan kuning sebelum kudeta langsung terjadi |
| `FOCUS_DURATION_RANGE` | 1–3 | minggu/node `[ASSUMPTION]` | Kecepatan pemain membuka cabang ideologi di sesi pertama |

## Edge cases
- Menggeser ideologi melewati ambang batas mengubah sistem pemerintahan secara bertahap dan memicu reaksi keras dari menteri maupun faksi yang berseberangan.
- Jika Presiden Demokrasi menolak hasil Pemilu atau menolak tuntutan Pemilu Darurat saat demo besar, sistem langsung menggeser sumbu `Otoritas` secara ekstrem dan memicu krisis konstitusional.

## Open questions
- [ASSUMPTION] Berapa total node Focus Tree untuk MVP awal (usulan: `12–15 node` yang bercabang jelas antar 4 ideologi)?

## History
- 2026-11-26: designed (D-001, D-004).
