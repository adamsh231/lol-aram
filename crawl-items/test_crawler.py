import unittest
import sys
from pathlib import Path

# Add current directory to path
sys.path.insert(0, str(Path(__file__).parent))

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
