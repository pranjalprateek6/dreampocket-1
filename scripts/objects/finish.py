"""Turns raw renders into the app's images: removes grain, cuts to size and saves WebP.

Usage: python scripts/objects/finish.py <render folder> <output folder> [name ...]
Needs Pillow and NumPy, both open source.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

LARGE, SMALL = 1080, 240


def load(path):
    return np.asarray(Image.open(path).convert('RGBA'), np.float32) / 255


def smooth(image, alpha, guides, passes=4):
    """Edge-aware blur. The noise-free guides (surface direction and paint colour) stop it crossing an edge."""
    kernel = np.array([1, 4, 6, 4, 1], np.float32) / 16
    out = image.copy()
    for level in range(passes):
        step, total, weight = 2 ** level, np.zeros_like(out), np.zeros(alpha.shape, np.float32)
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                shift = lambda a: np.roll(a, (dy * step, dx * step), (0, 1))
                w = kernel[dy + 2] * kernel[dx + 2] * (shift(alpha) > 0.02)
                for guide, tight in guides:
                    w = w * np.exp(-((shift(guide) - guide) ** 2).sum(-1) * tight)
                w = w * np.exp(-((shift(out) - out) ** 2).sum(-1) * (14 * 2.6 ** level))
                total += shift(out) * w[..., None]
                weight += w
        out = np.where(weight[..., None] > 1e-6, total / np.maximum(weight, 1e-6)[..., None], out)
    return out


def bleed(rgb, alpha):
    """Pushes the object's colour outwards under transparent pixels, so scaling never picks up a dark fringe."""
    image = Image.fromarray((rgb * 255).round().astype(np.uint8))
    mask = Image.fromarray(((alpha > 0.5) * 255).astype(np.uint8))
    for _ in range(3):
        wide, cover = image.copy(), mask.filter(ImageFilter.MaxFilter(5))
        premult = Image.composite(image, Image.new('RGB', image.size), mask).filter(ImageFilter.GaussianBlur(3))
        share = np.asarray(mask.filter(ImageFilter.GaussianBlur(3)), np.float32) / 255
        filled = np.asarray(premult, np.float32) / np.maximum(share, 1e-3)[..., None]
        wide = Image.fromarray(filled.clip(0, 255).astype(np.uint8))
        image, mask = Image.composite(image, wide, mask), cover
    return image


def finish(source, target, name):
    alpha = load(source / f'{name}-painted.png')[..., 3]
    normal, colour = (load(source / f'{name}-{p}.png')[..., :3] for p in ('normal', 'colour'))
    for kind in ('blank', 'painted'):
        guides = [(normal, 60)] + ([(np.sqrt(colour), 220)] if kind == 'painted' else [])
        clean = bleed(smooth(load(source / f'{name}-{kind}.png')[..., :3], alpha, guides), alpha)
        clean.putalpha(Image.fromarray((alpha * 255).round().astype(np.uint8)))
        clean.resize((LARGE, LARGE), Image.LANCZOS).save(target / f'{name}-{kind}.webp', quality=84, alpha_quality=90, method=6)
        clean.resize((SMALL, SMALL), Image.LANCZOS).save(target / f'{name}-{kind}-small.webp', quality=84, alpha_quality=90, method=6)

    raw = load(source / f'{name}-level.png')[..., 0]
    # Carry each level a little way past the outline, so scaling the map leaves no rim around the object.
    known = alpha > 0.5
    level = Image.fromarray((np.where(known, raw, 0) * 255).round().astype(np.uint8))
    mask = Image.fromarray((known * 255).astype(np.uint8))
    for _ in range(8):
        level = Image.composite(level, level.filter(ImageFilter.MaxFilter(3)), mask)
        mask = mask.filter(ImageFilter.MaxFilter(3))
    level.resize((LARGE // 2, LARGE // 2), Image.BOX).save(target / f'{name}-level.webp', lossless=True, method=6)

    shade = load(source / f'{name}-shade.png')
    dark, known = shade[..., 0], shade[..., 1]
    size = dark.shape[0]
    blur = lambda a, r: np.asarray(Image.fromarray((a * 255).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r * size / 1000)), np.float32) / 255
    soft = blur(dark * known, 5) / np.maximum(blur(known, 5), 0.02)
    # Fade to nothing at the frame, so the shadow never shows a square edge on the page.
    y, x = np.mgrid[0:size, 0:size] / (size - 1)
    edge = np.minimum.reduce([x, 1 - x, 1 - y, np.ones_like(x)])
    soft = soft * np.clip(edge / 0.14, 0, 1) ** 1.4 * np.clip((y - 0.5) / 0.12, 0, 1)
    # A little grain hides the steps between 256 levels of grey.
    soft = np.where(soft > 0, soft + np.random.default_rng(1).uniform(-0.5, 0.5, soft.shape) / 255, 0).clip(0, 1)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.putalpha(Image.fromarray((soft * 255).round().astype(np.uint8)))
    out.resize((LARGE // 2, LARGE // 2), Image.LANCZOS).save(target / f'{name}-shade.webp', quality=70, alpha_quality=100, method=6)


if __name__ == '__main__':
    source, target = Path(sys.argv[1]), Path(sys.argv[2])
    target.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[3:] or sorted(p.name[:-10] for p in source.glob('*-shade.png')):
        finish(source, target, name)
        print(name, sum(f.stat().st_size for f in target.glob(f'{name}-*.webp')) // 1024, 'KB')
