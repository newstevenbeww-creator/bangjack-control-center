# BangJack Control Center — Foundation v0.1

## Isi paket
- Dashboard mobile-first dengan navigasi samping
- Halaman awal untuk Proyek, Ide & Brief, Produksi, QC, YouTube, Arsip, Pengaturan
- PWA manifest dan service worker untuk instalasi web app
- Tema Dark Premium: charcoal, merah, putih

## Status
Ini adalah fondasi antarmuka. Belum terhubung ke Google Apps Script, Google Sheets, Google Drive, Gemini, OpenAI, YouTube, atau APK Android.

## Arsitektur yang direncanakan
- Frontend: PWA (satu codebase untuk browser dan APK WebView)
- Backend: Google Apps Script yang sudah digunakan BangJack AI Studio, setelah audit
- Data terstruktur: Google Sheets
- Berkas produksi: Google Drive
- Rahasia/API key: hanya Script Properties/server, tidak di browser atau APK

## Menjalankan lokal
Buka `index.html` untuk pratinjau statis. Untuk menguji PWA/service worker, deploy melalui HTTPS (misalnya GitHub Pages) atau server lokal yang mendukung service worker.

## Tahap berikutnya
1. Audit repository dan Apps Script lama.
2. Tetapkan API contract sebelum menghubungkan frontend.
3. Tambahkan penyimpanan persisten melalui backend.
4. Buat APK WebView setelah web app stabil.
