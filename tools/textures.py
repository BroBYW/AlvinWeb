"""Paints the chart paper, leather and walnut of the atlas, all from noise:
     python tools/textures.py [names...]
Everything lands in src/assets/atlas. Sizes are CSS pixels times K."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'src', 'assets', 'atlas')
os.makedirs(OUT, exist_ok=True)

# ------------------------------------------------------------------ noise

def fractal(h, w, slope, seed, low=1.0):
    """Noise that repeats at its edges, -1..1. `slope`: higher is smoother. `low`: biggest wave, in waves per image."""
    r = np.random.default_rng(seed)
    fy = np.fft.fftfreq(h)[:, None] * h
    fx = np.fft.rfftfreq(w)[None, :] * w
    f = np.hypot(fy * (w / h) ** 0.5 / 1, fx)
    amp = np.where(f < low, 0, 1 / np.maximum(f, 1e-6) ** slope)
    n = np.fft.irfft2(np.fft.rfft2(r.standard_normal((h, w))) * amp, s=(h, w))
    n -= n.mean()
    return np.clip(n / (3 * n.std()), -1, 1)

def fibres(h, w, count, length, seed, width=1, curl=0.5):
    """Hairs in the pulp. Repeats at its edges. 0..1"""
    r = np.random.default_rng(seed)
    S = 2
    im = Image.new('L', (w * S, h * S), 0)
    d = ImageDraw.Draw(im)
    for _ in range(count):
        x, y = r.uniform(0, w * S), r.uniform(0, h * S)
        a = r.uniform(0, np.pi * 2)
        n = max(3, int(r.exponential(length) / 3))
        bend = r.normal(0, curl / n * 3)
        pts = [(x, y)]
        for _ in range(n):
            a += bend + r.normal(0, 0.09)
            x += np.cos(a) * 3 * S
            y += np.sin(a) * 3 * S
            pts.append((x, y))
        v = int(r.uniform(70, 230))
        for ox in (-w * S, 0, w * S):
            for oy in (-h * S, 0, h * S):
                q = [(px + ox, py + oy) for px, py in pts]
                if max(p[0] for p in q) < 0 or min(p[0] for p in q) > w * S: continue
                if max(p[1] for p in q) < 0 or min(p[1] for p in q) > h * S: continue
                d.line(q, fill=v, width=width)
    return np.asarray(im.resize((w, h), Image.LANCZOS), float) / 255

def cells(h, w, size, seed, wrap=True):
    """Pebbled leather: high in the middle of a cell, low in the creases. 0..1"""
    r = np.random.default_rng(seed)
    n = int(h * w / size**2)
    p = r.uniform(0, 1, (n, 2)) * [h, w]
    if wrap:
        p = np.vstack([p + [a * h, b * w] for a in (-1, 0, 1) for b in (-1, 0, 1)])
    yy, xx = np.mgrid[0:h, 0:w]
    wob = 0.45 * size
    q = np.stack([yy + wob * fractal(h, w, 1.3, seed + 1, 6), xx + wob * fractal(h, w, 1.3, seed + 2, 6)], -1)
    d, _ = cKDTree(p).query(q.reshape(-1, 2), k=2, workers=-1)
    e = (d[:, 1] - d[:, 0]).reshape(h, w) / size
    return 1 - np.exp(-3.4 * e)

def light(z, strength, az=-0.72, el=0.62):
    """Shading of a height field lit from the top left. About 0 on flat ground."""
    gy, gx = np.gradient(z * strength)
    n = 1 / np.sqrt(gx**2 + gy**2 + 1)
    lx, ly, lz = np.cos(el) * np.sin(az), -np.cos(el) * np.cos(az), np.sin(el)
    return (-gx * lx - gy * ly + lz) * n - lz

def rgb(c): return np.array([int(c[i : i + 2], 16) for i in (1, 3, 5)], float)
def flat(h, w, c): return np.ones((h, w, 1)) * rgb(c)
def mix(a, b, k): return a + (b - a) * np.clip(k, 0, 1)[..., None]
def shade(a, k): return a * (1 + k[..., None])
def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
def save(name, a, q=80, alpha=None):
    a = np.clip(a, 0, 255).astype(np.uint8)
    im = Image.fromarray(a, 'RGB')
    if alpha is not None:
        im.putalpha(Image.fromarray(np.clip(alpha * 255, 0, 255).astype(np.uint8), 'L'))
    f = os.path.join(OUT, name + '.webp')
    im.save(f, quality=q, alpha_quality=90, method=6)
    print(name, im.size, os.path.getsize(f) // 1024, 'KB')

def spots(h, w, count, seed, rmin, rmax):
    """Foxing: the rusty freckles of old paper. 0..1"""
    r = np.random.default_rng(seed)
    out = np.zeros((h, w))
    yy, xx = np.mgrid[0:h, 0:w]
    for _ in range(count):
        cy, cx = r.uniform(0, h), r.uniform(0, w)
        s = rmin + (rmax - rmin) * r.power(0.35)
        y0, y1 = int(max(0, cy - 4 * s)), int(min(h, cy + 4 * s))
        x0, x1 = int(max(0, cx - 4 * s)), int(min(w, cx + 4 * s))
        d = np.hypot(yy[y0:y1, x0:x1] - cy, xx[y0:y1, x0:x1] - cx) / s
        out[y0:y1, x0:x1] = np.maximum(out[y0:y1, x0:x1], np.exp(-d * d) * r.uniform(0.25, 1))
    return out

def edge_distance(h, w):
    yy, xx = np.mgrid[0:h, 0:w]
    return np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)).astype(float)

# ---------------------------------------------------------------- pictures

def pulp(h, w, base, seed, k):
    a = flat(h, w, base)
    a = shade(a, 0.028 * fractal(h, w, 1.5, seed) + 0.014 * fractal(h, w, 0.35, seed + 1))
    f = nd.gaussian_filter(fibres(h, w, int(h * w / 900), 26 * k, seed + 2), 0.5)
    g = nd.gaussian_filter(fibres(h, w, int(h * w / 2600), 20 * k, seed + 3), 0.4)
    a = mix(a, a * 0.78, f * 0.42)
    return mix(a, a * 1.07 + 8, g * 0.5)

def paper_tile():
    a = pulp(512, 512, '#efe2c6', 71, 1.2)
    age = smooth(fractal(512, 512, 1.6, 72), 0.1, 0.9)
    a = mix(a, a * np.array([0.97, 0.94, 0.87]), age * 0.6)
    save('paper', a, 90)

def kraft_field(h, w, seed, base='#ab855a', wrap=True):
    a = flat(h, w, base)
    a = shade(a, 0.05 * fractal(h, w, 1.35, seed) + 0.03 * fractal(h, w, 0.4, seed + 1))
    # board has a faint grain that runs one way
    run = nd.gaussian_filter1d(np.random.default_rng(seed + 9).standard_normal((h, w)), 26, axis=1, mode='wrap')
    a = shade(a, 0.35 * run * 0.35)
    f = nd.gaussian_filter(fibres(h, w, int(h * w / 520), 24, seed + 2), 0.45)
    g = nd.gaussian_filter(fibres(h, w, int(h * w / 900), 20, seed + 3), 0.45)
    a = mix(a, a * 0.5, f * 0.55)
    return mix(a, a * 1.22 + 16, g * 0.55)

def kraft_tile():
    save('kraft', kraft_field(512, 512, 81), 88)

def leather_field(h, w, seed, base, size=9.0):
    big, small = cells(h, w, size, seed), cells(h, w, size * 0.42, seed + 4)
    z = 0.72 * big + 0.28 * small + 0.5 * fractal(h, w, 1.5, seed + 6)
    a = flat(h, w, base)
    a = shade(a, 0.16 * fractal(h, w, 1.4, seed + 7) - 0.22 * (1 - big) - 0.06 * (1 - small))
    return a, z


def wood(h, w, seed, base, scale=1.0, wrap=True, plank=0.0):
    """Walnut: long grain along x, darker lines, pores. Returns the colour and its relief."""
    r = np.random.default_rng(seed)
    m = 'wrap' if wrap else 'reflect'
    warp = fractal(h, w, 2.0, seed + 1, 1) * 24 * scale
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    ring = nd.gaussian_filter1d(r.standard_normal((h, w)), 300 * scale, axis=1, mode=m)
    ring = nd.gaussian_filter1d(ring, 1.5 * scale, axis=0, mode=m)
    wide = nd.gaussian_filter1d(nd.gaussian_filter1d(r.standard_normal((h, w)), 420 * scale, axis=1, mode=m), 9 * scale, axis=0, mode=m)
    at = [yy + warp, xx]
    ring, wide = (nd.map_coordinates(v / v.std(), at, order=1, mode='grid-wrap' if wrap else 'nearest') for v in (ring, wide))
    pore = nd.gaussian_filter1d((r.uniform(0, 1, (h, w)) > 0.9935).astype(float), 11 * scale, axis=1, mode=m) * 13 * scale
    pore = np.clip(nd.gaussian_filter1d(pore, 0.55, axis=0, mode=m), 0, 1)
    a = flat(h, w, base)
    fine = nd.gaussian_filter1d(nd.gaussian_filter1d(r.standard_normal((h, w)), 60 * scale, axis=1, mode=m), 0.6, axis=0, mode=m)
    a = shade(a, 0.035 * fine / fine.std() + 0.085 * ring + 0.12 * wide + 0.05 * fractal(h, w, 1.4, seed + 5))
    warm = smooth(wide, -0.4, 1.7)
    a = mix(a, a * np.array([1.13, 1.0, 0.86]), warm * 0.7)
    a = mix(a, a * 0.55, pore * 0.6)
    return a, 0.5 * ring - 1.6 * pore

def wall():
    """Pegboard of dark walnut; 30 x 20 holes, 34 px apart, repeats."""
    K = 1.5
    G = int(34 * K)
    nx, ny = 30, 20
    w, h = nx * G, ny * G
    a, z = wood(h, w, 201, '#56392a', K)
    r = np.random.default_rng(203)
    yy, xx = np.mgrid[0:h, 0:w]
    gx, gy = xx // G, yy // G
    jit = r.normal(0, 0.12, (ny, nx, 2)) * K
    rad = (2.75 + r.normal(0, 0.06, (ny, nx))) * K
    dx = xx - (gx + 0.5) * G + 0.5 - jit[gy, gx, 0]
    dy = yy - (gy + 0.5) * G + 0.5 - jit[gy, gx, 1]
    R = rad[gy, gx]
    dist, ang = np.hypot(dx, dy), np.arctan2(dy, dx)
    # the drill left a small bevel; its lower lip catches the light
    rim = np.exp(-((dist - R - 0.7 * K) / (0.8 * K)) ** 2)
    a = shade(a, rim * (0.5 * np.sin(ang - 0.35) + 0.04))
    a = shade(a, 0.7 * np.clip(light(nd.gaussian_filter(z, 0.7), 0.4), -0.4, 0.4))
    hole = 1 - smooth(dist, R - 0.8, R + 0.8)
    depth = flat(h, w, '#150c08') * (1 + 0.9 * smooth(dy / R, -0.2, 1.1))[..., None]
    a = mix(a, depth, hole)
    save('wall', a, 82)

def lamp():
    """The light of one lamp from the top left, and darkness round it. Stretched over the wall."""
    h, w = 400, 640
    yy, xx = np.mgrid[0:h, 0:w] / np.array([h, w]).reshape(2, 1, 1)
    d = np.hypot((xx - 0.42) * 1.05, (yy - 0.2) * 0.92)
    lum = np.exp(-(d / 0.42) ** 2)
    dark = 0.1 + 0.68 * smooth(d, 0.22, 0.98)
    warm = lum * 0.24
    al = warm + dark * (1 - warm)
    al = al + np.random.default_rng(5).uniform(-1, 1, (h, w)) / 255  # no bands
    col = (rgb('#ffdcae')[None, None] * warm[..., None] + rgb('#0c0709')[None, None] * (dark * (1 - warm))[..., None]) / np.maximum(al, 1e-4)[..., None]
    save('lamp', col, 86, np.clip(al, 0, 1))

def ledge():
    K = 2
    w, h = 760 * K, 18 * K
    a = wood(256, w, 401, '#6b4630', K)[0][100 : 100 + h]
    t = np.mgrid[0:h, 0:w][0] / h
    a = shade(a, 0.55 * np.exp(-((t - 0.03) / 0.07) ** 2) + 0.2 * smooth(t, 0.4, 0.1) - 0.5 * smooth(t, 0.55, 1.05))
    save('ledge', a, 82)

def hide(name, seed, base, normal=None):
    a, z = leather_field(384, 384, seed, base, 9)
    a = shade(a, np.clip(light(z, 1.0), -0.5, 0.5))
    save(name, a, 76)

# ------------------------------------------------------------ the binding

BACK = 84  # as in cover-plan.js

def binding(name, w, h, k, lib):
    """Skin, silver and relief of a cover, for the 3D scene. Reads <lib>/<name>-gold.png, the
    stamping drawn by stamp.mjs, and writes <name>-map, -mr (roughness, metal) and -n (normals)."""
    foilart = np.asarray(Image.open(os.path.join(lib, name + '-gold.png')).convert('L'), float) / 255
    H, W = foilart.shape
    K = W / w  # pixels of the picture for one of the page
    yy, xx = np.mgrid[0:H, 0:W]
    x, y = xx / K, yy / K
    g = K * max(k, 0.8)
    big, small = cells(H, W, 4.0 * g, 611, False), cells(H, W, 2.1 * g, 615, False)
    soft = fractal(H, W, 1.4, 617, 2)
    grain = 0.62 * big + 0.38 * small
    m = nd.gaussian_filter(foilart, 0.5)
    press = nd.gaussian_filter(foilart, 0.42 * K)
    # the back is a second hide, laid over the edge of the boards
    wob = 0.7 * fractal(H, W, 1.1, 121)
    back = smooth(BACK * k - x + wob, -0.5, 0.5)
    step = nd.gaussian_filter(back, 0.9 * K)
    z = grain * (0.5 + 0.16 * soft) * (1 - 0.8 * press) * K - press * 0.85 * K + step * 2.4 * K
    crease = nd.gaussian_filter1d(nd.gaussian_filter(fibres(H, W, 60, 130 * K, 621, 2, 0.35), 0.8), 0.6, axis=0)
    z -= crease * 0.45 * K
    # night blue, almost black in the creases, worn to slate where hands rubbed it
    a = flat(H, W, '#13233f')
    a = shade(a, 0.15 * soft + 0.05 * fractal(H, W, 0.6, 623) - 0.32 * (1 - big) - 0.14 * (1 - small))
    a = mix(a, a * np.array([0.6, 0.66, 0.78]), smooth(fractal(H, W, 1.8, 625), 0.0, 0.9) * 0.5)
    tan = flat(H, W, '#744422')
    tan = shade(tan, 0.17 * soft + 0.06 * fractal(H, W, 0.6, 653) - 0.3 * (1 - big) - 0.12 * (1 - small))
    tan = mix(tan, tan * np.array([0.7, 0.6, 0.52]), smooth(fractal(H, W, 1.5, 655), 0.05, 0.9) * 0.6)
    a = mix(a, tan, back)
    shadow = np.roll(nd.gaussian_filter(back, 2.4 * K), int(1.6 * K), 1) * (1 - back)
    a = shade(a, -0.62 * shadow)
    edge = np.minimum(np.minimum(w - x, y), h - y) + 2.6 * fractal(H, W, 1.0, 627, 6)
    rub = np.exp(-np.maximum(edge, 0) / (2.4 * k))
    rub = np.maximum(rub, 0.8 * smooth(fractal(H, W, 0.8, 631, 3), 0.5, 0.85) * smooth(fractal(H, W, 1.6, 633, 2), 0.05, 0.6))
    worn = mix(flat(H, W, '#62789c'), flat(H, W, '#cf9259'), back)
    a = mix(a, a * 0.62 + worn * 0.42, rub * 0.6 * (0.45 + 0.55 * big))
    # the groove where the board folds
    a = shade(a, -0.35 * np.exp(-(((x - 64 * k) / (5 * k)) ** 2)))
    rim = np.clip(nd.gaussian_filter(foilart, 0.8 * K) * 2.2, 0, 1) * (1 - m)
    a = shade(a, -0.42 * rim)
    lost = smooth(1 - big, 0.6, 0.95) * 0.34 + 0.7 * smooth(fractal(H, W, 0.55, 641, 8), 0.52, 0.82) * smooth(fractal(H, W, 1.5, 643, 3), -0.1, 0.5) + 0.7 * rub * smooth(fractal(H, W, 0.5, 645, 9), 0.1, 0.5)
    foil = m * (1 - np.clip(lost, 0, 0.9))
    leaf = shade(flat(H, W, '#dfe4e8'), 0.08 * fractal(H, W, 0.9, 647, 5))
    a = mix(a, leaf, foil)
    rough = 0.5 - 0.06 * soft + 0.1 * (1 - big) - 0.07 * rub
    rough = rough * (1 - foil) + (0.3 + 0.07 * fractal(H, W, 0.8, 649, 6)) * foil
    gy, gx = np.gradient(nd.gaussian_filter(z, 0.8))
    n = np.stack([-gx, gy, np.ones_like(z)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    out = lambda t, v: Image.fromarray(np.clip(v, 0, 255).astype(np.uint8)).save(os.path.join(lib, f'{name}-{t}.png'))
    out('map', a)
    out('mr', np.stack([np.zeros_like(rough), rough * 255, foil * 255], -1))
    out('n', (n * 0.5 + 0.5) * 255)
    print(name, 'maps', W, H)

# ----------------------------------------------------------- paper, inside

def chart(h, w, seed, k, base='#f0ead9'):
    """Heavy rag paper for sea charts: a soft tooth, long fibres, no lines."""
    a = flat(h, w, base)
    a = shade(a, 0.02 * fractal(h, w, 1.5, seed) + 0.014 * fractal(h, w, 0.3, seed + 1))
    z = fractal(h, w, 0.55, seed + 2, 12)
    a = shade(a, 0.05 * np.clip(light(z, 0.8), -0.5, 0.5))
    f = nd.gaussian_filter(fibres(h, w, int(h * w / 2000), 26 * k, seed + 3), 0.5)
    return mix(a, a * 0.82, f * 0.26)

def leaf(name, seed, inner):
    """A page, 588 x 700, that runs into the fold on the side `inner`."""
    K = 1.5
    h, w = int(700 * K), int(588 * K)
    a = chart(h, w, seed, K)
    d = edge_distance(h, w) / K
    xx = np.arange(w)[None, :] / K
    far = xx if inner == 'right' else 588 - xx
    wob = fractal(h, w, 1.3, seed + 5)
    tan = 0.26 * np.exp(-np.maximum(0, d + 11 * wob) / 21) + 0.18 * np.exp(-np.maximum(0, d + 3 * wob) / 3.2)
    tan *= 1 - 0.9 * smooth(far, 420, 560)
    a = mix(a, a * (rgb('#b59a6c') / 255) * 1.2, tan)
    a = mix(a, a * np.array([0.965, 0.95, 0.915]), smooth(fractal(h, w, 1.7, seed + 7), 0.1, 0.9) * 0.3)
    a = mix(a, a * np.array([0.88, 0.78, 0.63]), spots(h, w, 11, seed + 8, 0.6 * K, 2.2 * K) * 0.26)
    save(name, a, 90)

def chart_tile():
    save('chart', chart(492, 492, 91, 1.2), 90)

def night_card(h, w, seed, k, base='#14233d'):
    """Paper dyed night blue."""
    a = flat(h, w, base)
    a = shade(a, 0.13 * fractal(h, w, 1.5, seed) + 0.07 * fractal(h, w, 0.3, seed + 1))
    a = mix(a, a * 1.7 + 9, nd.gaussian_filter(fibres(h, w, int(h * w / 620), 22, seed + 2), 0.5) * 0.3)
    return mix(a, a * 0.6, nd.gaussian_filter(fibres(h, w, int(h * w / 620), 22, seed + 3), 0.5) * 0.35)

def night():
    save('night', night_card(512, 512, 31, 1.2), 88)

if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'binding':
        _, _, name, w, h, k, lib = sys.argv
        binding(name, float(w), float(h), float(k), lib)
        sys.exit()
    JOBS = {
        'paper': paper_tile, 'kraft': kraft_tile, 'leather': lambda: hide('leather', 171, '#182a49'), 'tan': lambda: hide('tan', 173, '#7c4a27'),
        'leaf-left': lambda: leaf('leaf-left', 11, 'right'), 'leaf-right': lambda: leaf('leaf-right', 23, 'left'),
        'chart': chart_tile, 'night': night, 'wall': wall, 'lamp': lamp, 'ledge': ledge,
    }
    for n in sys.argv[1:] or JOBS: JOBS[n]()
