#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 AI 生圖原檔（raw/）處理成遊戲用規格：依 alpha 裁切主體、等比縮放置中到規格尺寸。
用法：python3 process_level1_raw.py <raw資料夾> <輸出資料夾>
只讀寫本機檔案，不連網。背景已是透明 alpha 的原檔不需去背；bg_pond 為半透明的立體盆景，不適合全螢幕背景，本腳本不處理。"""
import os, sys
from PIL import Image

SPEC = {  # 原檔名: (輸出尺寸, 輸出檔名)
    'lily_red.png': ((512, 512), 'lily_red.png'),
    'lily_orange.png': ((512, 512), 'lily_orange.png'),
    'lily_yellow.png': ((512, 512), 'lily_yellow.png'),
    'lily_green.png': ((512, 512), 'lily_green.png'),
    'lily_blue.png': ((512, 512), 'lily_blue.png'),
    'koi.png': ((640, 320), 'koi.png'),
    'gem_blue.png': ((384, 384), 'gem_blue.png'),
    'frog.png': ((512, 512), 'frog.png'),
}
# 背景 bg_pond_v2.jpeg：16:9 滿版，直接縮放成 bg_pond.jpg（由 process_background 處理）
MARGIN = 0.03  # 主體四周留白比例


def process(src, dst, size):
    im = Image.open(src).convert('RGBA')
    a = im.getchannel('A')
    bbox = a.point(lambda v: 255 if v > 8 else 0).getbbox()  # 只取有效像素，忽略近乎透明的雜訊
    im = im.crop(bbox)
    tw, th = size
    inner_w, inner_h = tw * (1 - 2 * MARGIN), th * (1 - 2 * MARGIN)
    scale = min(inner_w / im.width, inner_h / im.height)
    nw, nh = max(1, round(im.width * scale)), max(1, round(im.height * scale))
    im = im.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new('RGBA', size, (0, 0, 0, 0))
    canvas.alpha_composite(im, ((tw - nw) // 2, (th - nh) // 2))
    canvas.save(dst, optimize=True)
    return canvas.size, os.path.getsize(dst)


if __name__ == '__main__':
    raw, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    for src_name, (size, dst_name) in SPEC.items():
        src = os.path.join(raw, src_name)
        if not os.path.isfile(src):
            print('[略過] 找不到', src_name); continue
        s, n = process(src, os.path.join(out, dst_name), size)
        print(f'[OK] {dst_name} {s} {n // 1024} KB')


def process_background(src, dst, size=(1600, 900)):
    """滿版背景：縮放成 16:9 的 JPEG（不去背、不留白）。"""
    im = Image.open(src).convert('RGB').resize(size, Image.LANCZOS)
    im.save(dst, 'JPEG', quality=85, optimize=True, progressive=True)
    return os.path.getsize(dst)
