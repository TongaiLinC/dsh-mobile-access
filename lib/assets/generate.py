#!/usr/bin/env python3
"""dsh-mobile-access 品牌图标生成器 · v3「月轮海窗」

品牌主角是鲸鱼娘（`whale-girl.png`，授权见同目录 NOTICE-whale-girl.md，CC BY-NC-SA 4.0）。
设计语言：深海夜蓝渐变 → 一扇月白「舷窗」里探出鲸鱼娘 → 右上角三星信号弧（远程连接）、
左上奶油色星芒（灵感）与底部气泡（海洋）。小型 favicon 改用简化的白鲸剪影，保证 16–32px 可读。

用法（需要 Pillow ≥ 10 与 numpy，建议 Python 3.12）：
    python generate.py            # 重新生成全部 PNG 与 preview.png
    python generate.py --check    # 校验所有产物存在、尺寸正确
    python generate.py --report   # 打印产物尺寸与体积

约定：PWA 资产文件名保持不变（lib/pwa.js 的 PWA_ASSETS / SPLASH 白名单直接引用）；
图标为不透明 RGB（iOS / Android 自行裁切圆角或圆形容器），favicon-32 带透明圆角。
"""
from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
MASCOT = HERE / "whale-girl.png"

SS = 3                      # 图标超采样倍数（最终 ⊆ 目标像素的 SS 倍绘制，再 LANCZOS 缩回）
MASKABLE_SCALE = 0.74       # maskable 主体缩放：全部内容落入中心 80% 安全圆
ICON_RADIUS_FRAC = 0.225    # 启动图里图标块的圆角比例（类 iOS squircle 观感）
SPLASH_TILE_FRAC = 0.30     # 启动图图标块占屏宽比例
SPLASH_FOCUS_Y = 0.435      # 启动图徽标中心所在屏高比例

# ---------------------------------------------------------------- palette --
DEEP = "#05102B"
MID = "#0B2A70"
ROYAL = "#1650C7"
AZURE = "#2E7BFF"
MOON_WHITE = "#FBFDFF"
MOON_BLUE = "#C4E0FF"
ICE = "#EAF6FF"
CREAM = "#FFE8A5"

# 产物清单：文件名 → (宽, 高, 色彩模式)
ICON_SPECS = {
    "icon-192.png": (192, 192, "RGB"),
    "icon-512.png": (512, 512, "RGB"),
    "icon-maskable-192.png": (192, 192, "RGB"),
    "icon-maskable-512.png": (512, 512, "RGB"),
    "apple-touch-icon-180.png": (180, 180, "RGB"),
    "favicon-32.png": (32, 32, "RGBA"),
}
SPLASH_SPECS = {
    "splash-1170x2532.png": (1170, 2532),
    "splash-1179x2556.png": (1179, 2556),
    "splash-1284x2778.png": (1284, 2778),
    "splash-1290x2796.png": (1290, 2796),
    "splash-1668x2388.png": (1668, 2388),
    "splash-2048x2732.png": (2048, 2732),
}


# ------------------------------------------------------------- primitives --
def _hex(h: str) -> np.ndarray:
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32)


def _ramp(t: np.ndarray, stops) -> np.ndarray:
    """Piecewise-linear RGB colour ramp over a float array t∈[0,1]."""
    pos = [p for p, _ in stops]
    cols = [_hex(c) for _, c in stops]
    out = np.empty(t.shape + (3,), dtype=np.float32)
    for ch in range(3):
        out[..., ch] = np.interp(t, pos, [c[ch] for c in cols])
    return out


def _to_image(arr: np.ndarray, alpha: np.ndarray | None = None) -> Image.Image:
    a = np.clip(arr, 0, 255)
    if alpha is None:
        alpha = np.full(a.shape[:2], 255.0, dtype=np.float32)
    rgba = np.dstack([a, np.clip(alpha, 0, 255)])
    return Image.fromarray(np.clip(np.rint(rgba), 0, 255).astype(np.uint8), "RGBA")


def _blank(size) -> Image.Image:
    if isinstance(size, int):
        size = (size, size)
    return Image.new("RGBA", size, (0, 0, 0, 0))


def _rgba(h: str, a: int = 255):
    r, g, b = _hex(h)
    return int(r), int(g), int(b), a


