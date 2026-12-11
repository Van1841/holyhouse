"""
Splits the two main ghosts into jointed pieces (body, head, arms) so the game can
move them like puppets.   python scripts/make_puppets.py

Writes public/assets/puppets/<name>_<part>.png and rig.json. Uses
art_source/10.png (has its own transparency) and 11.png (cut out with rembg).
"""
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from rembg import new_session, remove

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art_source"
OUT = ROOT / "public" / "assets" / "puppets"
FACE = ROOT / "public" / "assets" / "ghosts"
OUT.mkdir(parents=True, exist_ok=True)

# All coordinates are pixels on the 864x1152 originals.
RIGS = {
    "jeans": {
        "src": "10.png",
        "crop": (200, 80, 660, 1150),
        "fade": None,
        "keep": None,
        "torso": [(322, 270), (505, 270), (508, 400), (520, 500), (535, 640), (338, 640), (342, 500), (336, 380)],
        "cloth": None,
        "head": [(330, 80), (520, 80), (575, 200), (575, 330), (500, 300), (470, 268), (425, 275), (385, 258), (330, 300), (255, 300), (250, 200)],
        "neck": (425, 255),
        "upperL": [(268, 296), (318, 278), (338, 310), (336, 420), (340, 510), (290, 515), (282, 420), (262, 405)],
        "foreL": [(290, 490), (340, 490), (338, 600), (362, 660), (358, 725), (305, 728), (290, 640)],
        "upperR": [(502, 290), (535, 296), (556, 408), (572, 500), (574, 525), (535, 530), (512, 420), (500, 340)],
        "foreR": [(530, 500), (574, 498), (590, 600), (592, 690), (545, 700), (540, 600)],
        "shoulderL": (312, 305), "elbowL": (312, 502), "shoulderR": (515, 305), "elbowR": (552, 505),
        "mid": 430, "reach": [-0.75, -1.35, 0.75, 1.35],
        "mouth": (430, 215, 20, 10), "eyes": [(418, 171), (462, 181)],
        "face": (340, 95, 530, 285),
    },
    # the owner of the house, standing: the one who walks
    "red": {
        "src": "12.png",
        "crop": (140, 300, 660, 1152),
        "fade": (1110, 1152),
        "keep": [(340, 300), (650, 300), (665, 700), (650, 1152), (385, 1152), (395, 760), (385, 600), (360, 660), (270, 745), (180, 762), (145, 722), (160, 695), (240, 690), (305, 635), (345, 540), (352, 480), (372, 440), (370, 340)],
        "recover": (140, 440, 430, 790),  # her left hand, against the pale wall
        "solid": [(343, 490), (373, 473), (386, 508), (377, 550), (381, 575), (380, 623), (370, 657), (313, 687), (257, 717), (230, 732), (205, 725), (200, 700), (250, 694), (325, 640), (339, 627), (340, 540)],
        "torso": [(388, 478), (522, 478), (532, 560), (520, 620), (555, 700), (540, 770), (400, 770), (405, 640), (396, 560)],
        "cloth": (440, 610, 500, 730),
        "head": [(385, 305), (525, 305), (610, 420), (612, 535), (545, 535), (505, 478), (478, 470), (430, 468), (398, 478), (368, 470), (372, 380)],
        "neck": (455, 468),
        "upperL": [(355, 470), (386, 478), (390, 520), (381, 575), (382, 625), (372, 662), (346, 670), (322, 642), (338, 625), (337, 540), (340, 490)],
        "foreL": [(322, 628), (374, 642), (372, 662), (315, 692), (258, 722), (232, 740), (205, 756), (170, 756), (150, 735), (155, 712), (175, 697), (208, 698), (250, 690)],
        "upperR": [(522, 482), (550, 495), (578, 570), (610, 680), (572, 694), (548, 610), (526, 522)],
        "foreR": [(570, 668), (610, 660), (622, 745), (634, 790), (628, 832), (590, 842), (586, 800), (594, 750)],
        "shoulderL": (385, 494), "elbowL": (325, 648), "shoulderR": (534, 500), "elbowR": (590, 674),
        "mid": 462, "reach": [-0.55, -1.35, 0.8, 1.45], "rest": [0.3, 0.42, -0.2, -0.16],
        "mouth": (453, 429, 17, 8), "eyes": [(438, 383), (481, 386)],
        "face": (345, 315, 565, 535),
    },
    "seated": {
        "src": "11.png",
        "crop": (170, 250, 800, 1100),
        "fade": (900, 1090),
        "keep": [(150, 250), (680, 250), (730, 640), (800, 860), (800, 1100), (292, 1100), (296, 900), (228, 790), (215, 560)],
        "torso": [(282, 590), (548, 540), (560, 700), (600, 860), (640, 1060), (318, 1060), (312, 740)],
        "cloth": (335, 640, 430, 780),  # a clean patch of dress to repair with
        "head": [(300, 260), (500, 255), (565, 360), (570, 470), (510, 535), (465, 548), (430, 560), (385, 540), (330, 560), (260, 520), (255, 400)],
        "neck": (425, 540),
        "upperL": [(228, 600), (296, 560), (318, 660), (325, 780), (352, 850), (320, 892), (250, 880), (232, 740)],
        "foreL": [(250, 828), (330, 828), (420, 852), (520, 882), (600, 910), (655, 975), (640, 1035), (545, 1030), (470, 945), (400, 920), (300, 905), (250, 885)],
        "upperR": [(540, 515), (585, 545), (650, 690), (712, 785), (655, 815), (600, 730), (560, 640)],
        "foreR": [(645, 775), (712, 768), (760, 825), (785, 880), (785, 950), (720, 965), (668, 950), (655, 880), (668, 820)],
        "shoulderL": (270, 605), "elbowL": (292, 858), "shoulderR": (555, 565), "elbowR": (680, 790),
        "mid": 425, "reach": [-0.55, -1.5, 0.45, 0.9],
        "mouth": (426, 486, 27, 11), "eyes": [(402, 413), (459, 415)],
        "face": (330, 325, 540, 535),
    },
}

