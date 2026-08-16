"""
LoL Wiki Item Image Downloader with Concurrency & Max 5x Retries
Downloads all item icons from items.json into the local images directory.
Uses Python standard library (concurrent.futures, urllib) with rate-limit handling.
"""

import argparse
import concurrent.futures
import json
import random
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

USER_AGENT = "curl/8.4.0"
DEFAULT_INPUT_FILE = Path(__file__).resolve().parent / "items.json"
DEFAULT_IMAGES_DIR = Path(__file__).resolve().parent.parent / "public" / "images"
MAX_RETRIES = 5
DEFAULT_WORKERS = 3
TIMEOUT_SECONDS = 15


def sanitize_filename(name: str) -> str:
    """
    Sanitize item name or URL path to a safe local filename for all OSes.
    Removes invalid characters: < > : " / \\ | ? *
    """
    clean = re.sub(r'[<>:"/\\|?*]', '_', name)
    clean = clean.strip().strip('.')
    return clean or "item"


def get_image_filename_from_item(item: Dict[str, Any]) -> str:
    """
    Generate a clean, consistent filename for an item's icon.
    """
    icon_url = item.get("icon", "")
    if "Special:FilePath/" in icon_url:
        raw_name = icon_url.split("Special:FilePath/")[-1]
        decoded = urllib.parse.unquote(raw_name)
        return sanitize_filename(decoded)

    item_name = item.get("name", f"item_{item.get('id', 'unknown')}")
    safe_name = sanitize_filename(item_name)
    return f"{safe_name}.png"


def download_with_curl(url: str, dest_path: Path) -> bool:
    """
    Fallback download using system curl.exe if available.
    """
    curl_bin = shutil.which("curl") or shutil.which("curl.exe")
    if not curl_bin:
        return False

    cmd = [
        curl_bin,
        "-s",
        "-L",
        "-A", USER_AGENT,
        "--max-time", "15",
        "-o", str(dest_path),
        url,
    ]
    try:
        res = subprocess.run(cmd, capture_output=True, timeout=20)
        return res.returncode == 0 and dest_path.exists() and dest_path.stat().st_size > 0
    except Exception:
        return False


def download_single_image(
    url: str,
    dest_path: Path,
    max_retries: int = MAX_RETRIES,
    timeout: int = TIMEOUT_SECONDS,
    delay: float = 0.15,
) -> Tuple[bool, str, int]:
    """
    Download a single image with up to max_retries attempts and rate-limit backoff.
    Returns: (success: bool, message: str, attempts_used: int)
    """
    if not url:
        return False, "URL icon kosong", 0

    dest_path.parent.mkdir(parents=True, exist_ok=True)

    if delay > 0:
        time.sleep(delay + random.uniform(0.02, 0.08))

    for attempt in range(1, max_retries + 1):
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": USER_AGENT,
                    "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
                },
            )
            with urllib.request.urlopen(req, timeout=timeout) as response:
                if response.status == 200:
                    data = response.read()
                    if len(data) > 0:
                        dest_path.write_bytes(data)
                        return True, f"Berhasil ({len(data)} bytes)", attempt
                    else:
                        raise ValueError("Data gambar 0 byte")
                else:
                    raise urllib.error.HTTPError(
                        url, response.status, f"HTTP Status {response.status}", response.headers, None
                    )

        except urllib.error.HTTPError as http_err:
            if http_err.code == 429:
                sleep_time = (2.0 * attempt) + random.uniform(0.5, 1.5)
                time.sleep(sleep_time)
            elif attempt < max_retries:
                time.sleep(1.0 * attempt)
            else:
                if download_with_curl(url, dest_path):
                    return True, "Berhasil via fallback curl", attempt
                return False, f"HTTP Error {http_err.code} setelah {max_retries}x percobaan", attempt

        except Exception as err:
            if attempt < max_retries:
                sleep_time = (0.8 * attempt) + random.uniform(0.2, 0.5)
                time.sleep(sleep_time)
            else:
                if download_with_curl(url, dest_path):
                    return True, "Berhasil via fallback curl", attempt
                return False, f"Gagal setelah {max_retries}x percobaan: {str(err)}", attempt

    return False, f"Gagal setelah {max_retries}x percobaan", max_retries


