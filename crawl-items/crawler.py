"""
League of Legends Wiki Item Crawler
Fetches item data from wiki.leagueoflegends.com (Module:ItemData/data)
corresponding to https://wiki.leagueoflegends.com/en-us/List_of_items
and transforms it into a clean, structured JSON file.
"""

import json
import re
import shutil
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union

WIKI_API_URL = "https://wiki.leagueoflegends.com/en-us/api.php"
PAGE_TITLE = "Module:ItemData/data"
DEFAULT_OUTPUT_FILE = Path(__file__).resolve().parent / "items.json"
USER_AGENT = "curl/8.4.0"

# Standard stat key mappings for readability
STAT_NAMES = {
    "ad": "Attack Damage",
    "ap": "Ability Power",
    "hp": "Health",
    "armor": "Armor",
    "mr": "Magic Resistance",
    "ah": "Ability Haste",
    "as": "Attack Speed",
    "crit": "Critical Strike Chance (%)",
    "critdamage": "Critical Strike Damage (%)",
    "lifesteal": "Life Steal (%)",
    "msflat": "Movement Speed (Flat)",
    "ms": "Movement Speed (%)",
    "mana": "Mana",
    "mp5": "Mana Regen / 5s",
    "hp5": "Health Regen / 5s",
    "hp5flat": "Health Regen (Flat)",
    "mpen": "Magic Penetration (%)",
    "mpenflat": "Magic Penetration (Flat)",
    "lethality": "Lethality",
    "armorpen": "Armor Penetration (%)",
    "gp10": "Gold / 10s",
    "hsp": "Heal and Shield Power (%)",
    "omnivamp": "Omnivamp (%)",
    "tenacity": "Tenacity (%)",
}


def clean_wikitext(text: str) -> str:
    """
    Sanitize MediaWiki wikitext templates, links, and formatting tags
    into clean, human-readable plain text.
    """
    if not isinstance(text, str):
        return text

    # Remove HTML tags (keep text inside)
    text = re.sub(r"<br\s*/?>", " ", text, flags=re.IGNORECASE)
    text = re.sub(r"</?[a-zA-Z0-9]+(?:\s+[^>]*)?>", "", text)

    # Convert wiki links [[Target|Label]] -> Label, [[Target]] -> Target
    text = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", r"\1", text)

    # Convert bold / italic markers '''text''' -> text, ''text'' -> text
    text = re.sub(r"'{2,5}(.*?)'{2,5}", r"\1", text)

    # Handle nested wiki templates {{...}}
    for _ in range(5):
        def _replace_template(match: re.Match) -> str:
            content = match.group(1).strip()
            parts = [p.strip() for p in content.split("|")]
            tname = parts[0].lower() if parts else ""

            if tname in ("as", "tip", "sti", "ui", "ii", "cai", "bi", "ci", "g", "item_icon"):
                args = [p for p in parts[1:] if "=" not in p]
                return args[0] if args else ""
            elif tname == "tt":
                args = [p for p in parts[1:] if "=" not in p]
                if len(args) >= 2:
                    return f"{args[0]} ({args[1]})"
                return args[0] if args else ""
            elif tname == "fd":
                args = [p for p in parts[1:] if "=" not in p]
                return args[0] if args else ""
            elif tname == "rd":
                args = [p for p in parts[1:] if "=" not in p]
                if len(args) >= 2:
                    return f"{args[0]} (melee) / {args[1]} (ranged)"
                return args[0] if args else ""
            elif tname == "pp":
                args = [p for p in parts[1:] if "=" not in p]
                return args[0] if args else ""
            elif tname == "ap":
                args = [p for p in parts[1:] if "=" not in p]
                return args[0] if args else ""
            else:
                args = [p for p in parts[1:] if "=" not in p]
                return args[0] if args else ""

        new_text = re.sub(r"\{\{([^{}]+)\}\}", _replace_template, text)
        if new_text == text:
            break
        text = new_text

    # Clean leftover curly braces and duplicate spaces
    text = re.sub(r"[{}]", "", text)
    text = re.sub(r"\s+", " ", text).strip()

    # Convert '=>' upgrade/evolution symbol to star upgrade icon
    if text.startswith("=>"):
        text = f"⭐ Upgrade: {text[2:].strip()}"
    elif "=>" in text:
        text = text.replace("=>", " ⭐ ")

    return text