session = new_session("isnet-general-use")


def poly(shape, pts, blur=1.2):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.array(pts, np.int32)], 255, cv2.LINE_AA)
    return cv2.GaussianBlur(m, (0, 0), blur).astype(np.float32) / 255


def load(name):
    img = Image.open(SRC / name)
    if img.mode == "RGBA" and np.array(img)[:, :, 3].min() == 0:
        return np.array(img)
    return np.array(remove(img.convert("RGB"), session=session))


def save_part(rgb, alpha, box, name):
    ys, xs = np.where(alpha > 0.04)
    x0, y0 = max(xs.min() - 3, box[0]), max(ys.min() - 3, box[1])
    x1, y1 = min(xs.max() + 4, box[2]), min(ys.max() + 4, box[3])
    out = np.dstack([rgb, (alpha * 255).astype(np.uint8)])[y0:y1, x0:x1]
    Image.fromarray(out).save(OUT / f"{name}.png", optimize=True)
    return {"file": f"{name}.png", "x": int(x0), "y": int(y0), "w": int(x1 - x0), "h": int(y1 - y0)}


rigs = {}
for key, r in RIGS.items():
    img = load(r["src"])
    rgb = img[:, :, :3].copy()
    if r.get("solid"):
        # the cut-out blackens what it throws away: take the colours from the photo itself
        rgb = np.array(Image.open(SRC / r["src"]).convert("RGB"))
    alpha = img[:, :, 3].astype(np.float32) / 255
    alpha = np.clip((alpha - 0.06) / 0.9, 0, 1)
    shape = alpha.shape
    if r.get("solid"):
        alpha = np.maximum(alpha, poly(shape, r["solid"], 1.0))
    box = r["crop"]
    if r.get("recover"):
        # a second look at just that part, where the cut-out was too timid
        part = Image.open(SRC / r["src"]).convert("RGB").crop(r["recover"])
        again = np.array(remove(part, session=session))[:, :, 3].astype(np.float32) / 255
        x0, y0, x1, y1 = r["recover"]
        alpha[y0:y1, x0:x1] = np.maximum(alpha[y0:y1, x0:x1], np.clip(again * 1.3, 0, 1))
    if r["keep"]:
        alpha *= poly(shape, r["keep"], 5)
    if r["fade"]:
        y0, y1 = r["fade"]
        yy = np.arange(shape[0], dtype=np.float32)[:, None]
        t = np.clip((y1 - yy) / (y1 - y0), 0, 1)
        alpha *= t * t * (3 - 2 * t)

    arms = {k: poly(shape, r[k]) for k in ("upperL", "foreL", "upperR", "foreR")}
    head = poly(shape, r["head"], 2.5)
    armmask = (np.maximum.reduce(list(arms.values())) > 0.1).astype(np.uint8)
    armmask = cv2.dilate(armmask, np.ones((7, 7), np.uint8))
    torso = (poly(shape, r["torso"]) > 0.5).astype(np.uint8)

    # the body: paint over what the arms hid, and leave nothing where only an arm was
    hole = armmask & torso
    filled = cv2.inpaint(rgb, hole * 255, 6, cv2.INPAINT_TELEA)
    if r["cloth"]:
        # repair with real fabric (mirror-tiled), falling into shadow towards the sides
        x0, y0, x1, y1 = r["cloth"]
        tile = rgb[y0:y1, x0:x1]
        tile = np.concatenate([tile, tile[:, ::-1]], 1)
        tile = np.concatenate([tile, tile[::-1]], 0)
        reps = (shape[0] // tile.shape[0] + 1, shape[1] // tile.shape[1] + 1, 1)
        fabric = np.tile(tile, reps)[: shape[0], : shape[1]].astype(np.float32)
        xx = np.arange(shape[1], dtype=np.float32)[None, :, None]
        shade = np.clip(1 - np.abs(xx - 430) / 300, 0.35, 0.85)
        soft = cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 3)[:, :, None]
        filled = (filled * (1 - soft) + fabric * shade * soft).astype(np.uint8)
    body = alpha.copy()
    body[(armmask == 1) & (torso == 0)] = 0
    body[hole == 1] = np.maximum(body[hole == 1], 0.97) * (alpha[hole == 1] > 0.05)
    # the head is its own piece; keep a skirt of it underneath so no gap opens at the neck
    under = cv2.erode((head > 0.5).astype(np.uint8), np.ones((41, 41), np.uint8))
    body *= 1 - cv2.GaussianBlur(under.astype(np.float32), (0, 0), 6)

    parts = {"body": save_part(filled, body, box, f"{key}_body"),
             "head": save_part(rgb, alpha * head, box, f"{key}_head")}
    for name, m in arms.items():
        parts[name] = save_part(rgb, alpha * m, box, f"{key}_{name}")

    rigs[key] = {
        "crop": box, "parts": parts,
        "pivot": {k: r[k] for k in ("neck", "shoulderL", "elbowL", "shoulderR", "elbowR")},
        "mouth": r["mouth"], "eyes": r["eyes"], "mid": r["mid"], "reach": r["reach"], "rest": r.get("rest"),
    }

    cut = np.dstack([rgb, (alpha * 255).astype(np.uint8)])
    face = Image.fromarray(cut).crop(r["face"]).resize((560, 560), Image.LANCZOS)
    f = np.array(face)
    yy, xx = np.mgrid[0:560, 0:560].astype(np.float32)
    d = np.sqrt((xx - 280) ** 2 + (yy - 280) ** 2) / 280
    t = np.clip((0.98 - d) / 0.43, 0, 1)
    f[:, :, 3] = np.minimum(f[:, :, 3], (t * t * (3 - 2 * t) * 255).astype(np.uint8))
    Image.fromarray(f).save(FACE / f"ghost_face_{key}.png", optimize=True)
    print("rigged", key)

(OUT / "rig.json").write_text(json.dumps(rigs))
# then run scripts/make_back.py to add her back view