def download_all_item_images(
    items_json_path: Path = DEFAULT_INPUT_FILE,
    output_dir: Path = DEFAULT_IMAGES_DIR,
    max_workers: int = DEFAULT_WORKERS,
    max_retries: int = MAX_RETRIES,
    delay: float = 0.15,
    skip_existing: bool = True,
) -> Dict[str, Any]:
    """
    Download all item images concurrently with retries.
    """
    if not items_json_path.exists():
        print(f"[ERROR] File {items_json_path} tidak ditemukan.", file=sys.stderr, flush=True)
        return {"total": 0, "success": 0, "failed": 0, "skipped": 0}

    with open(items_json_path, "r", encoding="utf-8") as f:
        items = json.load(f)

    output_dir.mkdir(parents=True, exist_ok=True)
    total_items = len(items)
    print(f"[*] Memulai download {total_items} icon item ke: {output_dir}", flush=True)
    print(f"[*] Concurrency: {max_workers} worker threads | Max Retry: {max_retries}x", flush=True)
    print("-" * 65, flush=True)

    tasks: List[Tuple[Dict[str, Any], Path, str]] = []
    skipped_count = 0

    for item in items:
        icon_url = item.get("icon", "")
        if not icon_url:
            continue

        filename = get_image_filename_from_item(item)
        dest_path = output_dir / filename

        if skip_existing and dest_path.exists() and dest_path.stat().st_size > 0:
            skipped_count += 1
            continue

        tasks.append((item, dest_path, icon_url))

    if skipped_count > 0:
        print(f"[*] {skipped_count} gambar sudah ada di disk (dilewati).", flush=True)

    success_count = skipped_count
    failed_items: List[Dict[str, Any]] = []
    start_time = time.time()
    completed_count = 0
    total_to_download = len(tasks)

    if total_to_download == 0:
        print(f"[OK] Semua {total_items} gambar sudah ada di disk!", flush=True)
        return {
            "total": total_items,
            "success": success_count,
            "failed": 0,
            "skipped": skipped_count,
            "duration": 0.0,
        }

    with concurrent.futures.ThreadPoolExecutor(max_workers=max_workers) as executor:
        future_to_item = {
            executor.submit(
                download_single_image, icon_url, dest_path, max_retries, TIMEOUT_SECONDS, delay
            ): (item, dest_path)
            for item, dest_path, icon_url in tasks
        }

        for future in concurrent.futures.as_completed(future_to_item):
            item, dest_path = future_to_item[future]
            item_name = item.get("name", "Unknown")
            completed_count += 1

            try:
                ok, msg, attempts = future.result()
                if ok:
                    success_count += 1
                    retry_info = f" (retry {attempts}x)" if attempts > 1 else ""
                    print(f"[{completed_count}/{total_to_download}] [OK] {item_name} -> {dest_path.name}{retry_info}", flush=True)
                else:
                    failed_items.append({"item": item_name, "error": msg})
                    print(f"[{completed_count}/{total_to_download}] [FAIL] {item_name}: {msg}", file=sys.stderr, flush=True)
            except Exception as exc:
                failed_items.append({"item": item_name, "error": str(exc)})
                print(f"[{completed_count}/{total_to_download}] [EXCEPTION] {item_name}: {exc}", file=sys.stderr, flush=True)

    duration = time.time() - start_time
    print("-" * 65, flush=True)
    print(f"[*] Selesai dalam {duration:.2f} detik", flush=True)
    print(f"[*] Berhasil : {success_count} / {total_items}", flush=True)
    print(f"[*] Gagal    : {len(failed_items)} / {total_items}", flush=True)

    if failed_items:
        print("\n[!] Daftar item yang gagal didownload:", flush=True)
        for fail in failed_items:
            print(f"  - {fail['item']}: {fail['error']}", flush=True)

    return {
        "total": total_items,
        "success": success_count,
        "failed": len(failed_items),
        "skipped": skipped_count,
        "duration": duration,
    }


def main():
    parser = argparse.ArgumentParser(description="Download League of Legends item icons concurrently with retries.")
    parser.add_argument(
        "--input",
        type=Path,
        default=DEFAULT_INPUT_FILE,
        help="Path ke file items.json (default: crawl-items/items.json)",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_IMAGES_DIR,
        help="Direktori penyimpanan gambar (default: crawl-items/images)",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=DEFAULT_WORKERS,
        help=f"Jumlah concurrent worker threads (default: {DEFAULT_WORKERS})",
    )
    parser.add_argument(
        "--max-retries",
        type=int,
        default=MAX_RETRIES,
        help=f"Maksimal retry jika gagal (default: {MAX_RETRIES})",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=0.15,
        help="Stagger delay per request in seconds (default: 0.15)",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Download ulang semua file meskipun sudah ada di disk",
    )

    args = parser.parse_args()
    results = download_all_item_images(
        items_json_path=args.input,
        output_dir=args.output,
        max_workers=args.workers,
        max_retries=args.max_retries,
        delay=args.delay,
        skip_existing=not args.force,
    )

    if results["failed"] > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
