"""Draws the app icons as pixel art: a Cutter pod lasering a rock against the night of the belt.
The picture is made 32 pixels square and enlarged with hard edges.
Usage: python pwa/make_icons.py"""
import math
from pathlib import Path
from PIL import Image

here = Path(__file__).resolve().parent
INK = (61, 42, 31)
N = 32


def picture():
    im = Image.new('RGB', (N, N))
    px = im.load()
    for y in range(N):
        for x in range(N):
            t = (x + y) / (2 * N)
            px[x, y] = (int(34 - 14 * t), int(22 - 8 * t), int(62 - 22 * t))
    for x, y, c in [(3, 4, 255), (9, 2, 190), (27, 22, 255), (29, 4, 170), (5, 27, 200), (22, 29, 160), (15, 5, 150), (2, 15, 170), (30, 14, 210)]:
        px[x, y] = (c, c - 10, c - 30) if c < 255 else (255, 250, 230)
    # the rock
    cx, cy, r = 12.5, 19.5, 9.0
    rock = {}
    for y in range(N):
        for x in range(N):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy
            a = math.atan2(dy, dx)
            rr = r * (1 + 0.13 * math.sin(3 * a + 1.2) + 0.08 * math.sin(5 * a + 0.4))
            if dx * dx + dy * dy < rr * rr:
                rock[(x, y)] = 1
    ore = {(8, 17): 2, (9, 18): 2, (10, 18): 2, (10, 19): 2, (11, 20): 2, (12, 21): 2, (13, 21): 2, (9, 23): 3, (10, 24): 3, (11, 24): 3,
           (15, 23): 3, (16, 22): 3, (16, 23): 3, (7, 20): 2, (13, 16): 3, (14, 16): 3, (14, 25): 2, (6, 22): 3}
    tones = {1: [(168, 156, 138), (128, 118, 106), (92, 84, 76)], 2: [(255, 242, 154), (242, 194, 58), (192, 138, 26)], 3: [(234, 252, 255), (164, 226, 244), (98, 180, 220)]}
    for (x, y) in rock:
        k = ore.get((x, y), 1)
        h = (x * 7 + y * 13) % 5
        t = 0 if h == 0 else 2 if h == 4 else 1
        if (x - 1, y) not in rock or (x, y - 1) not in rock:
            t = max(0, t - 1)
        if (x + 1, y) not in rock or (x, y + 1) not in rock:
            t = min(2, t + 1)
        px[x, y] = tones[k][t]
    for (x, y) in rock:                       # an ink edge below and to the right, for weight
        for ox, oy in ((1, 0), (0, 1)):
            q = (x + ox, y + oy)
            if q not in rock and 0 <= q[0] < N and 0 <= q[1] < N:
                px[q] = (40, 28, 50)
    # the laser, pod to rock
    for i, (x, y) in enumerate([(21, 11), (20, 12), (19, 13), (18, 14), (17, 15)]):
        px[x, y] = (255, 236, 216) if i % 2 else (255, 122, 98)
    for x, y in [(17, 16), (16, 15), (18, 16), (16, 14)]:
        px[x, y] = (255, 228, 138)
    # the pod
    pcx, pcy = 24.5, 8.5
    for y in range(N):
        for x in range(N):
            dx, dy = x + 0.5 - pcx, y + 0.5 - pcy
            d2 = dx * dx + dy * dy
            if d2 <= 5.2 * 5.2:
                px[x, y] = INK
            if d2 <= 4.2 * 4.2:
                s = dx + dy
                px[x, y] = (238, 128, 112) if s < -2.5 else (150, 44, 36) if s > 2.5 else (216, 70, 58)
    for y in range(6, 10):
        for x in range(22, 26):
            px[x, y] = (191, 230, 248)
    px[22, 6] = (255, 255, 255)
    for y in range(7, 10):
        for x in range(23, 26):
            px[x, y] = (240, 138, 42)
    px[23, 7] = (250, 190, 120)
    px[24, 6] = (90, 163, 53)
    # loose chunks
    for x, y, c in [(20, 24, (242, 194, 58)), (23, 19, (164, 226, 244)), (25, 26, (168, 156, 138)), (4, 10, (242, 194, 58))]:
        px[x, y] = c
    return im


def draw(size, pad, rounded):
    art = picture()
    inner = size - 2 * pad
    big = art.resize((inner, inner), Image.NEAREST)
    im = Image.new('RGBA', (size, size), (23, 16, 42, 255))
    im.paste(big, (pad, pad))
    if rounded:
        from PIL import ImageDraw
        mask = Image.new('L', (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255)
        im.putalpha(mask)
    return im


draw(192, 0, True).save(here / 'icon-192.png')
draw(512, 0, True).save(here / 'icon-512.png')
draw(512, 64, False).save(here / 'icon-maskable-512.png')
draw(180, 0, False).convert('RGB').save(here / 'apple-touch-icon.png')
print('icons written to', here)