def _round_polyline(draw: ImageDraw.ImageDraw, pts, fill, width: float) -> None:
    """Polyline with round joins and round caps."""
    width = max(1, int(round(width)))
    xy = [(float(x), float(y)) for x, y in pts]
    draw.line(xy, fill=fill, width=width, joint="curve")
    r = width / 2.0
    for x, y in (xy[0], xy[-1]):
        draw.ellipse((x - r, y - r, x + r, y + r), fill=fill)


def _arc_points(cx: float, cy: float, radius: float, a0: float, a1: float, steps: int = 48):
    out = []
    for i in range(steps + 1):
        ang = math.radians(a0 + (a1 - a0) * i / steps)
        out.append((cx + radius * math.cos(ang), cy + radius * math.sin(ang)))
    return out


def _star4(draw: ImageDraw.ImageDraw, cx: float, cy: float, r: float, fill) -> None:
    """Four-point sparkle with concave sides (r=1 at the four tips)."""
    pts = []
    for i in range(144):
        th = 2.0 * math.pi * i / 144
        rr = r * (abs(math.cos(2.0 * th)) ** 1.45)
        pts.append((cx + rr * math.cos(th), cy + rr * math.sin(th)))
    draw.polygon(pts, fill=fill)


def _cubic(p0, p1, p2, p3, n: int = 28):
    out = []
    for i in range(n + 1):
        t = i / n
        mt = 1.0 - t
        x = mt ** 3 * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t ** 3 * p3[0]
        y = mt ** 3 * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t ** 3 * p3[1]
        out.append((x, y))
    return out


# ------------------------------------------------------------ background --
def ocean_bg(S: int) -> Image.Image:
    """Full-bleed deep-ocean gradient + glow + faint concentric ripples."""
    xs, ys = np.meshgrid(np.linspace(0.0, 1.0, S, dtype=np.float32),
                         np.linspace(0.0, 1.0, S, dtype=np.float32))
    t = np.clip(0.82 * ys + 0.18 * xs, 0.0, 1.0)
    base = _ramp(t, [(0.0, "#04102A"), (0.34, "#0A2768"), (0.70, "#1550C6"), (1.0, AZURE)])
    dx, dy = xs - 0.5, ys - 0.455
    dist = np.sqrt(dx * dx + dy * dy)
    glow = np.clip(1.0 - dist / 0.78, 0.0, 1.0) ** 2
    base = base * (1.0 - 0.38 * glow[..., None]) + _hex("#5FA8FF") * (0.38 * glow[..., None])
    vig = np.clip((dist - 0.52) / 0.36, 0.0, 1.0) ** 2
    base = base * (1.0 - 0.24 * vig[..., None])
    img = _to_image(base)
    # 沉睡在底部的声呐涟漪：以底边中点为圆心的同心弧
    rings = _blank(S)
    d = ImageDraw.Draw(rings)
    cx, cy = 0.5 * S, 1.035 * S
    wline = max(1, int(round(S * 0.0030)))
    for i, frac in enumerate((0.30, 0.385, 0.47, 0.555, 0.64, 0.725, 0.81, 0.895, 0.98)):
        r = frac * S
        a = max(8, int(30 - i * 2.4))
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(190, 225, 255, a), width=wline)
    img.alpha_composite(rings)
    return img


def _vignette_rgba(w: int, h: int, arr: np.ndarray) -> Image.Image:
    return _to_image(arr)


# ------------------------------------------------------------ mascot art --
_MASCOT_CACHE = {}


def _mascot() -> Image.Image:
    if "src" not in _MASCOT_CACHE:
        if not MASCOT.exists():
            raise FileNotFoundError(f"missing mascot source: {MASCOT}")
        _MASCOT_CACHE["src"] = Image.open(MASCOT).convert("RGBA")
    return _MASCOT_CACHE["src"]


