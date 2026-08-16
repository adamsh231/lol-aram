# LoL Items Crawler Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a lightweight Python crawler script in `crawl-items/` that fetches all item data from the League of Legends wiki and outputs clean, structured JSON to `crawl-items/items.json`.

**Architecture:** A standalone Python script using only standard library modules (`urllib.request`, `json`, `re`, `pathlib`, `unittest`). It fetches the authoritative `Module:ItemData/data` from the LoL Wiki API, parses and sanitizes wikitext into human-readable strings, and exports clean item objects.

**Architecture Diagram:**

```mermaid
graph TD
    A[LoL Wiki API: Module:ItemData/data] -->|urllib.request| B[crawler.py]
    B -->|Lua Parser & Wikitext Sanitizer| C[Item Data Transformer]
    C -->|json.dump| D[crawl-items/items.json]
```

**Tech Stack:** Python 3 standard library (`urllib.request`, `json`, `re`, `pathlib`, `unittest`).

## Global Constraints
- Target directory: `crawl-items/`
- Target URL: `https://wiki.leagueoflegends.com/en-us/List_of_items` / `https://wiki.leagueoflegends.com/en-us/api.php`
- No external pip dependencies required (pure standard library).
- `.gitignore` must ignore Python cache and IDE files.

---

### Task 1: Initialize Project Configuration & `.gitignore`

**Files:**
- Create: `.gitignore`

**Interfaces:**
- Produces: `.gitignore` containing rules for Python byte-cache and IDE artifacts.

- [ ] **Step 1: Write `.gitignore`**

```gitignore
__pycache__/
*.py[cod]
*$py.class
*.so
.Python
env/
venv/
ENV/
.idea/
.vscode/
*.swp
.DS_Store
```

- [ ] **Step 2: Verify `.gitignore` exists**

Run: `git status`
Expected: `.gitignore` tracked.

---

### Task 2: Build Lua & Wikitext Parser and Crawler in `crawl-items/crawler.py`

**Files:**
- Create: `crawl-items/crawler.py`
- Create: `crawl-items/test_crawler.py`

**Interfaces:**
- Produces:
  - `clean_wikitext(text: str) -> str`: Strips wiki tags like `{{as|...}}`, `{{tip|...}}`, `[[...]]`, `'''...'''`.
  - `parse_lua_table(lua_code: str) -> dict`: Parses Lua item dictionaries into Python dictionaries.
  - `fetch_item_data() -> str`: Downloads `Module:ItemData/data` from Wiki API.
  - `crawl_and_save(output_path: Path) -> list`: Orchestrates fetch, parse, transform, and JSON export.

- [ ] **Step 1: Write the unit tests in `crawl-items/test_crawler.py`**

```python
import unittest
from crawler import clean_wikitext, parse_lua_table, transform_item

class TestCrawler(unittest.TestCase):
    def test_clean_wikitext(self):
        sample = "Enemy champions within {{tt|700 units|center to edge}} of you become cursed, causing them to receive {{as|12% increased magic damage|magic damage}} from all sources."
        cleaned = clean_wikitext(sample)
        self.assertNotIn("{{", cleaned)
        self.assertIn("12% increased magic damage", cleaned)
        self.assertIn("700 units", cleaned)

    def test_clean_wikitext_links(self):
        sample = "Grants [[Champion gold bounties|gold bounty]] and '''base''' amount."
        cleaned = clean_wikitext(sample)
        self.assertEqual(cleaned, "Grants gold bounty and base amount.")

    def test_parse_lua_table(self):
        sample_lua = '''
        return {
            ["Abyssal Mask"] = {
                ["id"] = 8020,
                ["tier"] = 3,
                ["type"] = {"Legendary"},
                ["stats"] = {
                    ["ah"] = 15,
                    ["hp"] = 350,
                },
                ["recipe"] = {"Kindlegem", "Negatron Cloak"},
                ["buy"] = 2650,
            }
        }
        '''
        data = parse_lua_table(sample_lua)
        self.assertIn("Abyssal Mask", data)
        self.assertEqual(data["Abyssal Mask"]["id"], 8020)
        self.assertEqual(data["Abyssal Mask"]["stats"]["ah"], 15)
        self.assertEqual(data["Abyssal Mask"]["recipe"], ["Kindlegem", "Negatron Cloak"])

    def test_transform_item(self):
        raw_item = {
            "id": 8020,
            "tier": 3,
            "type": ["Legendary"],
            "stats": {"ah": 15, "hp": 350},
            "recipe": ["Kindlegem", "Negatron Cloak"],
            "buy": 2650,
            "effects": {
                "pass": {
                    "name": "Unmake",
                    "unique": True,
                    "description": "Receive {{as|12% increased magic damage}}."
                }
            }
        }
        transformed = transform_item("Abyssal Mask", raw_item)
        self.assertEqual(transformed["name"], "Abyssal Mask")
        self.assertEqual(transformed["id"], 8020)
        self.assertEqual(transformed["effects"][0]["name"], "Unmake")
        self.assertEqual(transformed["effects"][0]["description"], "Receive 12% increased magic damage.")

if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 2: Run test to verify it fails initially**

Run: `py -m unittest crawl-items/test_crawler.py`
Expected: FAIL (module `crawler` not found).

- [ ] **Step 3: Implement `crawl-items/crawler.py`**

Implement complete crawler with robust parser, wikitext sanitizer, API client, and CLI handler.

- [ ] **Step 4: Run tests to verify they pass**

Run: `py -m unittest crawl-items/test_crawler.py`
Expected: PASS all tests.

---

### Task 3: Execute Crawler and Verify `items.json` Output

**Files:**
- Output: `crawl-items/items.json`

- [ ] **Step 1: Execute `crawler.py`**

Run: `py crawl-items/crawler.py`
Expected: Crawler downloads data, parses items, and saves `crawl-items/items.json`.

- [ ] **Step 2: Validate `crawl-items/items.json`**

Check that:
1. `items.json` is non-empty and valid JSON.
2. Contains > 200 items.
3. Items have expected keys (`id`, `name`, `tier`, `type`, `stats`, `effects`, `recipe`, `buy`, `modes`, `icon`).
