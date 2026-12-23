"""Lays rendered objects out on their paper colours, half painted. For checking shapes, not part of the build."""
import re, sys
from pathlib import Path
from PIL import Image, ImageFilter

out, cols, cell, amount, folder, *names = sys.argv[1:]
cols, cell, amount = int(cols), int(cell), float(amount)
source = (Path(__file__).parent / 'shapes.mjs').read_text(encoding='utf8')
fields = dict(re.findall(r"(\w+): '(#[0-9A-F]{6})'", source))
sheet = Image.new('RGB', (cols * cell, -(-len(names) // cols) * cell))
for i, name in enumerate(names):
    field = fields[re.search(rf"\n  {name}: \{{\n    field: '(\w+)'", source)[1]]
    blank, painted, level, shade = (Image.open(f'{folder}/{name}-{p}.png') for p in ('blank', 'painted', 'level', 'shade'))
    card = Image.new('RGB', blank.size, field)
    dark = shade.convert('RGB').split()[0].filter(ImageFilter.GaussianBlur(blank.width / 200))
    card.paste((0, 0, 0), mask=dark)
    card.paste(blank.convert('RGB'), mask=blank.split()[3])
    edge = level.convert('RGB').split()[0].point(lambda v: 255 if v <= amount * 255 else 0)
    both = Image.composite(painted.split()[3], Image.new('L', blank.size), edge)
    card.paste(painted.convert('RGB'), mask=both)
    sheet.paste(card.resize((cell, cell), Image.LANCZOS), (i % cols * cell, i // cols * cell))
sheet.save(out)
