# Weekly cycle

**Status:** implemented · **Updated:** 2026-11-26 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

Mengatur alur waktu permainan dari Senin hingga Minggu agar rutinitas harian pemimpin berpadu rapi dengan persiapan taktis mingguan. Pemain memiliki ritme yang jelas setiap hari dan dapat memakai tombol *Next Day / Skip ke Agenda Wajib* bila tidak ada agenda mendesak.

## Rules
1. Setiap minggu berjalan berurutan dari **Hari 1 (Senin)** sampai **Hari 7 (Minggu)**, lalu memproses rekap mingguan dan menaikkan penghitung `week`.
2. **Senin (Briefing & Inbox):** Sistem menghasilkan laporan ekonomi/stabilitas dan 1–3 pesan Inbox dari menteri, parlemen, atau intelijen yang harus direspons sebelum lanjut (kecuali pesan info).
3. **Selasa (Kabinet):** Pemain dapat melakukan scouting kandidat, reshuffle, atau 1 aksi *1-on-1* (Puji / Tegur / Beri Target) kepada menteri.
4. **Rabu (Ideologi & Focus):** Pemain memilih/mengganti node *National Focus Tree* jika slot fokus kosong, serta dapat mengesahkan 1 kebijakan/dekrit.
5. **Kamis (Aksi Lapangan):** Pemain memilih 1 aktivitas Presiden di dunia pixel: **Sidak Provinsi** (menurunkan unrest lokal), **Lobi Faksi** (menaikkan dukungan Parlemen/Militer/Bisnis), atau **Kerja Lembur** (mempercepat progres Focus Tree).
6. **Jumat (Persiapan Media):** Pemain memilih topik & gaya komunikasi (**Tegas**, **Populis**, **Teknokratis**, atau **Satir/Meme**) untuk siaran Sabtu; tren netizen hari itu memberi petunjuk respons publik.
7. **Sabtu (Live Broadcast & Konferensi Pers):** Sesi wajib mingguan: Presiden tampil di podium pixel, Live Chat berjalan, dan wartawan mengajukan 2–3 pertanyaan yang langsung mengubah *Approval*, *Moral Kabinet*, dan *Faksi*.
8. **Minggu (Pemulihan & Rekap):** Pemain memilih aktivitas istirahat/keluarga/hobi untuk memulihkan `Stamina` dan menurunkan `Stres`, lalu melihat ringkasan perubahan minggu tersebut.

## Numbers
| Name | Value | Unit | What to watch in playtests |
|---|---|---|---|
| `DAYS_PER_WEEK` | 7 | hari `[ASSUMPTION]` | Apakah 7 fase terasa pas atau terlalu panjang setelah minggu ke-10 |
| `BASE_STAMINA_MAX` | 100 | poin `[ASSUMPTION]` | Seberapa sering pemain terpaksa istirahat penuh di Minggu |
| `STRESS_BURNOUT_THRESHOLD` | 90 | % `[ASSUMPTION]` | Frekuensi kejadian blunder akibat Presiden kelelahan |
| `ACTION_STAMINA_COST` | 15–25 | poin/aksi `[ASSUMPTION]` | Keseimbangan antara kerja keras vs istirahat |

## Edge cases
- Jika `Stres >= 90%`, peluang muncul opsi jawaban "blunder" atau miskomunikasi saat Live Broadcast Sabtu meningkat.
- Jika pemain menekan *Fast-Forward*, simulasi otomatis berhenti pada hari yang memiliki keputusan wajib (Inbox krisis, slot Focus kosong, atau hari Sabtu Live Broadcast).
- Jika demo menuntut mundur meletus di tengah minggu, agenda normal tertahan oleh event darurat **Pemilu Dipercepat (Snap Election)**.

## Open questions
- [ASSUMPTION] Apakah pemain boleh melewati hari Senin–Jumat secara bebas dengan 1 klik *Skip ke Agenda Wajib*?

## History
- 2026-11-26: designed (D-002).
