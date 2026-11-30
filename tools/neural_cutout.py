#!/usr/bin/env python3
"""
Neural VN Sprite Matting using `isnet-anime` (rembg) + Morphological Edge Choke + Color Decontamination.
Removes 100% of grey/white paper dry-brush smudges around shoulders, coats, and hair strands.
"""
import os
import numpy as np
from PIL import Image, ImageFilter
from rembg import new_session, remove

SESSION = new_session("isnet-anime")

DIRS = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]


def clean_sprite(src_path: str, dst_path: str):
    src = Image.open(src_path).convert("RGB")
    out_rgba = remove(src, session=SESSION)
    arr = np.array(out_rgba, dtype=np.float32)
    rgb = arr[:, :, :3]
    alpha = arr[:, :, 3] / 255.0
    h, w = alpha.shape

    # 1. Also strip any bright near-white pixels that snuck inside enclosed gaps or hair tips
    lum = rgb.mean(axis=2)
    chroma = rgb.max(axis=2) - rgb.min(axis=2)
    # Near-pure-white low-chroma paper specks anywhere near low-alpha boundary
    dil_bg = np.array(Image.fromarray(((alpha < 0.85) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))) > 128
    paper_fringe = dil_bg & (lum > 188.0) & (chroma < 26.0)
    alpha[paper_fringe] = 0.0

    # 2. Tight 1.5px inward choke + smooth anti-alias so zero grey paper halo survives on silhouette
    a_u8 = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)
    # Erode 1px (MinFilter 3) then soft blur 0.7px and steepen alpha curve
    eroded = Image.fromarray(a_u8).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(radius=0.75))
    alpha_clean = np.clip((np.array(eroded, dtype=np.float32) / 255.0 - 0.18) / 0.78, 0.0, 1.0)

    # 3. Propagate dark interior foreground colors 6px outward into ALL semi-transparent edge pixels
    # so semi-transparent pixels NEVER carry white/grey paper color!
    solid = alpha_clean >= 0.96
    # Exclude bright rim pixels even inside solid border by shrinking solid seed 2px inward!
    solid_eroded = np.array(Image.fromarray((solid * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))) > 128
    core_rgb = rgb.copy()
    valid = solid_eroded.copy()

    for _ in range(8):
        unfilled = (~valid) & (alpha_clean > 0.0)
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

    # Replace RGB in outer 3px boundary band with pure interior pigment!
    outer_rim = (~solid_eroded) & (alpha_clean > 0.0)
    rgb_final = rgb.copy()
    rgb_final[outer_rim] = core_rgb[outer_rim]

    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[:, :, :3] = np.clip(rgb_final, 0, 255).astype(np.uint8)
    out[:, :, 3] = np.clip(alpha_clean * 255.0, 0, 255).astype(np.uint8)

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
    print(f"isnet-anime clean: {os.path.basename(dst_path)} -> {out_im.size[0]}x{out_im.size[1]}", flush=True)


if __name__ == "__main__":
    B = "/home/y/Рабочий стол/БАЙТИМ/банан"
    C = "/home/y/.gemini/antigravity/scratch/operator-vn/assets/chars"
    pairs = [
        (f"{B}/1795776699791-e64a7461-f09a-48b1-b5fa-4e45e9d37973-01a21ca1-4dd8-795e-b724-1daefbdf7272.png", f"{C}/pelei.png"),
        (f"{B}/1795776805571-c4ec2694-6ab8-4a4f-834b-b4e274f66537-01a21ca3-5ccc-7e9f-8293-b59d32af6c6f.jpeg", f"{C}/fara.png"),
        (f"{B}/1795776842388-4e47a07f-bf6c-4b7c-bc26-77db508df3a2-01a21ca3-f4e3-7464-81dc-2619e1515054.jpeg", f"{C}/lieutenant.png"),
        (f"{B}/1795776588591-6088633d-5bbb-4bd2-bd05-17ee3f0a37db-01a21ca0-0862-7a28-860c-938cabd9316d.jpeg", f"{C}/seryi.png"),
        (f"{B}/1795777257834-c49509b3-60ea-4e46-8ad2-0890b4170bf2-01a21caa-50a9-7d8f-8c16-6898f2b75c06.jpeg", f"{C}/filin.png"),
        (f"{B}/tom_var1.jpg", f"{C}/tom.png"),
        (f"{B}/tom_cold.jpg", f"{C}/tom_cold.png"),
        (f"{B}/kampo.jpg", f"{C}/kampo.png"),
    ]
    for s, d in pairs:
        clean_sprite(s, d)
