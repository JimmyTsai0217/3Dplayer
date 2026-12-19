#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
星光奇境第 1 關「美術樣稿」素材產生器
- 以 Pillow + NumPy 程式繪製黏土風 PNG（透明背景），不下載任何外部資源、不連網。
- 用法：python3 make_level1_art.py <輸出資料夾>
- 顏色沿用 js/draw.js 的 CLAY 配色，確保與遊戲規則的顏色辨識一致。
"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

S = 4  # 超取樣倍率：放大繪製後再縮小，邊緣較平滑

CLAY = {  # 與 js/draw.js 相同
    'red': ('#ff9aab', '#d9557a'), 'orange': ('#ffc27e', '#e0883e'),
    'yellow': ('#ffeb8f', '#d9ad2c'), 'green': ('#aaeebb', '#4fae6c'),
    'blue': ('#9ad9ff', '#3f8fd6'),
}
DOTS = {'red': 1, 'orange': 2, 'yellow': 3, 'green': 4, 'blue': 5}


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def ramp(t, stops):
    ts = [p for p, _ in stops]
    chans = [np.interp(t, ts, [rgb(c)[k] for _, c in stops]) for k in range(3)]
    return Image.fromarray(np.stack(chans, -1).astype(np.uint8), 'RGB')


def radial(w, h, cx, cy, r, stops):
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    t = np.clip(np.hypot(xs - cx, ys - cy) / max(r, 1e-6), 0, 1)
    return ramp(t, stops)


def vgrad(w, h, stops):
    t = np.linspace(0, 1, h, dtype=np.float32)[:, None] * np.ones((1, w), np.float32)
    return ramp(t, stops)


def solid(w, h, color):
    return Image.new('RGB', (w, h), rgb(color))


def mask(size, fn):
    m = Image.new('L', size, 0)
    fn(ImageDraw.Draw(m))
    return m


def paint(base, fill, m, alpha=1.0):
    """把 fill（RGB）依遮罩 m（L）疊到 base（RGBA）上"""
    layer = fill.convert('RGBA')
    layer.putalpha(m.point(lambda v: int(v * alpha)))
    return Image.alpha_composite(base, layer)


def blur(m, r):
    return m.filter(ImageFilter.GaussianBlur(r))


def mul(a, b):
    return ImageChops.multiply(a, b)


# ---------- 荷葉（第 1 關，對應 drawLily） ----------
def make_lily(color, out, N=256):
    body, edge = CLAY[color]
    W = N * S; c = W / 2; R = W * 0.44; sz = (W, W)

    def pad(dx=0, dy=0, r=R):
        def fn(d):
            x, y = c + dx, c + dy
            d.ellipse([x - r, y - r, x + r, y + r], fill=255)
            d.pieslice([x - r * 1.6, y - r * 1.6, x + r * 1.6, y + r * 1.6], -18, 18, fill=0)  # 右側缺口
        return mask(sz, fn)

    img = Image.new('RGBA', sz, (0, 0, 0, 0))
    img = paint(img, solid(W, W, '#14405a'), blur(pad(W * .02, W * .035), 3 * S), .28)  # 投影
    img = paint(img, solid(W, W, edge), pad(0, W * .03))                                  # 厚邊
    bm = pad(0, -W * .004, R * .92)
    img = paint(img, radial(W, W, c - R * .3, c - R * .35, R * 1.25,
                            [(0, '#ffffff'), (.35, body), (1, edge)]), bm)                # 亮面
    def veins(d):  # 葉脈（避開缺口）
        for a in (0.8, 1.6, 2.4, 3.2, 4.0, 4.8, 5.6):
            d.line([c, c, c + math.cos(a) * R * .95, c + math.sin(a) * R * .95], fill=255, width=3 * S)
    img = paint(img, solid(W, W, edge), mul(mask(sz, veins), bm), .3)
    gx, gy = c - R * .38, c - R * .42                                                      # 高光
    g = mask(sz, lambda d: d.ellipse([gx - R * .22, gy - R * .09, gx + R * .22, gy + R * .09], fill=255))
    g = g.rotate(34, center=(gx, gy))
    img = paint(img, solid(W, W, '#ffffff'), mul(g, bm), .8)
    for i in range(DOTS[color]):                                                          # 點數
        x = c + (i - (DOTS[color] - 1) / 2) * R * .2; y = c + R * .4; r = R * .085
        sh = blur(mask(sz, lambda d: d.ellipse([x - r + 1.5 * S, y - r + 2 * S, x + r + 1.5 * S, y + r + 2 * S], fill=255)), S)
        img = paint(img, solid(W, W, '#5a2a3c'), sh, .3)
        img = paint(img, solid(W, W, '#ffffff'), mask(sz, lambda d: d.ellipse([x - r, y - r, x + r, y + r], fill=255)))
    img.resize((N, N), Image.LANCZOS).save(out, optimize=True)


