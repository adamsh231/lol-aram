"""
Unit tests for crawl-items/download_images.py
"""

import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parent))

from download_images import (
    download_single_image,
    get_image_filename_from_item,
    sanitize_filename,
)


class TestDownloadImages(unittest.TestCase):
    def test_sanitize_filename(self):
        self.assertEqual(sanitize_filename("Normal Item"), "Normal Item")
        self.assertEqual(sanitize_filename("Item: With <Invalid> Characters?*"), "Item_ With _Invalid_ Characters__")
        self.assertEqual(sanitize_filename("...Item..."), "Item")

    def test_get_image_filename_from_item(self):
        item_wiki = {
            "name": "Muramana",
            "icon": "https://wiki.leagueoflegends.com/en-us/Special:FilePath/Muramana_item.png",
        }
        self.assertEqual(get_image_filename_from_item(item_wiki), "Muramana_item.png")

        item_fallback = {
            "name": "Custom Item",
            "icon": "https://example.com/other.png",
        }
        self.assertEqual(get_image_filename_from_item(item_fallback), "Custom Item.png")

    def test_download_retry_logic_success_on_retry(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            dest_path = Path(tmpdir) / "test.png"

            # Mock urllib to fail on 1st attempt and succeed on 2nd
            mock_response = MagicMock()
            mock_response.status = 200
            mock_response.read.return_value = b"\x89PNGFakeImageBytes"
            mock_response.__enter__.return_value = mock_response

            with patch(
                "urllib.request.urlopen",
                side_effect=[Exception("Network timeout"), mock_response],
            ):
                ok, msg, attempts = download_single_image(
                    "https://example.com/test.png",
                    dest_path,
                    max_retries=3,
                    timeout=2,
                )

                self.assertTrue(ok)
                self.assertEqual(attempts, 2)
                self.assertTrue(dest_path.exists())
                self.assertEqual(dest_path.read_bytes(), b"\x89PNGFakeImageBytes")


if __name__ == "__main__":
    unittest.main()
