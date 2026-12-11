"""Her back view, made from her own photo. python scripts/make_back.py (run in the game folder)."""
import json, math
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

root = Path('.')
PUP = root / 'public/assets/puppets'
rigs = json.loads((PUP / 'rig.json').read_text())
r = rigs['red']
P, piv, rest = r['parts'], r['pivot'], r['rest']
W, H = 864, 1152


def layer(name):
    c = Image.new('RGBA', (W, H))
    p = P[name]
    c.paste(Image.open(PUP / p['file']).convert('RGBA'), (p['x'], p['y']))
    return c


def turn(img, rad, pivot):
    return img.rotate(math.degrees(rad), resample=Image.BICUBIC, center=tuple(pivot))


# the same pose she stands in from the front
base = layer('body')
for side, a, b in (('L', 0, 1), ('R', 2, 3)):
    base.alpha_composite(turn(layer('upper' + side), rest[a], piv['shoulder' + side]))
    fore = turn(layer('fore' + side), rest[b], piv['elbow' + side])
    base.alpha_composite(turn(fore, rest[a], piv['shoulder' + side]))

# no face and no front of the neckline: the head goes entirely, hair replaces it
arr = np.array(base)
neck_y = piv['neck'][1]
arr[:neck_y - 4, :, 3] = 0
# the back of a dress is plainer than its front: soften folds and tears on the torso
torso = np.zeros((H, W), np.uint8)
cv2.fillPoly(torso, [np.array([(405, 530), (515, 530), (520, 640), (540, 760), (410, 760), (405, 640)], np.int32)], 255)
soft = cv2.GaussianBlur(arr[:, :, :3], (0, 0), 5)
m = (cv2.GaussianBlur(torso, (0, 0), 14) / 255.0 * 0.6)[:, :, None]
arr[:, :, :3] = (arr[:, :, :3] * (1 - m) + soft * m).astype(np.uint8)
body = Image.fromarray(arr)

# mirrored, as seen from the other side
mid = int(round(r['mid']))
flipped = Image.new('RGBA', (W, H))
flipped.paste(body.transpose(Image.FLIP_LEFT_RIGHT), (2 * mid - W, 0))

# long wavy hair, drawn strand by strand like hers in the photos
hx, top = mid, 322
rng = np.random.default_rng(4)
K = 3
canvas = Image.new('RGBA', (W * K, H * K))
d = ImageDraw.Draw(canvas)


def width_at(y):
    """Half width of the fall of hair at height y."""
    return np.interp(y, [top, top + 18, top + 50, 440, 480, 540, 600, 665], [8, 40, 55, 60, 70, 80, 74, 40])


# the solid mass underneath
left = [(hx - width_at(y) * 0.93, y) for y in np.linspace(top + 3, 560, 40)]
right = [(hx + width_at(y) * 0.93, y) for y in np.linspace(560, top + 3, 40)]
d.polygon([(x * K, y * K) for x, y in left + right], fill=(14, 10, 11, 255))


def strand(u, y0, y1, colour, alpha, w, phase, amp):
    """u in -1..1 across the hair."""
    ys = np.linspace(y0, y1, 36)
    fall = np.clip((ys - 400) / 140, 0, 1)
    xs = hx + u * np.array([width_at(y) for y in ys]) + np.sin(ys / 19 + phase) * amp * fall
    d.line([(x * K, y * K) for x, y in zip(xs, ys)], fill=colour + (alpha,), width=w, joint='curve')


tones = [(11, 9, 11), (18, 14, 16), (27, 21, 22), (40, 31, 30), (60, 48, 45)]
for i in range(2400):
    u = rng.uniform(-1, 1)
    tone = tones[rng.choice(5, p=[0.3, 0.3, 0.22, 0.13, 0.05])]
    y0 = top + 2 + abs(u) * 16 + rng.uniform(0, 8 if i < 1300 else 220)
    y1 = min(y0 + rng.uniform(110, 330), 668 - abs(u) * 30 - rng.uniform(0, 110))
    lock = int((u + 1) * 5)  # neighbouring strands wave together
    strand(u, y0, y1, tone, 255, int(rng.integers(1, 4)), lock * 0.9 + rng.uniform(-0.35, 0.35), 9)
# flyaways
for i in range(90):
    u = rng.choice([-1, 1]) * rng.uniform(0.95, 1.4)
    y0 = rng.uniform(top + 30, 520)
    strand(u, y0, y0 + rng.uniform(40, 130), (24, 17, 18), int(rng.uniform(110, 200)), 1, rng.uniform(0, 6), 12)
# the parting
d.line([(hx * K, (top + 3) * K), ((hx - 2) * K, (top + 42) * K)], fill=(70, 50, 46, 255), width=3)
hair = np.array(canvas.resize((W, H), Image.LANCZOS)).astype(np.float32)

# dim light from above, falling away to the sides
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
shade = np.clip(1.12 - ((xx - hx) / 85) ** 2 * 0.65, 0.45, 1.12)
shine = 1 + 0.7 * np.exp(-(((yy - 365 - (xx - hx) ** 2 / 130) / 20) ** 2))
hair[:, :, :3] = np.clip(hair[:, :, :3] * (shade * shine)[:, :, None], 0, 255)
flipped.alpha_composite(Image.fromarray(hair.astype(np.uint8)))

# a scrap of the pale wall that came along with her cut-out
wipe = Image.new('L', (W, H), 255)
ImageDraw.Draw(wipe).polygon([(584, 570), (660, 570), (660, 650), (596, 640)], fill=0)
flipped.putalpha(Image.fromarray(np.minimum(np.array(flipped.getchannel('A')), np.array(wipe))))

box = flipped.getbbox()
flipped.crop(box).save(PUP / 'red_back.png', optimize=True)  # then: to_webp.py
r['back'] = {'file': 'red_back.png', 'x': box[0], 'y': box[1], 'w': box[2] - box[0], 'h': box[3] - box[1]}
(PUP / 'rig.json').write_text(json.dumps(rigs))

