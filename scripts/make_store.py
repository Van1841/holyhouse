"""Fills playstore/ with the icon, banner and screenshots for the Play listing.

Needs the screenshots in screenshots/store/ (1920x1080, HUD hidden).
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'playstore'
SHOTS = ROOT / 'screenshots' / 'store'
OUT.mkdir(exist_ok=True)

# the same face and red glow as the launcher icon
code = (ROOT / 'scripts' / 'make_icons.py').read_text(encoding='utf-8')
ns = {'__file__': str(ROOT / 'scripts' / 'make_icons.py')}
exec(code.split('for path in RES.glob')[0], ns)
ns['with_face'](ns['backdrop'](512, 512), 1.05).convert('RGB').save(OUT / 'icon-512.png')

Image.open(SHOTS / 'banner.png').convert('RGB').save(OUT / 'feature-1024x500.png')

names = ['title', 'aim', 'room_living', 'room_foyer', 'tour_portrait', 'tour_hers', 'forest_start', 'last_candle']
for i, name in enumerate(names, 1):
    Image.open(SHOTS / f'{name}.png').convert('RGB').save(OUT / f'screenshot-{i}.png')