def _emblem_layer(S: int) -> Image.Image:
    """Transparent layer with porthole, whale-girl, signal arcs, sparkles, bubbles."""
    src = _mascot()
    sw, sh = src.size
    # improved-1.png 的有效像素范围（用于把角色视觉居中，而非按透明画布居中）
    alpha_np = np.asarray(src.split()[3])
    ys_, xs_ = np.where(alpha_np > 48)
    vx0, vx1, vy0, vy1 = xs_.min(), xs_.max() + 1, ys_.min(), ys_.max() + 1
    vw, vh = vx1 - vx0, vy1 - vy0

    em = _blank(S)
    cx, cy, R = 0.500 * S, 0.475 * S, 0.345 * S

    # 1) 舷窗投影
    layer = _blank(S)
    ImageDraw.Draw(layer).ellipse((cx - R, cy - R + 0.014 * S, cx + R, cy + R + 0.014 * S),
                                  fill=(3, 11, 34, 165))
    em.alpha_composite(layer.filter(ImageFilter.GaussianBlur(S * 0.028)))

    # 2) 舷窗外圈柔光
    layer = _blank(S)
    gr = R + 0.018 * S
    ImageDraw.Draw(layer).ellipse((cx - gr, cy - gr, cx + gr, cy + gr), fill=(160, 212, 255, 95))
    em.alpha_composite(layer.filter(ImageFilter.GaussianBlur(S * 0.032)))

    # 3) 月白舷窗（径向/纵向微渐变）
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    mask = np.clip(R - dist + 0.5, 0.0, 1.0)
    tt = np.clip((yy - (cy - R)) / (2.0 * R), 0.0, 1.0)
    grad = _ramp(tt, [(0.0, "#FFFFFF"), (0.42, "#F2F9FF"), (1.0, MOON_BLUE)])
    # 左上微光
    hl = np.clip(1.0 - np.sqrt((xx - (cx - 0.34 * R)) ** 2 + (yy - (cy - 0.40 * R)) ** 2) / (1.05 * R), 0, 1) ** 2
    grad = grad + (255.0 - grad) * (0.35 * hl[..., None])
    disc = _to_image(grad, mask * 255.0)
    em.alpha_composite(disc)

    # 4) 窗沿：亮白内描边 + 外圈细线
    rim = _blank(S)
    d = ImageDraw.Draw(rim)
    w1 = max(1, int(round(S * 0.0072)))
    d.ellipse((cx - R + w1 / 2, cy - R + w1 / 2, cx + R - w1 / 2, cy + R - w1 / 2),
              outline=(255, 255, 255, 238), width=w1)
    em.alpha_composite(rim)
    rim2 = _blank(S)
    d2 = ImageDraw.Draw(rim2)
    r2 = R + 0.015 * S
    w2 = max(1, int(round(S * 0.0032)))
    d2.ellipse((cx - r2, cy - r2, cx + r2, cy + r2), outline=(198, 228, 255, 96), width=w2)
    em.alpha_composite(rim2)

    # 5) 鲸鱼娘：按视觉高度 0.672S 居中（略溢出舷窗下沿，增加层次）
    target_vh = 0.672 * S
    H = int(round(target_vh * sh / vh))
    mascot = src.resize((int(round(H * sw / sh)), H), Image.LANCZOS)
    mw, mh = mascot.size
    vcx, vcy = (vx0 + vx1) / 2.0, (vy0 + vy1) / 2.0
    mx = int(round(0.5 * S - vcx * H / sh))
    my = int(round(0.481 * S - vcy * H / sh))
    # 5a) 角色在窗内的柔影
    ch_a = mascot.split()[3]
    blur = max(1.0, S * 0.0085)
    sh_a = ch_a.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * 0.33))
    sh = Image.new("RGBA", mascot.size, (14, 38, 96, 0))
    sh.putalpha(sh_a)
    em.alpha_composite(sh, (mx + int(round(S * 0.006)), my + int(round(S * 0.011))))
    em.alpha_composite(mascot, (mx, my))

    # 6) 右上角信号弧（沿用旧标识的「远程连接」意象）
    ax, ay = 0.775 * S, 0.180 * S
    arcs = _blank(S)
    d = ImageDraw.Draw(arcs)
    ice_fill = (234, 246, 255, 244)
    dr = 0.020 * S
    d.ellipse((ax - dr, ay - dr, ax + dr, ay + dr), fill=ice_fill)
    for rad in (0.060, 0.0955, 0.131):
        pts = _arc_points(ax, ay, rad * S, -84.0, -13.0, 48)
        _round_polyline(d, pts, ice_fill, S * 0.0225)
    em.alpha_composite(arcs)

    # 7) 左上奶油色双星芒
    sp = _blank(S)
    d = ImageDraw.Draw(sp)
    _star4(d, 0.160 * S, 0.190 * S, 0.058 * S, _rgba(CREAM, 250))
    _star4(d, 0.240 * S, 0.108 * S, 0.0235 * S, _rgba(CREAM, 232))
    em.alpha_composite(sp)

    # 8) 气泡点缀
    bub = _blank(S)
    d = ImageDraw.Draw(bub)
    for bx, by, br, ba in ((0.136, 0.846, 0.0130, 115), (0.204, 0.906, 0.0075, 88),
                           (0.886, 0.800, 0.0165, 100), (0.927, 0.864, 0.0080, 78)):
        d.ellipse(((bx - br) * S, (by - br) * S, (bx + br) * S, (by + br) * S),
                  fill=(214, 236, 255, ba))
    em.alpha_composite(bub)
    return em


