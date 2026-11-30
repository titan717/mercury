"""Key the Secrets knot logo (RGB on black) to RGBA and crop it.

Usage: python3 scripts/brand/key-logo.py src/assets/brand/secrets-logo-no-watermark.png out.png
Near-black background becomes transparent with soft edges; the ghost's black eyes are kept
(dark components enclosed by cream pixels).
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
mx = im.max(axis=2)
alpha = np.clip((mx - 14) / 56.0, 0, 1)

dark = mx < 60
lab, n = ndimage.label(dark)
keep = np.zeros_like(dark)
for i in range(1, n + 1):
    comp = lab == i
    area = comp.sum()
    if area > 6000:
        continue
    ring = ndimage.binary_dilation(comp, iterations=4) & ~comp
    c = im[ring]
    if len(c) and (c[:, 0].mean() > 185) and (c[:, 2].mean() > 140) and (abs(c[:, 0].mean() - c[:, 1].mean()) < 40):
        keep |= ndimage.binary_dilation(comp, iterations=1)
alpha[keep] = 1.0

rgb = im.copy()
m = (alpha > 0) & ~keep
rgb[m] = np.clip(im[m] / alpha[m][:, None], 0, 255)
rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
img = Image.fromarray(rgba, "RGBA")
bbox = img.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
x0, y0, x1, y1 = bbox
s = max(x1 - x0, y1 - y0)
pad = int(s * 0.04)
cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
half = s // 2 + pad
img = img.crop((cx - half, cy - half, cx + half, cy + half))
img.save(out)
print("keyed", bbox, img.size)
