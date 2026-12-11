"""
Turns the raw ghost photos in art_source/ into game-ready transparent PNGs.

  python scripts/prepare_ghosts.py

Outputs (public/assets/ghosts/):
  ghost_stand / ghost_lunge / ghost_float / ghost_crawl  full body cut-outs (3D billboards)
  ghost_face_*                                            soft-edged faces (jump scare overlays)
  doll_rosie_0..2                                         the doll, smile slowly widening

Requires: pillow, numpy, opencv-python, rembg (model downloads once, free).
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageFilter
from rembg import new_session, remove

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art_source"
OUT = ROOT / "public" / "assets" / "ghosts"
OUT.mkdir(parents=True, exist_ok=True)

BODIES = {"1.png": "ghost_stand", "2.png": "ghost_lunge", "5.png": "ghost_float", "6.png": "ghost_crawl",
          "8.png": "ghost_creep", "9.png": "ghost_stalk"}
session = new_session("isnet-general-use")


def cutout(path):
    img = Image.open(path).convert("RGB")
    out = remove(img, session=session, post_process_mask=False)
    arr = np.array(out)
    a = arr[:, :, 3].astype(np.float32) / 255.0
    # Push faint haze to zero and keep soft veil/smoke edges.
    a = np.clip((a - 0.08) / 0.84, 0, 1)
    # Keep only the big connected blobs (drops stray bits of the room).
    solid = (a > 0.25).astype(np.uint8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(solid, 8)
    if n > 1:
        biggest = stats[1:, cv2.CC_STAT_AREA].max()
        keep = np.zeros_like(solid)
        for i in range(1, n):
            if stats[i, cv2.CC_STAT_AREA] > biggest * 0.04:
                keep[labels == i] = 1
        keep = cv2.dilate(keep, np.ones((15, 15), np.uint8))
        a *= keep
    arr[:, :, 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(arr)


def crop_to_alpha(img, pad=8):
    a = np.array(img)[:, :, 3]
    ys, xs = np.where(a > 12)
    box = (max(xs.min() - pad, 0), max(ys.min() - pad, 0),
           min(xs.max() + pad, img.width), min(ys.max() + pad, img.height))
    return img.crop(box)


def radial_fade(img, inner=0.55, outer=0.98, squash=1.0):
    """Soft oval alpha so a face can float on black without hard edges."""
    img = img.convert("RGBA")
    w, h = img.size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2 * squash)) ** 2)
    t = np.clip((outer - d) / (outer - inner), 0, 1)
    arr = np.array(img)
    arr[:, :, 3] = (t * t * (3 - 2 * t) * 255).astype(np.uint8)
    return Image.fromarray(arr)


def save(img, name):
    img.save(OUT / f"{name}.png", optimize=True)
    print("wrote", name, img.size)


# ---------- full body ghosts ----------
for src, name in BODIES.items():
    img = crop_to_alpha(cutout(SRC / src))
    if img.height > 900:
        img = img.resize((round(img.width * 900 / img.height), 900), Image.LANCZOS)
    save(img, name)

# ---------- faces for full screen scares ----------
# Boxes measured on the 864x1152 originals: (left, top, right, bottom)
FACES = {
    "ghost_face_attic": ("1.png", (340, 292, 500, 452)),
    "ghost_face_hall": ("2.png", (313, 300, 473, 460)),
    "ghost_face_veil": ("5.png", (320, 150, 504, 334)),
    "ghost_face_crawl": ("6.png", (306, 450, 496, 640)),
    "ghost_face_creep": ("8.png", (262, 335, 442, 535)),
    "ghost_face_stalk": ("9.png", (250, 205, 430, 400)),
}
for name, (src, box) in FACES.items():
    # take the face from the cut-out so the room behind never shows
    cut = cutout(SRC / src).crop(box).resize((560, 560), Image.LANCZOS)
    rgb = cut.convert("RGB").filter(ImageFilter.UnsharpMask(radius=3, percent=110, threshold=2))
    faded = np.array(radial_fade(rgb))
    faded[:, :, 3] = np.minimum(faded[:, :, 3], np.array(cut)[:, :, 3])
    save(Image.fromarray(faded), name)

for name, src in {"ghost_face_grin": "3.png", "ghost_face_nun": "4.png"}.items():
    face = Image.open(SRC / src).convert("RGB").resize((512, 512), Image.LANCZOS)
    face = face.filter(ImageFilter.UnsharpMask(radius=4, percent=140, threshold=2))
    save(radial_fade(face, inner=0.62, outer=1.04), name)


# ---------- Rosie ----------
def warp_smile(rgb, left, right, lift, stretch, radius):
    """Pull the two mouth corners up and outwards (a tiny 'liquify')."""
    h, w = rgb.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    mx, my = xx.copy(), yy.copy()
    for (cx, cy), sx in ((left, -1), (right, 1)):
        d2 = ((xx - cx) ** 2 + (yy - cy) ** 2) / (radius * radius)
        f = np.clip(1 - d2, 0, 1) ** 2
        mx -= f * sx * stretch
        my += f * lift
    return cv2.remap(rgb, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)


rosie = cutout(SRC / "7.png")
base = np.array(rosie)
MOUTH_L, MOUTH_R = (347, 453), (390, 445)
EYES = [(327, 403), (394, 393)]
for stage, (lift, stretch, grin, eye) in enumerate([(0, 0, 0.0, 0.0), (7, 6, 0.5, 0.45), (12, 9, 1.0, 0.92)]):
    arr = base.copy()
    if stage:
        arr = warp_smile(arr, MOUTH_L, MOUTH_R, lift, stretch, 30)
        rgb = arr[:, :, :3].copy()
        # a wide, wet grin that grows past the corners of the painted mouth
        K = 4  # supersample for smooth edges
        h, w = rgb.shape[:2]
        spread, up = (22, 9) if stage == 1 else (40, 22)
        x = np.linspace(-1, 1, 64)
        cx, half = 368 + x * 0, 22 + spread
        px = 368 + x * half
        top = 447 - up * np.abs(x) ** 2.2 - 4 * x
        bottom = top + (6 + 8 * stage) * np.clip(1 - np.abs(x) ** 1.8, 0, 1) + 1.2
        poly = np.concatenate([np.stack([px, top], 1), np.stack([px, bottom], 1)[::-1]])
        big = np.zeros((h * K, w * K), np.uint8)
        cv2.fillPoly(big, [(poly * K).astype(np.int32)], 255, cv2.LINE_AA)
        if stage == 2:  # small crooked teeth
            for i in range(5, 60, 5):
                tx, ty, depth = px[i], top[i], (bottom[i] - top[i]) * (0.55 if i % 10 else 0.4)
                tooth = np.array([(tx - 2.4, ty), (tx + 2.4, ty), (tx + 0.3, ty + depth)])
                cv2.fillPoly(big, [(tooth * K).astype(np.int32)], 70, cv2.LINE_AA)
        m = cv2.resize(big, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
        lips = np.clip(cv2.GaussianBlur((m > 0.1).astype(np.float32), (0, 0), 2.2) * 1.8, 0, 1)[:, :, None]
        rgb = (rgb * (1 - lips * 0.45) + np.array([70, 12, 10]) * lips * 0.45)
        fill = cv2.GaussianBlur(m, (0, 0), 0.7)[:, :, None]
        teeth = ((m > 0.1) & (m < 0.6))[:, :, None]
        rgb = rgb * (1 - fill) + np.array([20, 3, 3]) * fill
        rgb = np.where(teeth, rgb * 0.35 + np.array([205, 190, 150]) * 0.65, rgb).astype(np.uint8)
        # eyes sink into black, with a pin-prick of red
        yy, xx = np.mgrid[0:rgb.shape[0], 0:rgb.shape[1]].astype(np.float32)
        for ex, ey in EYES:
            d = np.sqrt(((xx - ex) / 17.0) ** 2 + ((yy - ey) / 13.0) ** 2)
            m = (np.clip(1.35 - d, 0, 1) * eye)[:, :, None]
            rgb = (rgb * (1 - m) + np.array([8, 2, 2]) * m).astype(np.uint8)
            if stage == 2:
                cv2.circle(rgb, (ex, ey), 2, (255, 40, 30), -1, cv2.LINE_AA)
        arr[:, :, :3] = rgb
    img = Image.fromarray(arr)
    if stage == 0:
        box = crop_to_alpha(img).size  # noqa: F841
        a = np.array(img)[:, :, 3]
        ys, xs = np.where(a > 12)
        ROSIE_BOX = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
    doll = img.crop(ROSIE_BOX)
    save(doll.resize((round(doll.width * 640 / doll.height), 640), Image.LANCZOS), f"doll_rosie_{stage}")

face = img.crop(ROSIE_BOX).convert("RGB")  # full resolution, last (widest) stage
cx, cy = 362 - ROSIE_BOX[0], 420 - ROSIE_BOX[1]
face = face.crop((cx - 95, cy - 95, cx + 95, cy + 95)).resize((520, 520), Image.LANCZOS)
face = face.filter(ImageFilter.UnsharpMask(radius=3, percent=120, threshold=2))
save(radial_fade(face), "doll_face")