def icon_image(px: int, maskable: bool = False) -> Image.Image:
    """不透明 RGB 方形图标（px×px）。maskable=True 时主体缩入 80% 安全圆。"""
    S = px * SS
    bg = ocean_bg(S)
    if maskable:
        Se = int(round(S * MASKABLE_SCALE))
        if (S - Se) % 2:
            Se -= 1
        off = (S - Se) // 2
        em = _emblem_layer(Se)
        bg.alpha_composite(em, (off, off))
    else:
        em = _emblem_layer(S)
        bg.alpha_composite(em)
    out = bg.convert("RGB").resize((px, px), Image.LANCZOS)
    return out


def _resize_rgba(img: Image.Image, size) -> Image.Image:
    """Resize RGBA without dark fringes (channels resized separately)."""
    r, g, b, a = img.split()
    rgb = Image.merge("RGB", (r, g, b)).resize(size, Image.LANCZOS)
    a = a.resize(size, Image.LANCZOS)
    out = rgb.convert("RGBA")
    out.putalpha(a)
    return out


# -------------------------------------------------------------- favicon --
def favicon_master() -> Image.Image:
    """简化白鲸 + 星芒，透明圆角方块（1024 画布，供缩小到 32/48/64）。"""
    S = 1024
    canvas = ocean_bg(S)
    rr = _blank(S)
    ImageDraw.Draw(rr).rounded_rectangle((0, 0, S - 1, S - 1), radius=0.23 * S, fill=(255, 255, 255, 255))
    # 左上高光，让深蓝底不沉闷
    hl = _blank(S)
    ImageDraw.Draw(hl).ellipse((-0.45 * S, -0.60 * S, 0.72 * S, 0.42 * S), fill=(120, 190, 255, 58))
    canvas.alpha_composite(hl.filter(ImageFilter.GaussianBlur(S * 0.045)))
    canvas.putalpha(rr.split()[3])

    whale = _blank(S)
    d = ImageDraw.Draw(whale)
    white = (248, 251, 255, 255)
    # 身体
    d.ellipse((0.130 * S, 0.452 * S, 0.712 * S, 0.790 * S), fill=white)
    # 尾巴（上扬的分叉尾鳍，与身体相连）
    A = (0.640 * S, 0.570 * S)
    tipL = (0.702 * S, 0.300 * S)
    notch = (0.825 * S, 0.445 * S)
    tipR = (0.940 * S, 0.296 * S)
    C = (0.800 * S, 0.612 * S)
    D = (0.700 * S, 0.700 * S)
    pts = []
    pts += _cubic(A, (0.672 * S, 0.470 * S), (0.676 * S, 0.372 * S), tipL)
    pts += _cubic(tipL, (0.740 * S, 0.350 * S), (0.792 * S, 0.398 * S), notch)
    pts += _cubic(notch, (0.862 * S, 0.398 * S), (0.916 * S, 0.352 * S), tipR)
    pts += _cubic(tipR, (0.895 * S, 0.430 * S), (0.860 * S, 0.530 * S), C)
    pts += _cubic(C, (0.780 * S, 0.660 * S), (0.740 * S, 0.690 * S), D)
    pts += _cubic(D, (0.700 * S, 0.640 * S), (0.668 * S, 0.600 * S), A)
    d.polygon(pts, fill=white)
    # 眼睛（深海军蓝）与高光
    eye = _rgba("#0A2357")
    ex, ey, er = 0.292 * S, 0.582 * S, 0.0235 * S
    d.ellipse((ex - er, ey - er, ex + er, ey + er), fill=eye)
    hr = 0.0075 * S
    d.ellipse((ex - er * 0.45 - hr, ey - er * 0.45 - hr, ex - er * 0.45 + hr, ey - er * 0.45 + hr),
              fill=(255, 255, 255, 255))
    # 微笑
    d.arc((0.176 * S, 0.598 * S, 0.292 * S, 0.712 * S), start=24, end=104, fill=eye,
          width=int(round(S * 0.0135)))
    canvas.alpha_composite(whale)

    # 头顶奶油星芒 + 水珠
    sp = _blank(S)
    d = ImageDraw.Draw(sp)
    _star4(d, 0.300 * S, 0.268 * S, 0.082 * S, _rgba(CREAM, 252))
    d.ellipse((0.190 * S, 0.330 * S, 0.218 * S, 0.358 * S), fill=(234, 246, 255, 235))
    d.ellipse((0.398 * S, 0.356 * S, 0.417 * S, 0.375 * S), fill=(234, 246, 255, 210))
    canvas.alpha_composite(sp)
    return canvas


