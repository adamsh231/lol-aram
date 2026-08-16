# League of Legends Item Focus Reader & Crawler ⚔️

Aplikasi web modern, minimalis, dan *mobile-friendly* untuk membaca dan mempelajari seluruh item League of Legends satu per satu, lengkap dengan script crawling otomatis langsung dari Wiki resmi.

---

## 🌟 Fitur Aplikasi Web (Vite + Vanilla JS)

- **Focus Card Reader**: Tampilan fokus 1 kartu per item di mobile untuk memahami efek dan status item secara mendalam tanpa distraksi.
- **Navigasi Intuitif**:
  - Tombol **Prev / Next** di sticky bottom navigation.
  - Counter nomor item aktif (misal `15 / 84`).
  - Dukungan **Touch Swipe Kiri / Kanan** di perangkat mobile / layar sentuh.
  - Dukungan tombol panah keyboard (**Left / Right Arrow**) di desktop.
- **Pohon Resep & Builds Into Interaktif**:
  - Komponen item dapat diklik untuk langsung berpindah ke item tersebut.
  - Menampilkan daftar item yang dapat dibuat dari komponen yang sedang dilihat (*Builds Into*).
- **Filter Cepat**:
  - Filter Mode Game: **Semua**, **ARAM**, **Summoner's Rift (5v5)**, **Arena**.
  - Filter Role / Kelas: **Fighter**, **Marksman**, **Assassin**, **Mage**, **Tank**, **Support**.
  - **Pencarian Instan**: Cari berdasarkan nama item, efek, atau status.
- **Quick Item Drawer**: Bottom sheet modal untuk melihat dan melompat cepat ke item mana saja.

---

## 🚀 Menjalankan Aplikasi Web Secara Lokal

Pastikan [Node.js](https://nodejs.org/) sudah terinstal:

```bash
# 1. Install dependencies
npm install

# 2. Jalankan development server
npm run dev

# 3. Build untuk production
npm run build
```

---

## 🕷️ Script Crawler Data Item (`crawl-items/`)

Mengambil data 330+ item terbaru dari [LoL Wiki](https://wiki.leagueoflegends.com/en-us/List_of_items) menggunakan **Pure Python Standard Library** (tanpa `pip install`):

```bash
# Menjalankan crawler
py crawl-items/crawler.py

# Menjalankan unit tests crawler
py -m unittest discover crawl-items/
```

Hasil crawler tersimpan di [`crawl-items/items.json`](crawl-items/items.json).

---

## 📂 Struktur Project

```
lol-aram/
├── crawl-items/
│   ├── crawler.py         # Script crawler data item
│   ├── test_crawler.py    # Unit test parser & sanitizer
│   ├── README.md          # Dokumentasi crawler
│   └── items.json         # Dataset 333 items LoL
├── src/
│   ├── style.css          # Minimalist dark theme design system
│   └── main.js            # Controller, state, filter, & renderers
├── docs/
│   └── superpowers/       # Spesifikasi desain dan implementasi
├── index.html             # Entry point HTML
├── package.json           # Konfigurasi npm & Vite
├── vite.config.js         # Konfigurasi Vite
└── .gitignore             # File ignore git
```
