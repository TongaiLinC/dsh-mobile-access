#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate every PNG asset used by the DSH mobile-access PWA (v2.0).

Everything is drawn from scratch with Pillow + numpy -- no external art
files -- so the whole set can be regenerated on any machine:

    python lib/assets/generate.py            # (re)write all PNGs
    python lib/assets/generate.py --check    # validate the files on disk

Look
----
Diagonal brand gradient #0B1220 -> #1E3A8A -> #3B82F6 with a white
handset glyph (rounded outline, terminal prompt `>_` in the screen) and
two signal arcs at the top-right corner.  The mark is vector-drawn at 4x
the target resolution and LANCZOS-downsampled, so even the 32 px favicon
keeps heavy, readable strokes.  No text, no emoji.

Files
-----
icon-192.png / icon-512.png                     purpose "any"
icon-maskable-192.png / icon-maskable-512.png   full-bleed bg, mark inside
                                                the 80%-diameter safe circle
apple-touch-icon-180.png                        opaque square (iOS adds the
                                                rounded corners itself)
favicon-32.png                                  simplified heavy variant
splash-*.png                                    opaque full-bleed iOS
                                                startup images
preview.png                                     contact sheet for review
"""

from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent

# --------------------------------------------------------------- palette --
NAVY = (11, 18, 32)        # #0B1220
BLUE = (30, 58, 138)       # #1E3A8A
ELECTRIC = (59, 130, 246)  # #3B82F6
MARK = (248, 250, 252)     # #F8FAFC
GRADIENT_STOPS = ((0.0, NAVY), (0.55, BLUE), (1.0, ELECTRIC))

SS = 4                  # supersampling factor for the vector mark
DESIGN = 1400.0         # design canvas, handset is 560 x 1000 units
# The mark's anti-aliased edge is quantised to a few alpha levels.  At 1 px
# wide the difference is invisible, but it cuts PNG entropy sharply (the AA
# rim otherwise dominates every file).
EDGE_STEP = 8

# --------------------------------------------------------- mark styles ----
# All values are in design units where the handset body is 1000 units tall.
STYLE_MAIN = {
    "phone": (200.0, 250.0, 760.0, 1250.0),
    "ring": 66.0,           # white outline thickness
    "phone_radius": 128.0,
    "screen_radius": 72.0,
    "stroke": 68.0,         # >_ stroke thickness
    "arcs": (110.0, 195.0),  # radii of the two signal arcs
    "arc_stroke": 64.0,
    "arc_span": (-88.0, -8.0),
}

# At 32 px a handset outline plus prompt turns to mush, so the favicon keeps
# only the terminal prompt: heavy strokes, one idea, still readable in a tab.
STYLE_SMALL = {
    "phone": None,                      # no handset outline at 32 px
    "glyph_box": (380.0, 400.0, 1020.0, 1000.0),
    "stroke": 150.0,
    "chev": 0.52,
    "gap": 0.16,
    "under": 0.46,
    "chev_h": 0.58,
    "center_glyph": True,
    "arcs": (),
    "arc_stroke": 0.0,
    "arc_span": (0.0, 0.0),
}

# ------------------------------------------------------------ file specs --
ICONS = (
    # name, px, style, content height (frac of icon, None = maskable safe fit), opaque_rgb
    ("icon-192.png", 192, STYLE_MAIN, 0.74, False),
    ("icon-512.png", 512, STYLE_MAIN, 0.74, False),
    ("icon-maskable-192.png", 192, STYLE_MAIN, None, False),
    ("icon-maskable-512.png", 512, STYLE_MAIN, None, False),
    ("apple-touch-icon-180.png", 180, STYLE_MAIN, 0.76, True),
    ("favicon-32.png", 32, STYLE_SMALL, 0.88, False),
)

SPLASHES = (
    ("splash-1170x2532.png", 1170, 2532),
    ("splash-1179x2556.png", 1179, 2556),
    ("splash-1284x2778.png", 1284, 2778),
    ("splash-1290x2796.png", 1290, 2796),
    ("splash-1668x2388.png", 1668, 2388),
    ("splash-2048x2732.png", 2048, 2732),
)

SPLASH_LOGO_FRAC = 0.30   # logo width, fraction of the splash width (28-32%)
ICON_GRADIENT_X = 0.55    # diagonal weight (0 = vertical, 1 = horizontal)
SAFE_FRAC = 0.80          # maskable safe-zone diameter
BUDGET_BYTES = 400 * 1024


# ------------------------------------------------------------- gradient --
def _gradient_image(w: int, h: int, x_weight: float) -> Image.Image:
    """Linear gradient through the brand stops, drawn with numpy."""
    xs = (np.arange(w, dtype=np.float32) + 0.5) / float(w)
    ys = (np.arange(h, dtype=np.float32) + 0.5) / float(h)
    grid_x, grid_y = np.meshgrid(xs, ys)
    t = x_weight * grid_x + (1.0 - x_weight) * grid_y
    t = (t - t.min()) / (t.max() - t.min())
    pos = [p for p, _ in GRADIENT_STOPS]
    out = np.empty(t.shape + (3,), np.float32)
    for ch in range(3):
        out[..., ch] = np.interp(t, pos, [c[ch] for _, c in GRADIENT_STOPS])
    return Image.fromarray(np.clip(np.rint(out), 0, 255).astype(np.uint8), "RGB")


# ------------------------------------------------------------------ mark --
def _round_polyline(draw: ImageDraw.ImageDraw, pts, fill, width: float) -> None:
    """Polyline with round joins *and* round end caps."""
    width = max(1, int(round(width)))
    draw.line([(int(round(x)), int(round(y))) for x, y in pts],
              fill=fill, width=width, joint="curve")
    r = width / 2.0
    for x, y in (pts[0], pts[-1]):
        draw.ellipse((x - r, y - r, x + r, y + r), fill=fill)


def _arc_points(cx: float, cy: float, radius: float,
                start_deg: float, end_deg: float, steps: int):
    angles = np.linspace(start_deg, end_deg, steps)
    return [(cx + radius * math.cos(math.radians(a)),
             cy + radius * math.sin(math.radians(a))) for a in angles]


def _draw_mark(mask: Image.Image, k: float, style: dict) -> None:
    """Draw the white mark mask; `k` = pixels per design unit."""
    draw = ImageDraw.Draw(mask)
    phone = style.get("phone")
    if phone is not None:
        px0, py0, px1, py1 = (v * k for v in phone)
        ring = style["ring"] * k
        # Handset: solid white body with a rounded screen knocked out of it.
        draw.rounded_rectangle((px0, py0, px1, py1),
                               radius=style["phone_radius"] * k, fill=255)
        sx0, sy0, sx1, sy1 = px0 + ring, py0 + ring, px1 - ring, py1 - ring
        draw.rounded_rectangle((sx0, sy0, sx1, sy1),
                               radius=style["screen_radius"] * k, fill=0)
        corner_x, corner_y = px1, py0
    else:
        # Tiny-size variant: prompt only, no handset, no signal arcs.
        sx0, sy0, sx1, sy1 = (v * k for v in style["glyph_box"])
        corner_x = corner_y = 0.0

    # Terminal prompt >_ inside the screen.
    sw, sh = sx1 - sx0, sy1 - sy0
    cy = (sy0 + sy1) / 2.0
    stroke = style["stroke"] * k
    pad = stroke * 1.02
    avail = sw - 2.0 * pad
    chev_w = avail * style.get("chev", 0.375)
    gap = avail * style.get("gap", 0.085)
    under_w = avail * style.get("under", 0.54)
    gh = min(sh * style.get("chev_h", 0.42), chev_w * 2.1)
    if style.get("center_glyph"):
        group_w = chev_w + (gap + under_w if under_w > 0.0 else 0.0)
        gx = sx0 + (sw - group_w) / 2.0
    else:
        gx = sx0 + pad
    _round_polyline(draw, [(gx, cy - gh / 2.0),
                           (gx + chev_w, cy),
                           (gx, cy + gh / 2.0)], 255, stroke)
    if under_w > 0.0:
        ux = gx + chev_w + gap
        _round_polyline(draw, [(ux, cy + gh / 2.0),
                               (ux + under_w, cy + gh / 2.0)], 255, stroke)

    # Signal arcs, concentric around the handset's top-right corner.
    if style["arcs"]:
        corner_x, corner_y = px1, py0
        a0, a1 = style["arc_span"]
        steps = max(12, int(abs(a1 - a0)))
        for radius in style["arcs"]:
            pts = _arc_points(corner_x, corner_y, radius * k, a0, a1, steps)
            _round_polyline(draw, pts, 255, style["arc_stroke"] * k)


def _design_bbox(style: dict):
    """Tight bounding box of the mark in design units (k = 1 render)."""
    mask = Image.new("L", (int(DESIGN), int(DESIGN)), 0)
    _draw_mark(mask, 1.0, style)
    box = mask.getbbox()
    if box is None:  # pragma: no cover - defensive
        raise RuntimeError("empty mark mask")
    return box[2] - box[0], box[3] - box[1]


def mark_mask(target_h_px: float, style: dict) -> Image.Image:
    """Anti-aliased L mask of the mark, exactly `target_h_px` tall."""
    target_h = max(2, int(round(target_h_px)))
    bw_u, bh_u = _design_bbox(style)
    k = target_h * SS / bh_u
    size = int(math.ceil(DESIGN * k)) + 8
    mask = Image.new("L", (size, size), 0)
    _draw_mark(mask, k, style)
    box = mask.getbbox()
    mask = mask.crop(box)
    width = max(1, int(round(mask.width * target_h / mask.height)))
    mask = mask.resize((width, target_h), Image.LANCZOS)
    if EDGE_STEP > 1:
        mask = mask.point(lambda v: min(255, int(round(v / EDGE_STEP)) * EDGE_STEP))
    return mask


def _composite_mark(bg: Image.Image, mask: Image.Image) -> Image.Image:
    """Centre the white mark on the background."""
    ink = Image.new("RGBA", mask.size, MARK + (255,))
    ink.putalpha(mask)
    layer = Image.new("RGBA", bg.size, (0, 0, 0, 0))
    layer.alpha_composite(ink, dest=((bg.width - mask.width) // 2,
                                     (bg.height - mask.height) // 2))
    return Image.alpha_composite(bg.convert("RGBA"), layer)


def maskable_content_frac(style: dict) -> float:
    """Mark height fraction that keeps the whole mark inside the safe circle."""
    bw_u, bh_u = _design_bbox(style)
    aspect = bw_u / bh_u
    return SAFE_FRAC / math.sqrt(1.0 + aspect * aspect)


# ------------------------------------------------------------- painters --
def icon_image(px: int, style: dict, content_frac: float) -> Image.Image:
    bg = _gradient_image(px, px, ICON_GRADIENT_X)
    return _composite_mark(bg, mark_mask(px * content_frac, style))


def splash_image(w: int, h: int) -> Image.Image:
    bg = _gradient_image(w, h, 0.0)  # vertical gradient: dark navy -> electric
    bw_u, bh_u = _design_bbox(STYLE_MAIN)
    logo_w = w * SPLASH_LOGO_FRAC
    return _composite_mark(bg, mark_mask(logo_w * bh_u / bw_u, STYLE_MAIN))


# --------------------------------------------------------------- preview --
PREVIEW_BG = (17, 24, 39)
PANEL_DARK = (5, 8, 16)
PANEL_LIGHT = (241, 245, 249)
TEXT_MUTED = (100, 116, 139)
TEXT_DARK = (71, 85, 105)
TEXT_LIGHT = (226, 232, 240)
ACCENT = (251, 191, 36)

PREVIEW_ICON_DISPLAY = 256   # the 512 px icon is shown at this size (sheet scale)
PREVIEW_ITEM = 192           # native size of the 192 px icons
PREVIEW_MARGIN = 30
PREVIEW_LABEL_W = 148        # left column with the file names
PREVIEW_LABEL_GAP = 14
PREVIEW_HALF_W = PREVIEW_ICON_DISPLAY + 2 * 26   # one surface half of a row
PREVIEW_PAD_Y = 26
PREVIEW_ROW_GAP = 14
PREVIEW_HEAD_H = 24
PREVIEW_CAP_H = 17
PREVIEW_STRIP_PAD = 16
PREVIEW_STRIP_H = PREVIEW_STRIP_PAD + 180 + 8 + PREVIEW_CAP_H + PREVIEW_STRIP_PAD
PREVIEW_X0 = PREVIEW_MARGIN + PREVIEW_LABEL_W + PREVIEW_LABEL_GAP
PREVIEW_W = PREVIEW_X0 + PREVIEW_HALF_W * 2 + PREVIEW_MARGIN
PREVIEW_TOP = 84
PREVIEW_ROWS = ((PREVIEW_ICON_DISPLAY, "icon-512.png", "shown at 256"),
                (PREVIEW_ITEM, "icon-192.png", "1:1"),
                (PREVIEW_ITEM, "icon-maskable-192.png", "safe circle 80%"))
PREVIEW_H = (PREVIEW_TOP + PREVIEW_HEAD_H
             + sum(h for h, _, _ in PREVIEW_ROWS) + PREVIEW_ROW_GAP * len(PREVIEW_ROWS)
             + PREVIEW_STRIP_H + PREVIEW_MARGIN)


def _font(px: int, bold: bool = False):
    candidates = ("segoeuib.ttf", "arialbd.ttf") if bold else ("segoeui.ttf", "arial.ttf")
    for name in candidates:
        path = Path("C:/Windows/Fonts") / name
        if path.exists():
            try:
                return ImageFont.truetype(str(path), px)
            except OSError:
                pass
    for name in (("DejaVuSans-Bold.ttf",) if bold else ("DejaVuSans.ttf",)):
        try:
            return ImageFont.truetype(name, px)
        except OSError:
            pass
    return ImageFont.load_default()


def _safe_zone_overlay(img: Image.Image) -> Image.Image:
    """Dashed 80% safe circle + crosshair on a copy of the maskable icon."""
    out = img.convert("RGB").copy()
    draw = ImageDraw.Draw(out, "RGBA")
    cx, cy = out.width / 2.0, out.height / 2.0
    r = SAFE_FRAC * out.width / 2.0
    box = (cx - r, cy - r, cx + r, cy + r)
    for angle in range(0, 360, 14):
        draw.arc(box, angle, angle + 8, fill=ACCENT + (235,), width=2)
    arm = 10
    draw.line((cx, cy - r - arm, cx, cy + r + arm), fill=ACCENT + (60,), width=1)
    draw.line((cx - r - arm, cy, cx + r + arm, cy), fill=ACCENT + (60,), width=1)
    return out


def _caption(draw, cx, y, text, color, font):
    draw.text((cx - font.getlength(text) / 2.0, y), text, font=font, fill=color)


def preview_image(icons: dict) -> Image.Image:
    """Contact sheet: every icon shown on a dark half and a light half.

    The two copies of an icon land on the same y and are pixel-identical, so
    the PNG encoder can match them; that keeps this review sheet small even
    though it repeats the gradient artwork.
    """
    canvas = Image.new("RGB", (PREVIEW_W, PREVIEW_H), PREVIEW_BG)
    draw = ImageDraw.Draw(canvas)
    title_font = _font(23, True)
    sub_font = _font(13)
    cap_font = _font(12)
    label_font = _font(12)
    tag_font = _font(12, True)
    muted_on_dark = (148, 163, 184)

    draw.text((PREVIEW_MARGIN, 20), "dsh-mobile-access - PWA asset preview",
              font=title_font, fill=TEXT_LIGHT)
    draw.text((PREVIEW_MARGIN, 52),
              "brand gradient #0B1220 -> #1E3A8A -> #3B82F6 | white handset, "
              ">_ prompt, signal arcs | no text, no emoji",
              font=sub_font, fill=TEXT_MUTED)

    left_x = PREVIEW_X0
    right_x = PREVIEW_X0 + PREVIEW_HALF_W
    strip_right = right_x + PREVIEW_HALF_W - 1

    # Column headers.
    head_y = PREVIEW_TOP
    for text, color, x0 in (("ON DARK", muted_on_dark, left_x),
                            ("ON LIGHT", TEXT_DARK, right_x)):
        tw = tag_font.getlength(text)
        draw.text((x0 + (PREVIEW_HALF_W - tw) / 2.0, head_y), text,
                  font=tag_font, fill=color)

    y = head_y + PREVIEW_HEAD_H
    for size, name, note in PREVIEW_ROWS:
        src = icons[name]
        if name.startswith("icon-maskable"):
            img = _safe_zone_overlay(src)
        else:
            img = src.convert("RGB")
        if img.width != size:
            img = img.resize((size, size), Image.LANCZOS)
        draw.rectangle((left_x, y, right_x - 1, y + size - 1), fill=PANEL_DARK)
        draw.rectangle((right_x, y, strip_right, y + size - 1), fill=PANEL_LIGHT)
        draw.rectangle((left_x, y, strip_right, y + size - 1), outline=(30, 41, 59))
        canvas.paste(img, (int(left_x + (PREVIEW_HALF_W - size) / 2.0), y))
        canvas.paste(img, (int(right_x + (PREVIEW_HALF_W - size) / 2.0), y))
        # right-aligned label in the left column
        block_h = label_font.size + cap_font.size + 3
        ty = y + (size - block_h) / 2.0
        tw = label_font.getlength(name)
        draw.text((PREVIEW_X0 - PREVIEW_LABEL_GAP - tw, ty), name,
                  font=label_font, fill=TEXT_LIGHT)
        tw = cap_font.getlength(note)
        draw.text((PREVIEW_X0 - PREVIEW_LABEL_GAP - tw, ty + label_font.size + 3),
                  note, font=cap_font, fill=TEXT_MUTED)
        y += size + PREVIEW_ROW_GAP

    # Bottom strip: the small assets at the size they are actually seen.
    strip_y = y
    draw.rectangle((left_x, strip_y, strip_right, strip_y + PREVIEW_STRIP_H - 1),
                   fill=PANEL_DARK, outline=(30, 41, 59))
    favicon = icons["favicon-32.png"].convert("RGB")
    apple = icons["apple-touch-icon-180.png"].convert("RGB")
    items = ((favicon, "favicon-32 1:1"),
             (favicon.resize((128, 128), Image.NEAREST), "favicon-32 4x"),
             (apple, "apple-touch 180"))
    group_w = sum(im.width for im, _ in items) + 48 * (len(items) - 1)
    x = left_x + (PREVIEW_HALF_W * 2 - group_w) / 2.0
    base = strip_y + PREVIEW_STRIP_PAD + 180
    for im, caption in items:
        canvas.paste(im, (int(x), base - im.height))
        _caption(draw, x + im.width / 2.0, base + 8, caption, muted_on_dark, cap_font)
        x += im.width + 48
    return canvas


# ----------------------------------------------------------------- build --
def _save(img: Image.Image, name: str) -> None:
    img.save(HERE / name, "PNG", optimize=True)


def build() -> None:
    icons = {}
    print(f"writing assets to {HERE}")
    for name, px, style, frac, opaque in ICONS:
        content = maskable_content_frac(style) if frac is None else frac
        img = icon_image(px, style, content)
        img = img.convert("RGB") if opaque else img
        _save(img, name)
        icons[name] = img
    for name, w, h in SPLASHES:
        _save(splash_image(w, h).convert("RGB"), name)
    _save(preview_image(icons), "preview.png")
    report()


# ------------------------------------------------------------------ check --
APPLE_NAMES = {name for name, _, _, _, _ in ICONS}


def expected_files() -> dict:
    spec = {}
    for name, px, _style, _frac, _opaque in ICONS:
        spec[name] = (px, px, "RGB" if name == "apple-touch-icon-180.png" else "RGBA")
    for name, w, h in SPLASHES:
        spec[name] = (w, h, "RGB")
    spec["preview.png"] = (PREVIEW_W, PREVIEW_H, "RGB")
    return spec


def check() -> int:
    spec = expected_files()
    missing = [n for n in spec if not (HERE / n).exists()]
    if missing:
        print("missing files: " + ", ".join(missing))
        return 1
    problems = []
    total = 0
    print(f"{'file':30s} {'size':>12s}  {'mode':4s} {'bytes':>8s}")
    print("-" * 60)
    for name in sorted(spec):
        path = HERE / name
        nbytes = path.stat().st_size
        total += nbytes
        try:
            with Image.open(path) as img:
                img.load()
                size, mode = img.size, img.mode
        except Exception as exc:  # pragma: no cover - corrupt file
            problems.append(f"{name}: cannot open ({exc})")
            continue
        exp_w, exp_h, exp_mode = spec[name]
        if size != (exp_w, exp_h):
            problems.append(f"{name}: size {size} != {(exp_w, exp_h)}")
        if exp_mode == "RGB" and mode != "RGB":
            problems.append(f"{name}: expected opaque RGB, got {mode}")
        if name.endswith(".png") and name not in ("preview.png",):
            if mode not in ("RGB", "RGBA"):
                problems.append(f"{name}: unexpected mode {mode}")
        if nbytes == 0:
            problems.append(f"{name}: empty file")
        print(f"{name:30s} {size[0]:5d}x{size[1]:<6d} {mode:4s} {nbytes:8d}")
    print("-" * 60)
    print(f"total: {total} bytes ({total / 1024.0:.1f} KiB), budget {BUDGET_BYTES} bytes "
          f"({BUDGET_BYTES / 1024.0:.0f} KiB)")
    if total > BUDGET_BYTES:
        problems.append(f"total {total} bytes exceeds budget {BUDGET_BYTES}")
    for name, _w, _h in SPLASHES:
        if (HERE / name).stat().st_size > 120 * 1024:
            problems.append(f"{name}: larger than 120 KiB")
    if (HERE / "icon-512.png").stat().st_size > 80 * 1024:
        problems.append("icon-512.png: larger than 80 KiB")
    if problems:
        print("\nFAILED:")
        for p in problems:
            print("  - " + p)
        return 1
    print("\nall checks passed")
    return 0


def report() -> None:
    check()


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--check", action="store_true",
                        help="only validate the PNGs currently on disk")
    args = parser.parse_args(argv)
    if args.check:
        return check()
    build()
    return 0


if __name__ == "__main__":
    sys.exit(main())