def favicon_image(px: int = 32) -> Image.Image:
    return _resize_rgba(favicon_master(), (px, px))


# --------------------------------------------------------------- splash --
_FONT_DIRS = [Path("C:/Windows/Fonts"), Path("/usr/share/fonts/truetype"), Path("/System/Library/Fonts")]


def _find_font(names, px: int):
    for d in _FONT_DIRS:
        for n in names:
            p = d / n
            if p.exists():
                try:
                    return ImageFont.truetype(str(p), px)
                except OSError:
                    pass
    for n in ("DejaVuSans-Bold.ttf" if any("bd" in x or "Bold" in x for x in names) else "DejaVuSans.ttf",):
        try:
            return ImageFont.truetype(n, px)
        except OSError:
            pass
    return None


def _cjk_font(px: int, bold: bool = True):
    names = (["msyhbd.ttc", "msyh.ttc", "msjhbd.ttc"] if bold else ["msyh.ttc", "msjh.ttc"]) + \
            ["NotoSansCJK-Bold.ttc" if bold else "NotoSansCJK-Regular.ttc", "NotoSansSC-Bold.otf", "PingFang.ttc"]
    return _find_font(names, px)


def _latin_font(px: int, bold: bool = False):
    names = ["segoeuib.ttf", "seguisb.ttf", "arialbd.ttf"] if bold else ["segoeui.ttf", "arial.ttf"]
    return _find_font(names, px)


def _draw_tracking(draw: ImageDraw.ImageDraw, cx: float, cy: float, text: str, font, fill, tracking: float):
    if font is None:
        return
    widths = [draw.textlength(ch, font=font) for ch in text]
    total = sum(widths) + tracking * max(0, len(text) - 1)
    x = cx - total / 2.0
    for ch, wc in zip(text, widths):
        draw.text((x, cy), ch, font=font, fill=fill, anchor="lm")
        x += wc + tracking


