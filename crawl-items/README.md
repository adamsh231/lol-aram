# League of Legends Items Crawler

Script crawler sederhana, ringan, dan cepat untuk mengambil seluruh data item League of Legends dari Wiki ([List of items](https://wiki.leagueoflegends.com/en-us/List_of_items)) dan menyimpannya dalam format JSON.

## Fitur
- **Pure Python Standard Library**: Tanpa dependensi pihak ketiga (`pip install` tidak diperlukan).
- **Data Lengkap & Akurat**: Mengambil ID, nama, tier, tipe item, status/stats, efek aktif/pasif, biaya beli & jual, resep (`recipe`), mode game (`classic_sr`, `aram`, `arena`, `nexus_blitz`), kategori, dan URL icon.
- **Pembersihan Wikitext**: Otomatis membersihkan tag template wikitext menjadi teks deskripsi yang rapi dan mudah dibaca.
- **Eksekusi Cepat**: Mengambil seluruh 330+ item dalam 1 request via MediaWiki API.

## Cara Menjalankan

### 1. Crawl Data Item ke JSON
```bash
# Menjalankan crawler default (menyimpan ke crawl-items/items.json)
py crawl-items/crawler.py

# Atau tentukan path file output khusus
py crawl-items/crawler.py custom_items.json
```

### 2. Download Gambar Icon Item (Concurrency + Max 5x Retry)
```bash
# Menjalankan downloader default (menyimpan langsung ke public/images/)
py crawl-items/download_images.py

# Opsi kustomisasi workers & retries
py crawl-items/download_images.py --workers 4 --max-retries 5 --delay 0.1
```

## Menjalankan Unit Tests

```bash
# Test crawler & test image downloader
py -m unittest discover crawl-items/
```

## Struktur Data JSON (`items.json`)

Contoh data output:

```json
{
  "id": 8020,
  "name": "Abyssal Mask",
  "tier": 3,
  "type": ["Legendary"],
  "stats": {
    "ah": 15,
    "hp": 350,
    "mr": 45
  },
  "stats_formatted": {
    "Ability Haste": 15,
    "Health": 350,
    "Magic Resistance": 45
  },
  "effects": [
    {
      "type": "passive",
      "name": "Unmake",
      "unique": true,
      "description": "Enemy champions within 700 units of you become cursed, causing them to receive 12% increased magic damage from all sources."
    }
  ],
  "recipe": ["Kindlegem", "Negatron Cloak"],
  "buy": 2650,
  "sell": 1855,
  "modes": {
    "classic_sr": true,
    "aram": true,
    "arena": true,
    "nexus_blitz": true
  },
  "categories": ["tank", "support"],
  "icon": "https://wiki.leagueoflegends.com/en-us/Special:FilePath/Abyssal_Mask_item.png"
}
```