class LuaTokenizer:
    """Tokenize a Lua table string into basic tokens."""

    TOKEN_RE = re.compile(
        r"""
        (?P<COMMENT>--[^\n]*) |
        (?P<STRING>"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*') |
        (?P<NUMBER>-?(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)) |
        (?P<BOOLEAN>\b(?:true|false)\b) |
        (?P<NIL>\bnil\b) |
        (?P<KEYWORD>\b(?:return|local)\b) |
        (?P<IDENT>[a-zA-Z_][a-zA-Z0-9_]*) |
        (?P<SYMBOL>[{}\[\]=,;]) |
        (?P<WS>\s+) |
        (?P<UNKNOWN>.)
        """,
        re.VERBOSE,
    )

    def __init__(self, text: str):
        self.tokens: List[Tuple[str, str]] = []
        for match in self.TOKEN_RE.finditer(text):
            kind = match.lastgroup
            val = match.group()
            if kind in ("WS", "COMMENT"):
                continue
            elif kind == "UNKNOWN":
                continue
            self.tokens.append((kind, val))
        self.pos = 0

    def peek(self) -> Optional[Tuple[str, str]]:
        if self.pos < len(self.tokens):
            return self.tokens[self.pos]
        return None

    def next(self) -> Optional[Tuple[str, str]]:
        tok = self.peek()
        if tok:
            self.pos += 1
        return tok

    def expect(self, expected_val: str) -> None:
        tok = self.next()
        if not tok or tok[1] != expected_val:
            raise ValueError(f"Expected '{expected_val}', got {tok} at position {self.pos}")


class LuaParser:
    """Parse Lua table tokens into Python dict/list/primitives."""

    def __init__(self, tokenizer: LuaTokenizer):
        self.tok = tokenizer

    def parse(self) -> Any:
        tok = self.tok.peek()
        if not tok:
            return None
        if tok[0] == "KEYWORD" and tok[1] == "return":
            self.tok.next()
        return self.parse_value()

    def parse_value(self) -> Any:
        tok = self.tok.peek()
        if not tok:
            return None

        kind, val = tok

        if kind == "STRING":
            self.tok.next()
            inner = val[1:-1]
            try:
                return json.loads(f'"{inner}"')
            except Exception:
                return (
                    inner.replace('\\"', '"')
                    .replace("\\'", "'")
                    .replace("\\n", "\n")
                    .replace("\\t", "\t")
                    .replace("\\\\", "\\")
                )

        elif kind == "NUMBER":
            self.tok.next()
            if "." in val or "e" in val or "E" in val:
                return float(val)
            if val.startswith("0x") or val.startswith("-0x"):
                return int(val, 16)
            return int(val)

        elif kind == "BOOLEAN":
            self.tok.next()
            return val == "true"

        elif kind == "NIL":
            self.tok.next()
            return None

        elif kind == "SYMBOL" and val == "{":
            return self.parse_table()

        elif kind == "IDENT":
            self.tok.next()
            return val

        else:
            self.tok.next()
            return val

    def parse_table(self) -> Union[Dict[str, Any], List[Any]]:
        self.tok.expect("{")
        dict_items: Dict[str, Any] = {}
        list_items: List[Any] = []
        is_dict = False

        while True:
            tok = self.tok.peek()
            if not tok or (tok[0] == "SYMBOL" and tok[1] == "}"):
                break

            # Check for key = value (either [key] = val or ident = val)
            if tok[0] == "SYMBOL" and tok[1] == "[":
                is_dict = True
                self.tok.next()  # consume '['
                key = self.parse_value()
                self.tok.expect("]")
                self.tok.expect("=")
                value = self.parse_value()
                dict_items[str(key)] = value
            elif tok[0] == "IDENT":
                next_tok = (
                    self.tok.tokens[self.tok.pos + 1]
                    if self.tok.pos + 1 < len(self.tok.tokens)
                    else None
                )
                if next_tok and next_tok[0] == "SYMBOL" and next_tok[1] == "=":
                    is_dict = True
                    key = self.tok.next()[1]
                    self.tok.expect("=")
                    value = self.parse_value()
                    dict_items[key] = value
                else:
                    value = self.parse_value()
                    list_items.append(value)
            else:
                value = self.parse_value()
                list_items.append(value)

            # Consume optional comma or semicolon
            next_tok = self.tok.peek()
            if next_tok and next_tok[0] == "SYMBOL" and next_tok[1] in (",", ";"):
                self.tok.next()

        self.tok.expect("}")
        return dict_items if is_dict else list_items