def splash_image(w: int, h: int) -> Image.Image:
    # 纵向暗夜渐变
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    t = np.clip(yy / max(1, h - 1), 0.0, 1.0)
    base = _ramp(t, [(0.0, "#030C22"), (0.40, "#071E54"), (0.74, "#0E3A96"), (1.0, "#1957D0")])
    cx, cy = 0.5 * w, SPLASH_FOCUS_Y * h
    T = int(round(SPLASH_TILE_FRAC * w))
    # 徽标后的呼吸光
    dx = (xx - cx) / w
    dy = (yy - cy) / w
    dist = np.sqrt(dx * dx + dy * dy)
    glow = np.clip(1.0 - dist / 0.62, 0.0, 1.0) ** 2
    base = base * (1.0 - 0.42 * glow[..., None]) + _hex("#3F8FFF") * (0.42 * glow[..., None])
    vig = np.clip((dist - 0.52) / 0.5, 0.0, 1.0) ** 2
    base = base * (1.0 - 0.22 * vig[..., None])
    img = _to_image(base)

    # 同心声呐环（以徽标为中心向外扩散）
    rings = _blank((w, h))
    d = ImageDraw.Draw(rings)
    wline = max(2, int(round(w * 0.0032)))
    for i, mult in enumerate((0.78, 1.06, 1.36, 1.68, 2.02, 2.38)):
        rr = T * mult
        a = max(8, int(44 - i * 6.5))
        d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), outline=(176, 216, 255, a), width=wline)
    img.alpha_composite(rings)

    # 细碎星点（固定摆放，不引入随机性）
    stars = _blank((w, h))
    d = ImageDraw.Draw(stars)
    for fx, fy, fr, fa in ((0.115, 0.095, 0.0045, 150), (0.845, 0.135, 0.0035, 120), (0.912, 0.252, 0.0060, 110),
                           (0.155, 0.286, 0.0050, 90), (0.735, 0.062, 0.0030, 110), (0.085, 0.565, 0.0038, 80),
                           (0.925, 0.652, 0.0035, 85), (0.130, 0.805, 0.0052, 90), (0.865, 0.878, 0.0058, 95),
                           (0.560, 0.058, 0.0030, 120), (0.34, 0.155, 0.0028, 90), (0.68, 0.205, 0.0030, 80)):
        rr = fr * w
        d.ellipse((fx * w - rr, fy * h - rr, fx * w + rr, fy * h + rr), fill=(220, 238, 255, fa))
    # 两颗小星芒，呼应图标
    _star4(d, 0.155 * w, 0.185 * h, 0.020 * w, _rgba(CREAM, 205))
    _star4(d, 0.855 * w, 0.305 * h, 0.013 * w, _rgba(CREAM, 185))
    img.alpha_composite(stars)

    # 图标块（当前品牌图标，裁成圆角方块）
    tx, ty = (w - T) // 2, int(round(cy - T / 2))
    tile = icon_image(T).convert("RGBA")
    radius = int(round(T * ICON_RADIUS_FRAC))
    mask = Image.new("L", (T, T), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, T - 1, T - 1), radius=radius, fill=255)
    # 投影
    sh = _blank((w, h))
    ImageDraw.Draw(sh).rounded_rectangle((tx, ty + int(T * 0.045), tx + T, ty + T + int(T * 0.045)),
                                         radius=radius, fill=(1, 6, 22, 185))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(T * 0.075)))
    # 外发光让徽标从深蓝背景里浮起来
    gl = _blank((w, h))
    ImageDraw.Draw(gl).rounded_rectangle((tx - int(T * 0.015), ty - int(T * 0.015), tx + T + int(T * 0.015), ty + T + int(T * 0.015)),
                                         radius=radius + int(T * 0.015), fill=(96, 160, 255, 70))
    img.alpha_composite(gl.filter(ImageFilter.GaussianBlur(T * 0.055)))
    tile.putalpha(mask)
    img.alpha_composite(tile, (tx, ty))
    # 窗沿高光
    rim = _blank((w, h))
    ImageDraw.Draw(rim).rounded_rectangle((tx, ty, tx + T - 1, ty + T - 1), radius=radius,
                                          outline=(255, 255, 255, 46), width=max(2, int(round(T * 0.006))))
    img.alpha_composite(rim)

    # 品牌字标
    d = ImageDraw.Draw(img)
    main_px = int(round(T * 0.235))
    cap_px = max(12, int(round(T * 0.074)))
    f_main = _cjk_font(main_px, True)
    f_cap = _latin_font(cap_px, True)
    y_main = ty + T + int(round(T * 0.33))
    if f_main is not None:
        d.text((w / 2.0, y_main), "DSH 移动端", font=f_main, fill=(246, 250, 255, 252), anchor="mm")
        y_cap = y_main + int(round(T * 0.235))
        if f_cap is not None:
            _draw_tracking(d, w / 2.0, y_cap, "DEEPSEEK HARNESS · MOBILE", f_cap,
                           (164, 202, 255, 228), cap_px * 0.26)
    return img.convert("RGB")


