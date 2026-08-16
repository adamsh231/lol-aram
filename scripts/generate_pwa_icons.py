"""
PWA & Web App Icon Asset Generator
Resizes user uploaded LoL Emblem icon into standardized PWA icons.
"""

from pathlib import Path
from PIL import Image

SOURCE_ICON = Path(r"C:\Users\AdamSH\.gemini\antigravity-ide\brain\aae9c1f0-435a-4e5b-b448-12837dbc317b\.user_uploaded\media_1786881055075.png")
PUBLIC_DIR = Path(__file__).resolve().parent.parent / "public"
ICONS_DIR = PUBLIC_DIR / "icons"

def generate_icons():
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    img = Image.open(SOURCE_ICON).convert("RGBA")
    
    # 1. Generate 512x512 with high quality Lanczos resampling
    icon_512 = img.resize((512, 512), getattr(Image, "Resampling", Image).LANCZOS)
    icon_512.save(ICONS_DIR / "icon-512.png", "PNG", optimize=True)
    print("[*] Generated public/icons/icon-512.png")
    
    # 2. Generate 192x192
    icon_192 = img.resize((192, 192), getattr(Image, "Resampling", Image).LANCZOS)
    icon_192.save(ICONS_DIR / "icon-192.png", "PNG", optimize=True)
    print("[*] Generated public/icons/icon-192.png")
    
    # 3. Generate 180x180 (Apple Touch Icon)
    icon_180 = img.resize((180, 180), getattr(Image, "Resampling", Image).LANCZOS)
    icon_180.save(ICONS_DIR / "icon-180.png", "PNG", optimize=True)
    print("[*] Generated public/icons/icon-180.png")
    
    # 4. Generate Header Brand Logo (64x64)
    logo = img.resize((64, 64), getattr(Image, "Resampling", Image).LANCZOS)
    logo.save(ICONS_DIR / "logo.png", "PNG", optimize=True)
    print("[*] Generated public/icons/logo.png")
    
    # 5. Favicon (PNG 32x32)
    fav_32 = img.resize((32, 32), getattr(Image, "Resampling", Image).LANCZOS)
    fav_32.save(PUBLIC_DIR / "favicon.png", "PNG", optimize=True)
    
    # 6. Favicon (ICO multi-resolution)
    img.save(PUBLIC_DIR / "favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
    print("[*] Generated public/favicon.ico and public/favicon.png")

if __name__ == "__main__":
    generate_icons()
