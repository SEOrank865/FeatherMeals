#!/usr/bin/env python3
"""Write ~800 px card thumbnails and WebP copies of site photos.

Original files stay in place for recipe and article heroes. Card markup
points at the -800 derivatives so listing pages download smaller files.
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
IMAGES = ROOT / "images"
MAX_WIDTH = 800
JPEG_QUALITY = 78
WEBP_QUALITY = 72


def card_paths(src: Path) -> tuple[Path, Path]:
    return src.with_name(src.stem + "-800.jpg"), src.with_name(src.stem + "-800.webp")


def make_card(src: Path) -> None:
    jpg_out, webp_out = card_paths(src)
    with Image.open(src) as im:
        im = im.convert("RGB")
        width, height = im.size
        if width > MAX_WIDTH:
            height = round(height * MAX_WIDTH / width)
            width = MAX_WIDTH
            im = im.resize((width, height), Image.Resampling.LANCZOS)
        im.save(jpg_out, "JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
        im.save(webp_out, "WEBP", quality=WEBP_QUALITY, method=6)
    print(f"{src.name:50} -> {jpg_out.name} {jpg_out.stat().st_size/1024:6.1f} KB  {webp_out.name} {webp_out.stat().st_size/1024:6.1f} KB")


def main() -> None:
    sources = sorted(
        p for p in IMAGES.iterdir()
        if p.suffix.lower() in {".jpg", ".jpeg"} and not p.stem.endswith("-800")
    )
    for src in sources:
        make_card(src)


if __name__ == "__main__":
    main()