# --------------------------------------------------------------- preview --
def preview_image() -> Image.Image:
    """Assets 总览：深/浅表面、多尺寸、maskable 安全区、favicon 与启动图。"""
    W, H = 1200, 1460
    sheet = Image.new("RGB", (W, H), "#071022")
    d = ImageDraw.Draw(sheet)
    cols = {"ink": "#F3F8FF", "sub": "#8DB2EC", "muted": "#6C86B0", "line": "#1A335E"}
    f_title = _cjk_font(34, True) or _latin_font(34, True)
    f_h2 = _cjk_font(17, True) or _latin_font(17, True)
    f_small = _latin_font(13, True)
    f_tiny = _latin_font(11, False)
    d.text((48, 38), "dsh-mobile-access  品牌图标", font=f_title, fill=cols["ink"])
    d.text((48, 86), "WHALE-GIRL IDENTITY  ·  PWA ICON SYSTEM  ·  v3", font=f_small, fill=cols["sub"])
    d.line((48, 116, W - 48, 116), fill=cols["line"], width=1)

    icons = {}
    for name in ICON_SPECS:
        p = HERE / name
        if p.exists():
            icons[name] = Image.open(p).convert("RGBA")

    # ---- Row A: dark & light surfaces with icon-512 @256
    pad = 48
    gap = 24
    card_w = (W - pad * 2 - gap) // 2
    ya, ha = 148, 372
    dark = (pad, ya, pad + card_w, ya + ha)
    light = (pad + card_w + gap, ya, W - pad, ya + ha)
    d.rounded_rectangle(dark, radius=26, fill="#0D1A31", outline="#203A66", width=1)
    d.rounded_rectangle(light, radius=26, fill="#EFF4FB", outline="#D5E0F0", width=1)
    disp = 256
    ic = icons["icon-512.png"].resize((disp, disp), Image.LANCZOS)
    sheet.paste(ic, (pad + (card_w - disp) // 2, ya + 34), ic)
    sheet.paste(ic, (pad + card_w + gap + (card_w - disp) // 2, ya + 34), ic)
    d.text((dark[0] + 26, ya + ha - 46), "DARK SURFACE  ·  icon-512.png", font=f_tiny, fill="#9CB7E2")
    d.text((light[0] + 26, ya + ha - 46), "LIGHT SURFACE  ·  icon-512.png", font=f_tiny, fill="#52698C")

    # ---- Row B: three product sizes
    yb = ya + ha + 28
    hb = 300
    cw3 = (W - pad * 2 - gap * 2) // 3
    titles = ["PWA ANY  ·  192", "PWA MASKABLE  ·  192（80% 安全圆）", "APPLE-TOUCH  ·  180"]
    names = ["icon-192.png", "icon-maskable-192.png", "apple-touch-icon-180.png"]
    for i, (title, name) in enumerate(zip(titles, names)):
        x0 = pad + i * (cw3 + gap)
        box = (x0, yb, x0 + cw3, yb + hb)
        d.rounded_rectangle(box, radius=22, fill="#0D1A31", outline="#203A66", width=1)
        im = icons[name]
        px0 = x0 + (cw3 - im.width) // 2
        py0 = yb + (hb - 52 - im.height) // 2
        sheet.paste(im.convert("RGB"), (px0, py0), im)
        if i == 1:
            # 80% safe circle dashed overlay
            cxm, cym = px0 + im.width / 2.0, py0 + im.height / 2.0
            rr = 0.40 * im.width
            for ang in range(0, 360, 12):
                d.arc((cxm - rr, cym - rr, cxm + rr, cym + rr), ang, ang + 6, fill="#FFD76A", width=2)
        d.text((x0 + 24, yb + hb - 42), title if (f_h2 is not None) else name, font=_cjk_font(15, True) or f_small,
               fill="#D8E6FC")

    # ---- Row C: favicon & splash
    yc = yb + hb + 28
    hc = 268
    lx = (pad, yc, pad + 470, yc + hc)
    rx = (pad + 470 + gap, yc, W - pad, yc + hc)
    d.rounded_rectangle(lx, radius=22, fill="#0D1A31", outline="#203A66", width=1)
    d.rounded_rectangle(rx, radius=22, fill="#0D1A31", outline="#203A66", width=1)
    d.text((lx[0] + 24, yc + 20), "FAVICON  ·  32 / 128", font=f_small, fill="#9CB7E2")
    fav = icons["favicon-32.png"]
    # browser-tab mock
    tab = (lx[0] + 28, yc + 62, lx[0] + 190, yc + 106)
    d.rounded_rectangle(tab, radius=10, fill="#1B2C4B", outline="#2C4674", width=1)
    sheet.paste(fav, (tab[0] + 12, tab[1] + 12), fav)
    f_tab = _latin_font(14, True)
    if f_tab is not None:
        d.text((tab[0] + 54, tab[1] + 22), "DSH 移动端", font=_cjk_font(14, False) or f_tab, fill="#DCE9FF", anchor="lm")
    big = fav.resize((100, 100), Image.LANCZOS)
    sheet.paste(big, (lx[0] + 28, yc + 130), big)
    d.text((lx[0] + 148, yc + 152), "简化白鲸剪影", font=_cjk_font(15, True) or f_small, fill="#D8E6FC")
    d.text((lx[0] + 148, yc + 180), "16–32px 仍可辨认", font=_cjk_font(13, False) or f_tiny, fill="#8DA9D6")
    d.text((rx[0] + 24, yc + 20), "IOS SPLASH  ·  6 SIZES", font=f_small, fill="#9CB7E2")
    # thumbnails of splash
    for i, name in enumerate(("splash-1170x2532.png", "splash-1284x2778.png", "splash-1668x2388.png")):
        p = HERE / name
        if not p.exists():
            continue
        sp = Image.open(p).convert("RGB")
        th = 196
        tw = int(round(sp.width * th / sp.height))
        sp = sp.resize((tw, th), Image.LANCZOS)
        xsp = rx[0] + 26 + i * 168
        sheet.paste(sp, (xsp, yc + 50))
        d.rectangle((xsp - 1, yc + 49, xsp + tw, yc + 50 + th), outline="#2C4674", width=1)

    # ---- footer: palette dots + credits
    yf = yc + hc + 34
    d.text((pad, yf), "PALETTE", font=f_tiny, fill=cols["muted"])
    sw = [("#04102A", "深海夜"), (MID, "群青"), (ROYAL, "皇家蓝"), (AZURE, "晴空蓝"), (MOON_WHITE, "月白"), (CREAM, "星芒")]
    xsw = pad + 86
    for hx, _ in sw:
        d.rounded_rectangle((xsw, yf - 6, xsw + 34, yf + 14), radius=6, fill=hx, outline="#27406A", width=1)
        xsw += 44
    credit = "鲸鱼娘：上善无形「溟月」· 二创 ZipZipPipe · 修复 QYQCAMIAO  ·  CC BY-NC-SA 4.0（署名 · 非商用 · 相同方式共享）"
    fc = _cjk_font(14, False) or f_small
    d.text((pad, yf + 40), credit, font=fc, fill="#8DA6CF")
    return sheet.crop((0, 0, W, min(H, yf + 82)))


# ----------------------------------------------------------------- build --
def _save(img: Image.Image, name: str) -> None:
    img.save(HERE / name, "PNG", optimize=True)


def build() -> None:
    print(f"mascot: {MASCOT.name} ({_mascot().size[0]}×{_mascot().size[1]})")
    for name, (w, h, mode) in ICON_SPECS.items():
        if name == "favicon-32.png":
            img = favicon_image(w)
        elif name == "apple-touch-icon-180.png":
            img = icon_image(w, maskable=False)
        else:
            img = icon_image(w, maskable="maskable" in name)
        assert img.size == (w, h) and img.mode == mode, (name, img.size, img.mode)
        _save(img, name)
        print(f"  wrote {name}  {w}×{h}  {mode}")
    for name, (w, h) in SPLASH_SPECS.items():
        img = splash_image(w, h)
        assert img.size == (w, h) and img.mode == "RGB"
        _save(img, name)
        print(f"  wrote {name}  {w}×{h}")
    prev = preview_image()
    _save(prev, "preview.png")
    print(f"  wrote preview.png  {prev.size[0]}×{prev.size[1]}")


# ----------------------------------------------------------------- check --
def check() -> int:
    bad = []
    for name, (w, h, mode) in ICON_SPECS.items():
        p = HERE / name
        if not p.exists():
            bad.append(f"{name}: missing")
            continue
        with Image.open(p) as im:
            if im.size != (w, h) or im.mode != mode:
                bad.append(f"{name}: got {im.size} {im.mode}, want {(w, h)} {mode}")
    for name, (w, h) in SPLASH_SPECS.items():
        p = HERE / name
        if not p.exists():
            bad.append(f"{name}: missing")
            continue
        with Image.open(p) as im:
            if im.size != (w, h) or im.mode != "RGB":
                bad.append(f"{name}: got {im.size} {im.mode}, want {(w, h)} RGB")
    for extra in ("preview.png", "whale-girl.png", "NOTICE-whale-girl.md", "LICENSE-whale-girl-CC-BY-NC-SA-4.0.txt"):
        if not (HERE / extra).exists():
            bad.append(f"{extra}: missing")
    total = 0
    for name in list(ICON_SPECS) + list(SPLASH_SPECS) + ["preview.png"]:
        p = HERE / name
        if p.exists():
            total += p.stat().st_size
    if bad:
        print("ASSET CHECK FAILED")
        for b in bad:
            print("  -", b)
        return 1
    print(f"ASSET CHECK OK — {len(ICON_SPECS)} icons + {len(SPLASH_SPECS)} splash + preview, {total / 1024 / 1024:.2f} MB total")
    return 0


def report() -> None:
    for name in list(ICON_SPECS) + list(SPLASH_SPECS) + ["preview.png", "whale-girl.png"]:
        p = HERE / name
        if p.exists():
            with Image.open(p) as im:
                print(f"{name:34s} {im.size[0]:>5}×{im.size[1]:<5} {im.mode:5s} {p.stat().st_size / 1024:8.1f} KB")


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--check", action="store_true", help="verify generated assets")
    parser.add_argument("--report", action="store_true", help="list asset sizes")
    args = parser.parse_args(argv)
    if args.check:
        return check()
    if args.report:
        report()
        return 0
    build()
    return check()


if __name__ == "__main__":
    sys.exit(main())
