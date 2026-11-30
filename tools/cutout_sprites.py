#!/usr/bin/env python3
"""
Precision Matte Extractor & Grey-Spill Killer for Painterly VN Sprites on White Paper.
Handles dark-hair-on-white-paper grey midtones (lum 90..200, neutral chroma) that normal thresholders miss!
"""
from collections import deque
import os
import sys
import numpy as np
from PIL import Image, ImageFilter

DIRS = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]
DIRS4 = [(-1, 0), (1, 0), (0, -1), (0, 1)]


def cutout_white_bg(src_path: str, dst_path: str, has_silver_hair: bool = False):
    im = Image.open(src_path).convert("RGBA")
    arr = np.array(im, dtype=np.float32)
    h, w, _ = arr.shape
    rgb = arr[:, :, :3]

    border_pixels = np.concatenate([
        rgb[0:6, :, :].reshape(-1, 3),
        rgb[:, 0:6, :].reshape(-1, 3),
        rgb[:, w - 6:w, :].reshape(-1, 3),
    ], axis=0)
    bright_b = border_pixels[border_pixels.mean(axis=1) > 215]
    B = np.median(bright_b, axis=0) if len(bright_b) > 0 else np.array([253.0, 253.0, 253.0])

    diff_B = np.linalg.norm(rgb - B[None, None, :], axis=2)
    chroma = rgb.max(axis=2) - rgb.min(axis=2)
    lum = rgb.mean(axis=2)

    # Neutral achromatic grey/white paper washes:
    # Around black hair / olive coats, white paper blends create neutral grey (chroma < 15, lum > 110)!
    if has_silver_hair:
        # Seryi has grey hair & fur collar -> keep neutral grey if lum < 192
        bg_walk = ((diff_B + chroma * 1.4 < 78.0) & (lum > 192.0)) | ((chroma < 10.0) & (lum > 205.0))
    else:
        # Filin, Fara, Kampo, Tom, Pelei have warm/dark hair & olive/camo clothes -> neutral grey > 128 on exterior is paper wash!
        y_grid = np.arange(h)[:, None]
        in_hair_band = y_grid < int(h * 0.34)
        bg_walk = (
            ((diff_B + chroma * 1.4 < 82.0) & (lum > 188.0))
            | (in_hair_band & (chroma < 13.0) & (lum > 126.0))
            | (in_hair_band & (chroma < 20.0) & (lum > 168.0))
            | ((~in_hair_band) & (chroma < 12.0) & (lum > 192.0))
        )
        # Protect Tom's wrist bandage & skin (warm R > B + 8) -> already has chroma >= 13 or R > B!
        # Protect Filin's blind eye & sclera -> enclosed deep inside face, exterior walk can't reach it because dark hair/eyelids block it!

    # 1. Exterior flood-fill from image borders
    is_bg = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if bg_walk[y, x] and not is_bg[y, x]:
                is_bg[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if bg_walk[y, x] and not is_bg[y, x]:
                is_bg[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for dy, dx in DIRS:
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not is_bg[ny, nx] and bg_walk[ny, nx]:
                is_bg[ny, nx] = True
                q.append((ny, nx))

    # Fast distance-16 mask from exterior background (protects eye catchlights/sclera deep inside face!)
    near_ext = is_bg.copy()
    for _ in range(16):
        near_ext = (
            near_ext
            | np.pad(near_ext[1:, :], ((0, 1), (0, 0)))
            | np.pad(near_ext[:-1, :], ((1, 0), (0, 0)))
            | np.pad(near_ext[:, 1:], ((0, 0), (0, 1)))
            | np.pad(near_ext[:, :-1], ((0, 0), (1, 0)))
        )

    # 2. Enclosed interior background holes (under elbows, arm crooks, between ahoge/hair strands)
    y_grid_full = np.arange(h)[:, None]
    hole_seed = (~is_bg) & (
        ((lum > 232.0) & (chroma < 14.0))
        | (near_ext & (y_grid_full < int(h * 0.34)) & (lum > 182.0) & (chroma < 28.0))
        | ((y_grid_full >= int(h * 0.45)) & (lum > 135.0) & (chroma < 9.0))
    )
    visited = np.zeros((h, w), dtype=bool)
    ys, xs = np.where(hole_seed)
    for sy, sx in zip(ys, xs):
        if visited[sy, sx]:
            continue
        comp = []
        is_near_rim = False
        cq = deque([(sy, sx)])
        visited[sy, sx] = True
        while cq:
            cy, cx = cq.popleft()
            comp.append((cy, cx))
            if near_ext[cy, cx]:
                is_near_rim = True
            for dy, dx in DIRS:
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and not is_bg[ny, nx]:
                    cond_hair = near_ext[ny, nx] and ny < int(h * 0.34) and lum[ny, nx] > 178.0 and chroma[ny, nx] < 30.0
                    cond_arm = ny >= int(h * 0.45) and lum[ny, nx] > 130.0 and chroma[ny, nx] < 9.0
                    if bg_walk[ny, nx] or cond_hair or cond_arm:
                        visited[ny, nx] = True
                        cq.append((ny, nx))
        max_comp_lum = max(lum[py, px] for py, px in comp)
        mean_comp_lum = sum(lum[py, px] for py, px in comp) / len(comp)
        # 1) Pure-white interior pocket (e.g. Kampo's elbow gap),
        # 2) Neutral-grey enclosed arm-crook wedge in lower torso (e.g. Lieutenant's coat/arm gap),
        # 3) Tiny trapped hair-strand pocket near exterior rim (never eyes/skin!)
        if (
            (mean_comp_lum > 235.0 and len(comp) >= 12)
            or (sy >= int(h * 0.45) and len(comp) >= 25 and max_comp_lum > 165.0 and mean_comp_lum > 142.0)
            or (is_near_rim and sy < int(h * 0.34) and 1 <= len(comp) <= 130 and max_comp_lum > 186.0)
        ):
            for py, px in comp:
                is_bg[py, px] = True

    # 3. Remove tiny isolated floating specks (< 40 pixels) disconnected from the main character body!
    fg = ~is_bg
    fg_vis = np.zeros((h, w), dtype=bool)
    fys, fxs = np.where(fg)
    largest_comp = []
    fg_comps = []
    for sy, sx in zip(fys, fxs):
        if fg_vis[sy, sx]:
            continue
        comp = []
        cq = deque([(sy, sx)])
        fg_vis[sy, sx] = True
        while cq:
            cy, cx = cq.popleft()
            comp.append((cy, cx))
            for dy, dx in DIRS:
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < h and 0 <= nx < w and not fg_vis[ny, nx] and fg[ny, nx]:
                    fg_vis[ny, nx] = True
                    cq.append((ny, nx))
        fg_comps.append(comp)
        if len(comp) > len(largest_comp):
            largest_comp = comp

    for comp in fg_comps:
        if len(comp) < max(80, len(largest_comp) // 50):
            for py, px in comp:
                is_bg[py, px] = True

    # 4. Erode mask inward by 2 full pixels (5x5 MinFilter -> 1px radius = 2px diameter, plus 3x3 = 2px radius total)
    # to slice off 100% of anti-aliased grey paper border!
    fg_u8 = ((~is_bg).astype(np.uint8) * 255)
    choked = Image.fromarray(fg_u8).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(radius=0.85))
    alpha = np.clip((np.array(choked, dtype=np.float32) / 255.0 - 0.22) / 0.75, 0.0, 1.0)

    # Also attenuate any remaining neutral grey pixels right on the 5px outer rim, plus warm paper blends on top crown spikes!
    bg_dil = np.array(Image.fromarray(((alpha < 0.5) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))) > 128
    grey_rim = bg_dil & (alpha > 0.0) & (
        ((chroma < 16.0) & (lum > (165.0 if has_silver_hair else 95.0)))
        | ((not has_silver_hair) & (np.arange(h)[:, None] < int(h * 0.14)) & (lum > 152.0))
    )
    alpha[grey_rim] *= np.clip((180.0 - lum[grey_rim]) / 90.0, 0.0, 0.55)

    # 5. Deep 6px inward color propagation so outer 4px boundary carries 100% rich dark interior pigment (ZERO white/grey tint!)
    solid_seed = np.array(Image.fromarray(((alpha >= 0.98) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(7))) > 128
    # Also exclude neutral bright pixels and bright crown tips from being color seeds
    solid_seed &= ~(
        ((chroma < 15.0) & (lum > (175.0 if has_silver_hair else 105.0)))
        | ((not has_silver_hair) & (np.arange(h)[:, None] < int(h * 0.14)) & (lum > 145.0))
    )

    core_rgb = rgb.copy()
    valid = solid_seed.copy()
    for _ in range(12):
        unfilled = (~valid) & (alpha > 0.0)
        if not unfilled.any():
            break
        acc = np.zeros_like(core_rgb)
        cnt = np.zeros((h, w), dtype=np.float32)
        for dy, dx in DIRS:
            sy0, sy1 = max(0, -dy), min(h, h - dy)
            sx0, sx1 = max(0, -dx), min(w, w - dx)
            ty0, ty1 = sy0 + dy, sy1 + dy
            tx0, tx1 = sx0 + dx, sx1 + dx
            m = valid[sy0:sy1, sx0:sx1] & unfilled[ty0:ty1, tx0:tx1]
            acc[ty0:ty1, tx0:tx1][m] += core_rgb[sy0:sy1, sx0:sx1][m]
            cnt[ty0:ty1, tx0:tx1][m] += 1.0
        newly = unfilled & (cnt > 0)
        core_rgb[newly] = acc[newly] / cnt[newly][:, None]
        valid[newly] = True

    rgb_final = rgb.copy()
    outer_band = (~solid_seed) & (alpha > 0.0)
    rgb_final[outer_band] = np.minimum(rgb[outer_band], core_rgb[outer_band])

    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[:, :, :3] = np.clip(rgb_final, 0, 255).astype(np.uint8)
    out[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)

    out_im = Image.fromarray(out, "RGBA")
    bbox = out_im.getbbox()
    if bbox:
        x0, y0, x1, y1 = bbox
        x0 = max(0, x0 - 6)
        y0 = max(0, y0 - 6)
        x1 = min(w, x1 + 6)
        out_im = out_im.crop((x0, y0, x1, y1))

    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    out_im.save(dst_path)
    print(f"Razor-clean: {os.path.basename(dst_path)} ({out_im.size[0]}x{out_im.size[1]})", flush=True)


if __name__ == "__main__":
    B = "/home/y/Рабочий стол/БАЙТИМ/банан"
    C = "/home/y/.gemini/antigravity/scratch/operator-vn/assets/chars"
    jobs = [
        (f"{B}/1795776699791-e64a7461-f09a-48b1-b5fa-4e45e9d37973-01a21ca1-4dd8-795e-b724-1daefbdf7272.png", f"{C}/pelei.png", False),
        (f"{B}/1795776805571-c4ec2694-6ab8-4a4f-834b-b4e274f66537-01a21ca3-5ccc-7e9f-8293-b59d32af6c6f.jpeg", f"{C}/fara.png", False),
        (f"{B}/1795776842388-4e47a07f-bf6c-4b7c-bc26-77db508df3a2-01a21ca3-f4e3-7464-81dc-2619e1515054.jpeg", f"{C}/lieutenant.png", True),
        (f"{B}/1795776588591-6088633d-5bbb-4bd2-bd05-17ee3f0a37db-01a21ca0-0862-7a28-860c-938cabd9316d.jpeg", f"{C}/seryi.png", True),
        (f"{B}/1795777257834-c49509b3-60ea-4e46-8ad2-0890b4170bf2-01a21caa-50a9-7d8f-8c16-6898f2b75c06.jpeg", f"{C}/filin.png", False),
        (f"{B}/tom_var1.jpg", f"{C}/tom.png", False),
        (f"{B}/tom_cold.jpg", f"{C}/tom_cold.png", False),
        (f"{B}/kampo.jpg", f"{C}/kampo.png", False),
    ]
    for s, d, silver in jobs:
        cutout_white_bg(s, d, silver)
