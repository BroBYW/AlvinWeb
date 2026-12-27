"""Turns the renders and the drawings into web pictures:
   python tools/pack.py <folder with PNGs> [names...]"""
import os, sys
from PIL import Image, ImageFilter
src = sys.argv[1]
dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'assets', 'atlas')
# width in pixels; the objects are rendered at 60 px per unit and shown at up to 15
WIDTH = {'atlas': 1240, 'atlas-mid': 1240, 'atlas-tall': 930, 'atlas-long': 930, 'atlas-slim': 930, 'seal-ac': 190,
         'attendance': 1100, 'mindtrack': 1100, 'space': 1100, 'mural': 1000, 'reviews': 1000, 'borneo': 460,
         'night': 1176, 'night-tall': 880}
OBJECTS = {'hook', 'tack', 'compass', 'charts', 'badge', 'ticket', 'resume', 'envelope'}
LINES = {'frame-ink', 'frame-night', 'star'}
for f in sorted(os.listdir(src)):
    n = f[:-4]
    if not f.endswith('.png') or (sys.argv[2:] and n not in sys.argv[2:]): continue
    im = Image.open(os.path.join(src, f))
    im = im.convert('RGBa' if im.mode == 'RGBA' else 'RGB')
    w = im.width // 2 if n in OBJECTS else WIDTH.get(n, im.width)
    if w != im.width: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    if im.mode == 'RGBa': im = im.convert('RGBA')
    out = os.path.join(dst, n + '.webp')
    if n in LINES: im.save(out, lossless=True, method=6)
    else: im.save(out, quality=82 if n.startswith('atlas') else 72 if n == 'attendance' else 86, alpha_quality=92, method=6)
    print(n, im.size, os.path.getsize(out) // 1024, 'KB')
