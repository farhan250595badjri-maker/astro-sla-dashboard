# Astro Hub Fulfillment Monitoring

Live dashboard (GitHub Pages) untuk 19 hub Astro: SLA & pooling, produktivitas picker, durasi tahap (include/exclude kitchen), AOV, partial fulfillment & akurasi, perbandingan periode (WoW), performance hub dengan target, dan peta sebaran order.

- Situs: https://farhan250595badjri-maker.github.io/astro-sla-dashboard/
- Sumber data: Google Data Studio "DA-OPS - Rev. SLA Details" (halaman SLA Details dan Partially Fulfilled).
- Data diperbarui otomatis setiap hari sekitar 07:40 dan 12:40 WIB oleh scheduled task Claude: data diekspor di browser, diringkas per hari, lalu di-upload ke folder `data/`.

## Struktur

- `index.html`, `style.css`, `app.js`: dashboard statis (d3 + Leaflet dari CDN).
- `data/manifest.json`: daftar hari dan file partial yang tersedia, plus waktu update.
- `data/days/YYYY-MM-DD.txt`: ringkasan satu hari (per hub, per jam, per kecamatan, durasi, picker, grid peta ±550 m).
- `data/partial/YYYY-MM.tsv`: baris produk partial fulfillment per bulan.
- `tools/aggregator.js`: script yang dijalankan di tab Data Studio untuk membuat file harian.

Hub yang dimuat: BBK, BKJ, CAM, CGS, DST, GWB, JTG, JTI, KJT, KLN, LIM, MGR, MRG, MSB, PGD, PHW, SKR, SWG, TSY.

Catatan: repo ini publik, jadi data di dalamnya (termasuk nama picker dan order ID) bisa dilihat siapa pun yang punya link.
