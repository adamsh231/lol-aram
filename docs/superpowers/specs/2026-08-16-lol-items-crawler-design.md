# Design Spec: LoL Wiki Items Crawler

## Overview
A lightweight, fast, and dependency-free Python script located in `crawl-items/` that fetches and processes League of Legends item data from the official Wiki (`https://wiki.leagueoflegends.com`) into a structured, clean `items.json` file.

## Key Requirements & Constraints
- **Location**: `crawl-items/crawler.py` and output `crawl-items/items.json`.
- **Runtime**: Python 3 standard library (`urllib.request`, `json`, `re`, `pathlib`, `sys`). No `pip install` required.
- **Scope**: Extract all items, IDs, tiers, types, stats, active/passive descriptions, recipes, costs, game mode availability, and categories.
- **Simplicity**: No overkill architectures, single self-contained script with clean functions.

## Architecture & Data Flow

```
MediaWiki API (Module:ItemData/data)
               │
               ▼ (HTTP GET via urllib)
Raw Lua Table Data
               │
               ▼ (Regex / Tokenizer Lua Parser)
Python Dictionary Structure
               │
               ▼ (Text Sanitization & Schema Normalization)
Clean Items List
               │
               ▼ (json.dump)
crawl-items/items.json
```

## Data Schema (`items.json`)

```json
[
  {
    "id": 8020,
    "name": "Abyssal Mask",
    "tier": 3,
    "type": ["Legendary"],
    "buy": 2650,
    "sell": 1855,
    "recipe": ["Kindlegem", "Negatron Cloak"],
    "stats": {
      "ah": 15,
      "hp": 350,
      "mr": 45
    },
    "effects": [
      {
        "type": "passive",
        "name": "Unmake",
        "unique": true,
        "description": "Enemy champions within 700 units of you become cursed, causing them to receive 12% increased magic damage from all sources."
      }
    ],
    "modes": {
      "classic_sr": true,
      "aram": true,
      "arena": true,
      "nexus_blitz": true
    },
    "menu": ["tank", "support"],
    "icon": "https://wiki.leagueoflegends.com/en-us/Special:FilePath/Abyssal_Mask_item.png"
  }
]
```

## Text Sanitization
MediaWiki wikitext templates are stripped and converted to clean readable strings:
- `{{as|12% increased magic damage|magic damage}}` -> `12% increased magic damage`
- `{{tip|sight}}` -> `sight`
- `[[Champion gold bounties|gold bounty]]` -> `gold bounty`
- `'''base'''` -> `base`
- `''Empowered''` -> `Empowered`

## Verification Plan
1. Run `py crawl-items/crawler.py` (or `python crawl-items/crawler.py`).
2. Verify `crawl-items/items.json` is generated with valid JSON syntax.
3. Validate item count (>200 items) and check sample items (e.g. `Abyssal Mask`, `Infinity Edge`, `Boots of Swiftness`) for complete stats and clean description text.