# ---------- 青蛙（對應 drawFrog） ----------
def make_frog(out, N=256):
    W = N * S; c = W / 2; u = W * .36; sz = (W, W)

    def el(cx, cy, rx, ry):
        return mask(sz, lambda d: d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255))

    img = Image.new('RGBA', sz, (0, 0, 0, 0))
    img = paint(img, solid(W, W, '#14405a'), blur(el(c + .06 * u, c + .18 * u, .6 * u, .3 * u), 2 * S), .25)
    for sx in (-1, 1):                                                                    # 後腳
        lx, ly = c + sx * .62 * u, c + .32 * u
        img = paint(img, solid(W, W, '#3f8a30'), el(lx, ly, .24 * u, .14 * u))
        img = paint(img, solid(W, W, '#5fb040'), el(lx, ly - .02 * u, .2 * u, .11 * u))
    img = paint(img, solid(W, W, '#3f8a30'), el(c, c + .04 * u, .6 * u + 3 * S, .46 * u + 3 * S))  # 外框
    bm = el(c, c + .04 * u, .6 * u, .46 * u)
    img = paint(img, radial(W, W, c - .2 * u, c - .2 * u, 1.0 * u,
                            [(0, '#e6ffc8'), (.4, '#b5ec8a'), (1, '#5fb040')]), bm)       # 身體
    img = paint(img, solid(W, W, '#f2ffe0'), mul(el(c, c + .22 * u, .42 * u, .2 * u), bm), .55)  # 肚皮
    for sx in (-1, 1):                                                                    # 眼睛
        ex, ey = c + sx * .24 * u, c - .32 * u
        img = paint(img, solid(W, W, '#3f8a30'), el(ex, ey, .2 * u, .2 * u))
        img = paint(img, solid(W, W, '#ffffff'), el(ex, ey, .18 * u, .18 * u))
        img = paint(img, solid(W, W, '#3b2432'), el(ex + .03 * u, ey - .01 * u, .09 * u, .09 * u))
        img = paint(img, solid(W, W, '#ffffff'), el(ex + .06 * u, ey - .05 * u, .035 * u, .035 * u))
        img = paint(img, solid(W, W, '#ff8caa'), mul(el(c + sx * .4 * u, c + .1 * u, .12 * u, .065 * u), bm), .65)  # 腮紅
    smile = mask(sz, lambda d: d.arc([c - .16 * u, c + .1 * u - .16 * u, c + .16 * u, c + .1 * u + .16 * u],
                                     20, 160, fill=255, width=3 * S))
    img = paint(img, solid(W, W, '#3f8a30'), smile)
    img.resize((N, N), Image.LANCZOS).save(out, optimize=True)


# ---------- 錦鯉（對應 drawKoi，頭朝右） ----------
def make_koi(out, FW=320, FH=160):
    W, H = FW * S, FH * S; sz = (W, H)

    def sc(v): return v * S
    def el(cx, cy, rx, ry):
        return mask(sz, lambda d: d.ellipse([sc(cx - rx), sc(cy - ry), sc(cx + rx), sc(cy + ry)], fill=255))
    def pg(pts):
        return mask(sz, lambda d: d.polygon([(sc(x), sc(y)) for x, y in pts], fill=255))
    def sol(col): return solid(W, H, col)

    img = Image.new('RGBA', sz, (0, 0, 0, 0))
    img = paint(img, sol('#14405a'), blur(el(168, 92, 92, 46), 2 * S), .2)                # 投影
    img = paint(img, sol('#ff8a5c'), pg([(70, 80), (14, 42), (26, 80), (14, 118)]))        # 尾鰭
    img = paint(img, sol('#ff8a5c'), pg([(112, 38), (128, 18), (150, 36)]), .85)           # 背鰭
    img = paint(img, sol('#ffb08a'), el(170, 108, 14, 6))                                  # 胸鰭
    img = paint(img, sol('#ff9a6b'), el(150, 80, 95, 49))                                  # 外框
    bm = el(150, 80, 92, 46)
    img = paint(img, radial(W, H, sc(130), sc(62), sc(110),
                            [(0, '#ffffff'), (.5, '#fff3ec'), (1, '#ffd6c8')]), bm)       # 身體
    img = paint(img, sol('#ff7a52'), mul(el(118, 66, 30, 22), bm), .95)                    # 紅斑
    img = paint(img, sol('#ff7a52'), mul(el(182, 92, 18, 12), bm), .95)
    img = paint(img, sol('#ff9a7a'), mul(el(140, 104, 12, 7), bm), .9)
    img = paint(img, sol('#6b3d5e'), el(204, 72, 7.5, 7.5))                                # 眼
    img = paint(img, sol('#ffffff'), el(204, 72, 6.5, 6.5))
    img = paint(img, sol('#3b2432'), el(206, 73, 4, 4))
    img = paint(img, sol('#ffffff'), el(207, 71, 1.6, 1.6))
    mouth = mask(sz, lambda d: d.arc([sc(214), sc(78), sc(230), sc(94)], 20, 100, fill=255, width=2 * S))
    img = paint(img, sol('#b5544a'), mouth)
    img.resize((FW, FH), Image.LANCZOS).save(out, optimize=True)


