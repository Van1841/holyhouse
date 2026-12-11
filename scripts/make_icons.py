"""Builds the Android launcher icons and splash screens from one of the ghost faces.

  python scripts/make_icons.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "android" / "app" / "src" / "main" / "res"
FACE = Image.open(ROOT / "public" / "assets" / "ghosts" / "ghost_face_hall.webp").convert("RGBA")


def backdrop(w, h):
    """Black with a deep red glow in the middle."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt((xx - w / 2) ** 2 + (yy - h / 2) ** 2) / (min(w, h) * 0.62)
    t = np.clip(1 - d, 0, 1)[:, :, None]
    rgb = np.array([8, 0, 0]) + t * np.array([150, 4, 4])
    return Image.fromarray(rgb.astype(np.uint8)).convert("RGBA")


def with_face(img, scale):
    size = round(min(img.size) * scale)
    face = FACE.resize((size, size), Image.LANCZOS)
    img.alpha_composite(face, ((img.width - size) // 2, (img.height - size) // 2))
    return img


for path in RES.glob("mipmap-*/ic_launcher*.png"):
    w, h = Image.open(path).size
    if path.stem == "ic_launcher_foreground":
        # adaptive icons crop the outer third, so keep the face well inside
        with_face(Image.new("RGBA", (w, h)), 0.72).save(path)
        continue
    icon = with_face(backdrop(w, h), 1.05)
    if path.stem == "ic_launcher_round":
        mask = Image.new("L", (w * 4, h * 4))
        ImageDraw.Draw(mask).ellipse((0, 0, w * 4, h * 4), fill=255)
        icon.putalpha(mask.resize((w, h), Image.LANCZOS))
    icon.save(path)

for path in RES.glob("drawable*/splash.png"):
    w, h = Image.open(path).size
    with_face(backdrop(w, h), 0.55).convert("RGB").save(path)

(RES / "values" / "ic_launcher_background.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
    '    <color name="ic_launcher_background">#2A0000</color>\n</resources>\n',
    encoding="utf-8",
)
print("icons and splash screens written")
