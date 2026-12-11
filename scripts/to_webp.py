"""
Shrinks the ghost and puppet PNGs to WebP so the game loads quickly.
Run after prepare_ghosts.py, make_puppets.py or make_back.py: python scripts/to_webp.py
"""
import json
from pathlib import Path

from PIL import Image

ASSETS = Path(__file__).resolve().parent.parent / "public" / "assets"
for folder in ("ghosts", "puppets"):
    for png in (ASSETS / folder).glob("*.png"):
        Image.open(png).save(png.with_suffix(".webp"), quality=90, alpha_quality=95, method=6)
        png.unlink()
rig = ASSETS / "puppets" / "rig.json"
rig.write_text(rig.read_text().replace('.png"', '.webp"'))