# ---------- 寶石（關卡道具，多面切割） ----------
def make_gem(out, N=192):
    W = N * S; sz = (W, W)

    def sc(v): return v * S
    def pg(pts):
        return mask(sz, lambda d: d.polygon([(sc(x), sc(y)) for x, y in pts], fill=255))
    def sol(col): return solid(W, W, col)

    img = Image.new('RGBA', sz, (0, 0, 0, 0))
    img = paint(img, sol('#14405a'), blur(mask(sz, lambda d: d.ellipse([sc(40), sc(160), sc(160), sc(182)], fill=255)), 3 * S), .25)
    facets = [
        ([(56, 40), (136, 40), (116, 80), (76, 80)], '#f2fbff'),  # 檯面
        ([(20, 80), (56, 40), (76, 80)], '#9fe0ff'),              # 左上冠面
        ([(136, 40), (172, 80), (116, 80)], '#6cc3f5'),           # 右上冠面
        ([(20, 80), (76, 80), (96, 170)], '#4aa6ea'),             # 左下腰面
        ([(76, 80), (116, 80), (96, 170)], '#2f88d6'),            # 中下腰面
        ([(116, 80), (172, 80), (96, 170)], '#2169b8'),           # 右下腰面
    ]
    for pts, col in facets:
        img = paint(img, sol(col), pg(pts))
    edges = [((56, 40), (76, 80)), ((136, 40), (116, 80)), ((20, 80), (172, 80)),
             ((76, 80), (96, 170)), ((116, 80), (96, 170))]
    lines = mask(sz, lambda d: [d.line([sc(a), sc(b), sc(c), sc(e)], fill=255, width=2 * S)
                                for (a, b), (c, e) in edges])
    img = paint(img, sol('#ffffff'), lines, .55)                                           # 切面亮線
    img = paint(img, sol('#ffffff'), pg([(62, 56), (74, 50), (84, 52), (72, 58)]), .85)   # 高光
    img.resize((N, N), Image.LANCZOS).save(out, optimize=True)


