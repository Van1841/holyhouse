"""Shrinks the pictures from scripts/make_shots.mjs into docs/ for the README."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs'
OUT.mkdir(exist_ok=True)
NAMES = ['title', 'levels', 'ghost_hall', 'ghost_close', 'ghost_stand', 'ghost_lunge', 'ghost_jeans', 'dining_ghost',
         'dining_table', 'outside', 'foyer', 'living', 'library', 'kitchen', 'music', 'her_room']
for name in NAMES:
    img = Image.open(ROOT / 'screenshots' / 'readme' / f'{name}.png').convert('RGB')
    img.resize((1280, 720), Image.LANCZOS).save(OUT / f'{name}.jpg', quality=84, optimize=True, progressive=True)