def parse_lua_table(lua_code: str) -> Dict[str, Any]:
    """Parse Lua return table code into a Python dict."""
    tokenizer = LuaTokenizer(lua_code)
    parser = LuaParser(tokenizer)
    res = parser.parse()
    return res if isinstance(res, dict) else {}


def fetch_item_data() -> str:
    """Fetch Module:ItemData/data content from League of Legends Wiki API with curl fallback."""
    params = {
        "action": "query",
        "titles": PAGE_TITLE,
        "prop": "revisions",
        "rvslots": "*",
        "rvprop": "content",
        "format": "json",
    }
    url = f"{WIKI_API_URL}?{urllib.parse.urlencode(params)}"

    data = None
    # 1. Try standard urllib with user-agent
    try:
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except Exception as e:
        # 2. Fallback to system curl if available
        if shutil.which("curl"):
            cmd = ["curl", "-s", "-A", USER_AGENT, url]
            proc = subprocess.run(cmd, capture_output=True, text=True, check=True)
            data = json.loads(proc.stdout)
        else:
            raise RuntimeError(f"Failed to fetch wiki data via urllib and curl not found: {e}")

    if data:
        pages = data.get("query", {}).get("pages", {})
        for _, page_info in pages.items():
            revisions = page_info.get("revisions", [])
            if revisions:
                main_slot = revisions[0].get("slots", {}).get("main", {})
                content = main_slot.get("*", "")
                if content:
                    return content

    raise RuntimeError(f"Could not retrieve content for {PAGE_TITLE}")