# ---------- 背景（pond 主題，不透明，1200x750） ----------
def make_bg(out, W=1200, H=750, k=2):
    Wk, Hk = W * k, H * k; sz = (Wk, Hk)
    def sc(v): return v * k
    yh = int(H * .32)
    base = Image.new('RGB', sz)
    base.paste(vgrad(Wk, sc(yh) + 2, [(0, '#b9e6ff'), (1, '#ffe4f1')]), (0, 0))              # 天空
    base.paste(vgrad(Wk, Hk - sc(yh), [(0, '#9fe9ea'), (1, '#4fc1de')]), (0, sc(yh)))        # 水面
    img = base.convert('RGBA')
    def E(cx, cy, rx, ry):
        return mask(sz, lambda d: d.ellipse([sc(cx - rx), sc(cy - ry), sc(cx + rx), sc(cy + ry)], fill=255))
    def puff(cx, cy, s):
        circles = [(cx, cy, s), (cx + .9 * s, cy - .3 * s, .8 * s), (cx - .9 * s, cy - .2 * s, .7 * s), (cx + .3 * s, cy + .3 * s, .75 * s)]
        return mask(sz, lambda d: [d.ellipse([sc(x - r), sc(y - r), sc(x + r), sc(y + r)], fill=255) for x, y, r in circles])
    # 遠景草坡與岸邊
    img = paint(img, sol_full(sz, '#bfe9c0'), E(W * .85, yh + 4, W * .3, H * .05))
    img = paint(img, sol_full(sz, '#c9f2c4'), E(W * .2, yh + 6, W * .36, H * .07))
    # 雲（上層白、下層淡藍陰影）
    for cx, cy, s in [(W * .18, H * .17, 46), (W * .62, H * .15, 50), (W * .86, H * .24, 38)]:
        img = paint(img, sol_full(sz, '#cfe8ff'), blur(puff(cx, cy + s * .2, s), 2 * k), .5)
        img = paint(img, sol_full(sz, '#ffffff'), puff(cx, cy, s), .95)
    # 櫻花樹（左右各一）
    for x, cy, s in [(W * .08, H * .2, 120), (W * .93, H * .16, 140)]:
        base_y = yh + 10
        trunk = mask(sz, lambda d: d.polygon([(sc(x - .05 * s), sc(base_y)), (sc(x + .05 * s), sc(base_y)),
                                              (sc(x + .025 * s), sc(cy)), (sc(x - .025 * s), sc(cy))], fill=255))
        img = paint(img, sol_full(sz, '#b07a6a'), trunk)
        blobs = [(0, 0, .36), (-.28, .08, .28), (.28, .06, .3), (-.1, -.22, .26), (.2, -.25, .24), (0, .22, .2)]
        def canopy(dy, grow):
            return mask(sz, lambda d: [d.ellipse([sc(x + bx * s - (r + grow) * s), sc(cy + by * s + dy - (r + grow) * s),
                                                  sc(x + bx * s + (r + grow) * s), sc(cy + by * s + dy + (r + grow) * s)], fill=255)
                                       for bx, by, r in blobs])
        img = paint(img, sol_full(sz, '#ff9fbd'), canopy(.05 * s, .02))
        img = paint(img, sol_full(sz, '#ffc4d6'), canopy(0, 0))
    # 水面波紋與飄落花瓣
    rng = np.random.default_rng(7)
    def ripples(d):
        for _ in range(26):
            x = rng.uniform(0, W); y = rng.uniform(yh + 40, H - 20); w = rng.uniform(18, 46)
            d.arc([sc(x - w), sc(y - w * .25), sc(x + w), sc(y + w * .25)], 10, 170, fill=255, width=3 * k)
    img = paint(img, sol_full(sz, '#ffffff'), mask(sz, ripples), .45)
    petals = []
    for _ in range(34):
        petals.append((rng.uniform(0, W), rng.uniform(yh + 30, H - 30), rng.uniform(4, 7)))
    img = paint(img, sol_full(sz, '#ffb7cd'), mask(sz, lambda d: [d.ellipse([sc(x - s), sc(y - s * .55), sc(x + s), sc(y + s * .55)], fill=255) for x, y, s in petals]), .85)
    # 岸邊草叢與石頭
    img = paint(img, sol_full(sz, '#8fdc8a'), E(0, H, H * .12, H * .12))
    img = paint(img, sol_full(sz, '#8fdc8a'), E(W, H, H * .12, H * .12))
    for x, y, rx in [(W * .07, H * .95, W * .03), (W * .93, H * .93, W * .028)]:
        img = paint(img, sol_full(sz, '#b9a392'), E(x + 4, y + 5, rx, rx * .5), .6)
        img = paint(img, sol_full(sz, '#e8dccd'), E(x, y, rx, rx * .5))
        img = paint(img, sol_full(sz, '#ffffff'), E(x - rx * .3, y - rx * .2, rx * .3, rx * .1), .6)
    img.convert('RGB').resize((W, H), Image.LANCZOS).save(out, optimize=True)


def sol_full(sz, color):
    return Image.new('RGB', sz, rgb(color))


if __name__ == '__main__':
    out_dir = sys.argv[1]
    os.makedirs(out_dir, exist_ok=True)
    for color in CLAY:
        make_lily(color, os.path.join(out_dir, f'lily_{color}.png'))
    make_frog(os.path.join(out_dir, 'frog.png'))
    make_koi(os.path.join(out_dir, 'koi.png'))
    make_gem(os.path.join(out_dir, 'gem_blue.png'))
    make_bg(os.path.join(out_dir, 'bg_pond.png'))
    print('done ->', out_dir)
