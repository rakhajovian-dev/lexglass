<img src="assets/logo-lexglass.png" alt="LexGlass" width="250">

# LexGlass · Kamus Hukum

Kamus istilah hukum berbasis web statis dengan antarmuka Liquid Glass. Tanpa framework dan tanpa build step.

## Fitur
- Pencarian istilah dan arti, filter kategori
- Command palette (Ctrl/⌘ + K)
- Banding hingga 3 istilah
- Simpan istilah dan stabilo teks (tersimpan di peramban)
- Geser atau tombol panah untuk pindah istilah
- Tema Deep Ocean dan Soft Mist, mode nyaman, mendukung reduced motion
- Modal Donasi / QRIS

## Struktur tampilan
    [ Logo · jumlah istilah ........ ⌘K  ◐  ☾  Donasi ]
                 Bahasa hukum, sejernih kaca.
                 [ ⌕ Cari istilah ............ ]
                  [★ Tersimpan] [Kategori ▾]
         [ kartu ]      [ kartu ]      [ kartu ]
                    [ ⇄ Bandingkan (n/3) ]

## Menjalankan
Berkas data dimuat lewat `fetch`, jadi jangan buka `index.html` langsung dari `file://`.

    python3 -m http.server 8000

Lalu buka http://localhost:8000.

**GitHub Pages:** push ke repositori, buka Settings → Pages → Deploy from a branch, pilih `main` dan `/ (root)`.

## Struktur folder
    index.html
    css/style.css
    js/app.js
    js/data/terms.js
    js/data/batch-01.js
    assets/logo.svg
    assets/logo-wordmark.svg
    assets/qris.png        (gambar QRIS milik Anda)

Untuk menambah batch, daftarkan berkasnya di `FILES` pada `js/app.js`.

## Data dan lisensi
Dibuat oleh Nabil Rakha Haidar. Lisensi belum ditentukan, sehingga hak cipta tetap pada pemiliknya.
Isi istilah hanya untuk referensi belajar, bukan nasihat hukum. Verifikasi ke peraturan resmi.
