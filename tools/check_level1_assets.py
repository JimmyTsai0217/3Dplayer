#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""檢查第 1 關素材：檔名、尺寸、透明背景（用法：python3 check_level1_assets.py <素材資料夾>）。
只讀取本機檔案，不連網。"""
import os, sys
from PIL import Image

SPEC = {  # 檔名: (尺寸, 是否需要透明背景)
    'lily_red.png': ((512, 512), True), 'lily_orange.png': ((512, 512), True),
    'lily_yellow.png': ((512, 512), True), 'lily_green.png': ((512, 512), True),
    'lily_blue.png': ((512, 512), True), 'frog.png': ((512, 512), True),
    'koi.png': ((640, 320), True), 'gem_blue.png': ((384, 384), True),
    'bg_pond.jpg': ((1600, 900), False),
}

def check(folder):
    ok = True
    for name, (size, transparent) in SPEC.items():
        path = os.path.join(folder, name)
        if not os.path.isfile(path):
            print(f'[缺少] {name}'); ok = False; continue
        im = Image.open(path)
        problems = []
        if im.size != size:
            problems.append(f'尺寸 {im.size}，應為 {size}')
        if transparent:
            if 'A' not in im.getbands():
                problems.append('沒有 alpha 通道')
            else:
                a = im.convert('RGBA').getchannel('A')
                w, h = a.size
                corners = [a.getpixel(p) for p in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]]
                if any(v > 0 for v in corners):
                    problems.append('四個角不是透明（背景未去除）')
                if a.getextrema()[0] == 255:
                    problems.append('完全不透明')
        print(f'[{"OK" if not problems else "問題"}] {name}' + ('' if not problems else '：' + '；'.join(problems)))
        ok = ok and not problems
    return ok

if __name__ == '__main__':
    sys.exit(0 if check(sys.argv[1]) else 1)
