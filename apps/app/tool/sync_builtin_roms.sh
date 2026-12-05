#!/bin/sh
# Copy source/*.nes into the Flutter asset folder and rewrite catalog.json.
# ROM binaries stay out of Git. An empty source directory writes an empty catalog.
set -eu
root=$(CDPATH= cd -- "$(dirname "$0")/../../.." && pwd)
source_dir="$root/source"
dest="$root/apps/app/assets/builtin"
mkdir -p "$dest/covers"
find "$dest" -maxdepth 1 -name '*.nes' -delete
find "$dest/covers" -mindepth 1 ! -name '.gitkeep' -delete
python3 - "$source_dir" "$dest" << 'PY'
import json, shutil, sys
from pathlib import Path

source = Path(sys.argv[1])
dest = Path(sys.argv[2])
known = {
    "dq-cn": ("勇者斗恶龙", "Dragon Quest"),
    "ff3-cn": ("最终幻想 III", "Final Fantasy III"),
    "hudsons-adventure-island-cn": ("冒险岛", "Adventure Island"),
    "nekketsu-fighting-legend-cn": ("热血格斗传说", "Nekketsu Fighting Legend"),
    "metal-gear": ("", "Metal Gear"),
    "snow-bros": ("", "Snow Bros"),
    "ninja-gaiden": ("", "Ninja Gaiden"),
    "super-mario-bros-3": ("", "Super Mario Bros 3"),
    "castlevania-ii-simons-quest": ("", "Castlevania II: Simon's Quest"),
    "double-dragon-ii-the-revenge": ("", "Double Dragon II: The Revenge"),
}
catalog = []
if source.is_dir():
    for rom in sorted(source.glob("*.nes")):
        stem = rom.stem
        shutil.copy2(rom, dest / rom.name)
        zh, en = known.get(stem, ("", stem))
        title = zh or en or stem
        cover = None
        covers = source / "covers"
        if covers.is_dir():
            for ext in (".png", ".jpg", ".jpeg", ".webp"):
                candidate = covers / f"{stem}{ext}"
                if candidate.is_file():
                    target = dest / "covers" / candidate.name
                    shutil.copy2(candidate, target)
                    cover = f"assets/builtin/covers/{candidate.name}"
                    break
        catalog.append({
            "id": stem,
            "title": title,
            "titleZh": zh,
            "titleEn": en,
            "romAsset": f"assets/builtin/{rom.name}",
            "coverAsset": cover,
        })
(dest / "catalog.json").write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"builtin games: {len(catalog)}")
PY