def transform_item(name: str, raw: Dict[str, Any]) -> Dict[str, Any]:
    """Transform a raw item dictionary into clean, formatted JSON structure."""
    item_id = raw.get("id")
    tier = raw.get("tier")
    item_type = raw.get("type", [])
    if isinstance(item_type, str):
        item_type = [item_type]

    # Clean types (replace => with star upgrade icon)
    clean_types = []
    for t in item_type:
        if isinstance(t, str):
            if t.startswith("=>"):
                clean_types.append(f"⭐ Upgrade: {t[2:].strip()}")
            else:
                clean_types.append(t)
    item_type = clean_types

    # Process stats
    raw_stats = raw.get("stats", {})
    stats = {}
    stats_formatted = {}
    if isinstance(raw_stats, dict):
        for k, v in raw_stats.items():
            val = v
            if isinstance(v, str):
                try:
                    val = float(v) if "." in v else int(v)
                except ValueError:
                    val = clean_wikitext(v)
            stats[k] = val
            stat_label = STAT_NAMES.get(k, k.replace("_", " ").title())
            stats_formatted[stat_label] = val

    # Process effects (passives, actives, consumable effects)
    effects_list: List[Dict[str, Any]] = []
    raw_effects = raw.get("effects", {})

    if isinstance(raw_effects, dict):
        for eff_key, eff_val in raw_effects.items():
            eff_type = (
                "passive"
                if eff_key.startswith("pass")
                else ("active" if eff_key.startswith("act") else eff_key)
            )
            if isinstance(eff_val, dict):
                raw_eff_name = clean_wikitext(eff_val.get("name", ""))
                eff_desc = clean_wikitext(eff_val.get("description", ""))
                eff_name = raw_eff_name
                if raw_eff_name.lower() == "pass" and ("upgrade" in eff_desc.lower() or "⭐" in eff_desc):
                    eff_name = "⭐ Evolusi Item"

                effect_entry: Dict[str, Any] = {
                    "type": eff_type,
                    "name": eff_name,
                    "unique": eff_val.get("unique", False),
                    "description": eff_desc,
                }
                if "cd" in eff_val:
                    effect_entry["cooldown"] = clean_wikitext(str(eff_val["cd"]))
                if "range" in eff_val:
                    effect_entry["range"] = clean_wikitext(str(eff_val["range"]))
                if "charges" in eff_val:
                    effect_entry["charges"] = clean_wikitext(str(eff_val["charges"]))
                effects_list.append(effect_entry)
            elif isinstance(eff_val, str):
                effects_list.append({
                    "type": eff_type,
                    "name": eff_key.capitalize(),
                    "description": clean_wikitext(eff_val),
                })

    # Process modes
    raw_modes = raw.get("modes", {})
    modes: Dict[str, bool] = {}
    if isinstance(raw_modes, dict):
        modes = {
            "classic_sr": bool(raw_modes.get("classic sr 5v5", False)),
            "aram": bool(raw_modes.get("aram", False)),
            "arena": bool(raw_modes.get("ar", False)),
            "nexus_blitz": bool(raw_modes.get("nb", False)),
        }

    # Process recipe
    raw_recipe = raw.get("recipe", [])
    if isinstance(raw_recipe, str):
        recipe = [raw_recipe]
    elif isinstance(raw_recipe, list):
        recipe = [str(r) for r in raw_recipe]
    else:
        recipe = []

    # Process menu / categories
    raw_menu = raw.get("menu", {})
    categories: List[str] = []
    if isinstance(raw_menu, dict):
        categories = [k for k, v in raw_menu.items() if v]
    elif isinstance(raw_menu, list):
        categories = [str(c) for c in raw_menu]

    # Process gold costs
    buy_cost = raw.get("buy")
    sell_cost = raw.get("sell")

    if isinstance(buy_cost, str):
        if buy_cost.startswith("=>"):
            buy_cost = f"⭐ Upgrade: {buy_cost[2:].strip()}"
        else:
            try:
                buy_cost = int(buy_cost)
            except ValueError:
                pass

    if isinstance(sell_cost, str):
        if sell_cost.startswith("=>"):
            sell_cost = f"⭐ Upgrade: {sell_cost[2:].strip()}"
        else:
            try:
                sell_cost = int(sell_cost)
            except ValueError:
                pass

    # Safe icon URL
    safe_name = urllib.parse.quote(name.replace(" ", "_"))
    icon_url = f"https://wiki.leagueoflegends.com/en-us/Special:FilePath/{safe_name}_item.png"

    result = {
        "id": item_id,
        "name": name,
        "tier": tier,
        "type": item_type,
        "stats": stats,
        "stats_formatted": stats_formatted,
        "effects": effects_list,
        "recipe": recipe,
        "buy": buy_cost,
        "sell": sell_cost,
        "modes": modes,
        "categories": categories,
        "icon": icon_url,
    }

    # Optional metadata fields
    if "caption" in raw and raw["caption"]:
        result["caption"] = clean_wikitext(raw["caption"])
    if "limit" in raw and raw["limit"]:
        result["limit"] = clean_wikitext(raw["limit"])

    return result


def crawl_and_save(output_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    """Execute the full crawl, parse, transform, and save process."""
    dest = output_path or DEFAULT_OUTPUT_FILE
    print(f"[*] Fetching item data from {PAGE_TITLE} via Wiki API...")
    lua_code = fetch_item_data()

    print("[*] Parsing Lua data table...")
    raw_data = parse_lua_table(lua_code)
    print(f"[*] Parsed {len(raw_data)} raw item entries.")

    print("[*] Transforming and sanitizing item data...")
    transformed_items = []
    for item_name, item_dict in raw_data.items():
        if isinstance(item_dict, dict):
            item = transform_item(item_name, item_dict)
            transformed_items.append(item)

    # Sort items by tier (descending) and name (alphabetical)
    transformed_items.sort(key=lambda x: (-(x.get("tier") or 0), x.get("name") or ""))

    dest.parent.mkdir(parents=True, exist_ok=True)
    print(f"[*] Saving {len(transformed_items)} items to {dest}...")
    with open(dest, "w", encoding="utf-8") as f:
        json.dump(transformed_items, f, indent=2, ensure_ascii=False)

    print(f"[OK] Successfully exported {len(transformed_items)} items to {dest}!")
    return transformed_items


if __name__ == "__main__":
    out_file = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_OUTPUT_FILE
    crawl_and_save(out_file)
