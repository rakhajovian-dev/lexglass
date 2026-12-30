<img src="assets/logo-lexglass.png" alt="LexGlass" width="250">

# LexGlass · Kamus Hukum

Kamus istilah hukum berbasis web statis dengan antarmuka Liquid Glass. Tanpa framework dan tanpa build step.

## Fitur
- Pencarian instan (istilah, sinonim, pasal/rujukan, ringkasan), filter kategori dan batch
- Kartu dengan salin, simpan, dan banding hingga 3 istilah; drawer detail dengan prev/next dan stabilo
- Command palette (Ctrl/⌘ + K), mode nyaman, tema Crimson Noir, QRIS

## Menjalankan
Berkas data dimuat lewat `fetch`, jadi jangan buka `index.html` langsung dari `file://`.

    python3 -m http.server 8000

Lalu buka http://localhost:8000.

**GitHub Pages:** push ke repositori, buka Settings → Pages → Deploy from a branch, pilih `main` dan `/ (root)`.

## Struktur folder
    index.html
    css/style.css
    js/app.js
    js/data/terms.js      (helper + Pidana, Acara)
    js/data/batch-01.js   (Perdata, Bisnis)
    js/data/batch-02.js   (Tata Negara, Agraria)
    js/data/batch-03.js   (Keluarga, Hukum Islam)
    assets/logo.png
    assets/logo-lexglass.png
    assets/qris.png

Untuk menambah batch, daftarkan berkasnya di `FILES` pada `js/app.js`. Format entri dijelaskan di awal `js/data/terms.js`.

## Cek kontras (WCAG AA, teks normal minimal 4.5:1)
- [x] Putih #F8FAFC di #02060E: 19.4:1
- [x] Putih #FFFFFF di #C50337: 6.1:1
- [x] Aksen terang #FF7A95 di #02060E: 8.2:1
- [x] #C50337 di #02060E hanya 3.3:1, jadi tidak dipakai untuk teks kecil
- [ ] Periksa di peramban: teks di atas glow dan pita gelombang, desktop dan ponsel

## Data dan lisensi
Dibuat oleh Nabil Rakha Haidar. Lisensi belum ditentukan, sehingga hak cipta tetap pada pemiliknya.
Isi istilah hanya untuk referensi belajar, bukan nasihat hukum. Verifikasi ke peraturan resmi.
