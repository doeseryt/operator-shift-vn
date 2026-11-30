#!/usr/bin/env python3
"""
Generates hand-painted 'Tiny Bunny' (Зайчик) style dry-brush gouache & scratched-chalk GUI textures
for «ОПЕРАТОР», plus downloads offline Cyrillic WOFF2 fonts (Rubik Dirt + Cormorant Garamond + PT Serif).
"""
import os
import re
import urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

UI_DIR = "/home/y/.gemini/antigravity/scratch/operator-vn/assets/ui"
FONT_DIR = "/home/y/.gemini/antigravity/scratch/operator-vn/assets/fonts"
os.makedirs(UI_DIR, exist_ok=True)
os.makedirs(FONT_DIR, exist_ok=True)


def make_dry_brush_slab(
    w: int,
    h: int,
    base_rgb=(12, 14, 15),
    accent_rgb=(208, 198, 180),
    max_alpha=226,
    bristle_pad_x=44,
    bristle_pad_y=10,
    chalk_lines=True,
    splatter=False,
    seed=42,
) -> Image.Image:
    rng = np.random.default_rng(seed)

    # 1. Horizontal bristle streaks (rake-brush silhouette!)
    y_norm = np.linspace(-1.0, 1.0, h)[:, None]
    x_norm = np.linspace(0.0, 1.0, w)[None, :]

    # Per-row random bristle length on left & right ends -> true flat dry-brush frayed ends!
    row_noise_l = rng.uniform(0.0, 1.0, (h, 1)) ** 1.7
    row_noise_r = rng.uniform(0.0, 1.0, (h, 1)) ** 1.7
    # Smooth slightly across 2px vertically so bristles have realistic width (2-4px)
    from PIL import Image as PILImage
    def blur_1d_y(arr, r=1.4):
        im = PILImage.fromarray((arr[:, 0] * 255).astype(np.uint8).reshape(h, 1))
        b = im.resize((1, max(4, h // 3)), PILImage.Resampling.BILINEAR).resize((1, h), PILImage.Resampling.BICUBIC)
        return np.array(b, dtype=np.float32) / 255.0

    bl = blur_1d_y(row_noise_l) * bristle_pad_x + 4
    br = w - (blur_1d_y(row_noise_r) * bristle_pad_x + 4)

    # Top/bottom organic waviness
    col_wave_t = np.interp(np.arange(w), np.linspace(0, w, 28), rng.uniform(2, bristle_pad_y, 28))[None, :]
    col_wave_b = h - np.interp(np.arange(w), np.linspace(0, w, 28), rng.uniform(2, bristle_pad_y, 28))[None, :]

    xx = np.arange(w)[None, :]
    yy = np.arange(h)[:, None]

    # Soft brush ramp at bristle tips
    mask_x = np.clip((xx - bl) / 14.0, 0.0, 1.0) * np.clip((br - xx) / 14.0, 0.0, 1.0)
    mask_y = np.clip((yy - col_wave_t) / 4.5, 0.0, 1.0) * np.clip((col_wave_b - yy) / 4.5, 0.0, 1.0)

    # Fine horizontal bristle streaky grain inside the gouache wash
    streak = blur_1d_y(rng.uniform(0.86, 1.0, (h, 1)))
    paper_grain = rng.normal(0.0, 5.5, (h, w))

    alpha = mask_x * mask_y * streak * max_alpha

    rgb = np.zeros((h, w, 3), dtype=np.float32)
    for c in range(3):
        # Slight vertical gradient + streaky gouache pigment variation
        grad = base_rgb[c] * (1.12 - 0.22 * (yy / h))
        rgb[:, :, c] = np.clip(grad + paper_grain * 0.8 + (streak - 0.93) * 45.0, 0, 255)

    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[:, :, :3] = rgb.astype(np.uint8)
    out[:, :, 3] = np.clip(alpha, 0, 255).astype(np.uint8)
    im = Image.fromarray(out, "RGBA")
    draw = ImageDraw.Draw(im)

    # 2. Hand-drawn sketchy chalk/ink double lines (Tiny Bunny notebook/chalk horror feel)
    if chalk_lines:
        for pass_idx, (inset_y, op) in enumerate([(bristle_pad_y + 3, 135), (bristle_pad_y + 7, 58)]):
            pts_top = []
            pts_bot = []
            xs = np.linspace(bristle_pad_x * 0.65, w - bristle_pad_x * 0.65, 42)
            for x in xs:
                jt = rng.uniform(-1.3, 1.3)
                jb = rng.uniform(-1.3, 1.3)
                pts_top.append((float(x), float(inset_y + jt)))
                pts_bot.append((float(x), float(h - inset_y + jb)))
            col = (*accent_rgb, op)
            draw.line(pts_top, fill=col, width=1)
            draw.line(pts_bot, fill=col, width=1)

    # 3. Optional subtle paint splatters near edges (for crimson hover / danger buttons)
    if splatter:
        for _ in range(38):
            sx = float(rng.choice([rng.uniform(8, bristle_pad_x * 1.6), rng.uniform(w - bristle_pad_x * 1.6, w - 8)]))
            sy = float(rng.uniform(6, h - 6))
            sr = float(rng.uniform(1.0, 3.2))
            sop = int(rng.uniform(90, 195))
            draw.ellipse((sx - sr, sy - sr, sx + sr, sy + sr), fill=(*base_rgb, sop))

    return im


def build_all_ui():
    # 1. Main VN Dialogue Box (1520 x 260)
    dlg = make_dry_brush_slab(
        1520, 260,
        base_rgb=(11, 13, 15),
        accent_rgb=(214, 204, 184),
        max_alpha=224,
        bristle_pad_x=38,
        bristle_pad_y=9,
        chalk_lines=True,
        seed=101,
    )
    dlg.save(f"{UI_DIR}/dialogue_box.png")

    # 2. Speaker Nameplate Brush Slash (420 x 76)
    nmp = make_dry_brush_slab(
        420, 76,
        base_rgb=(22, 24, 26),
        accent_rgb=(226, 214, 190),
        max_alpha=244,
        bristle_pad_x=34,
        bristle_pad_y=7,
        chalk_lines=True,
        seed=202,
    )
    nmp.save(f"{UI_DIR}/nameplate_brush.png")

    # 3. Choice Banner — Idle (charcoal rake-brush slash, 960 x 88)
    ch_idle = make_dry_brush_slab(
        960, 88,
        base_rgb=(15, 17, 19),
        accent_rgb=(205, 196, 178),
        max_alpha=232,
        bristle_pad_x=52,
        bristle_pad_y=8,
        chalk_lines=True,
        seed=303,
    )
    ch_idle.save(f"{UI_DIR}/choice_idle.png")

    # 4. Choice Banner — Hover (visceral dried-blood gouache slash, 960 x 88)
    ch_hover = make_dry_brush_slab(
        960, 88,
        base_rgb=(98, 22, 19),
        accent_rgb=(242, 226, 202),
        max_alpha=246,
        bristle_pad_x=56,
        bristle_pad_y=7,
        chalk_lines=True,
        splatter=True,
        seed=404,
    )
    ch_hover.save(f"{UI_DIR}/choice_hover.png")

    # 5. Corner Tag — Normal («Посмотреть на себя», 360 x 72)
    tag_norm = make_dry_brush_slab(
        360, 72,
        base_rgb=(16, 18, 20),
        accent_rgb=(205, 196, 178),
        max_alpha=218,
        bristle_pad_x=26,
        bristle_pad_y=6,
        chalk_lines=True,
        seed=505,
    )
    tag_norm.save(f"{UI_DIR}/tag_idle.png")

    # 6. Corner Tag — Blood («Застрелиться», 360 x 72)
    tag_blood = make_dry_brush_slab(
        360, 72,
        base_rgb=(82, 17, 15),
        accent_rgb=(235, 175, 168),
        max_alpha=236,
        bristle_pad_x=28,
        bristle_pad_y=6,
        chalk_lines=True,
        splatter=True,
        seed=606,
    )
    tag_blood.save(f"{UI_DIR}/tag_blood.png")
    print("Generated all 6 hand-painted gouache UI PNGs in", UI_DIR)


def download_cyrillic_fonts():
    # Fetch Cyrillic WOFF2 subsets from Google Fonts CSS (Rubik Dirt for horror title + Cormorant Garamond for VN prose/UI)
    ua = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    families = [
        ("Rubik+Dirt", "rubik_dirt_cyrillic.woff2"),
        ("Cormorant+Garamond:ital,wght@0,600;0,700;1,500", "cormorant_cyrillic.woff2"),
        ("PT+Serif:ital,wght@0,400;0,700;1,400", "pt_serif_cyrillic.woff2"),
    ]
    css_rules = []
    req_url = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,500&family=PT+Serif:ital,wght@0,400;0,700;1,400&family=Rubik+Dirt&subset=cyrillic&display=swap"
    req = urllib.request.Request(req_url, headers={"User-Agent": ua})
    css_txt = urllib.request.urlopen(req, timeout=15).read().decode("utf-8")

    # Extract only cyrillic and latin blocks and download their woff2 locally!
    blocks = re.findall(r"/\*\s*(cyrillic(?:-ext)?|latin)\s*\*/\s*(@font-face\s*\{[^}]+\})", css_txt)
    idx = 0
    for subset, block in blocks:
        m = re.search(r"url\((https://[^)]+\.woff2)\)", block)
        if not m:
            continue
        url = m.group(1)
        idx += 1
        fname = f"font_{idx}_{subset}.woff2"
        fpath = os.path.join(FONT_DIR, fname)
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": ua}), timeout=15) as r, open(fpath, "wb") as out:
            out.write(r.read())
        local_block = block.replace(url, f"../assets/fonts/{fname}")
        css_rules.append(f"/* {subset} */\n{local_block}")

    with open(os.path.join(FONT_DIR, "fonts.css"), "w", encoding="utf-8") as f:
        f.write("\n\n".join(css_rules) + "\n")
    print(f"Downloaded {idx} local WOFF2 font subsets -> assets/fonts/fonts.css")


if __name__ == "__main__":
    build_all_ui()
    download_cyrillic_fonts()
