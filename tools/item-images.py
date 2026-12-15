#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""Cuts the item images shown on detail pages out of sprite sheets exported from the game.

In the game, with Content Patcher installed and a save loaded, run in the SMAPI console:
    patch export Maps/springobjects
    patch export TileSheets/Objects_2
    patch export Data/Objects
Then, on the Mac that runs the site:
    tools/item-images.py "<the 'patch export' folder>"

The images are ConcernedApe's, so they go to the app's own folder, never into this repository.
"""
import json
import re
import sys
from pathlib import Path

from PIL import Image

CATALOG = Path(__file__).resolve().parent.parent / "src/main/resources/catalog"
OUT = Path.home() / "Library/Application Support/valley-log/item-images"
SIZE = 16


def key(text):
    """Compares names whatever separates their parts: "Maps/springobjects" and "Maps_springobjects"."""
    return re.sub(r"[^a-z0-9]", "", text.lower())


def find(folder, asset, suffix):
    last = key(re.split(r"[\\/]", asset)[-1])
    for path in sorted(folder.rglob("*" + suffix)):
        if key(path.stem) in (key(asset), last):
            return path
    return None


def main():
    if len(sys.argv) not in (2, 3):
        sys.exit(__doc__)
    folder = Path(sys.argv[1]).expanduser()
    out = Path(sys.argv[2]).expanduser() if len(sys.argv) == 3 else OUT
    data = find(folder, "Data/Objects", ".json")
    if not data:
        sys.exit(f"No export of Data/Objects in {folder}")
    objects = json.loads(data.read_text(encoding="utf-8-sig"))

    ids = {e["id"] for name in ("fish", "museum", "cooking", "shipping")
           for e in json.loads((CATALOG / f"{name}.json").read_text(encoding="utf-8"))}
    sheets, missing, written = {}, [], 0
    out.mkdir(parents=True, exist_ok=True)
    for item_id in sorted(ids):
        item = objects.get(item_id)
        if not item:
            missing.append(f"{item_id} (not in Data/Objects)")
            continue
        asset = item.get("Texture") or "Maps/springobjects"
        if asset not in sheets:
            path = find(folder, asset, ".png")
            sheets[asset] = Image.open(path).convert("RGBA") if path else None
        sheet = sheets[asset]
        if sheet is None:
            missing.append(f"{item_id} (no export of {asset})")
            continue
        columns = sheet.width // SIZE
        x, y = item["SpriteIndex"] % columns * SIZE, item["SpriteIndex"] // columns * SIZE
        sprite = sheet.crop((x, y, x + SIZE, y + SIZE))
        if y + SIZE > sheet.height or not sprite.getbbox():
            missing.append(f"{item_id} (empty in {asset})")
            continue
        sprite.save(out / f"{item_id}.png", optimize=True)
        written += 1
    print(f"{written} of {len(ids)} images written to {out}")
    if missing:
        print("Missing:", *missing, sep="\n  ")


main()
