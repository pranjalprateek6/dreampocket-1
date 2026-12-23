"""Measures the finished objects: where each sits in its frame, and how high the paint stands at every milestone.

Usage: python scripts/objects/measure.py <folder of finished objects>
Writes measure.json beside them. The app uses it to centre each object by eye and to place milestone marks.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

folder = Path(sys.argv[1])
result = {}
for painted in sorted(folder.glob('*-painted.webp')):
    name = painted.name.removesuffix('-painted.webp')
    solid = np.asarray(Image.open(painted).convert('RGBA').resize((540, 540)))[..., 3] > 128
    level = np.asarray(Image.open(folder / f'{name}-level.webp').convert('RGB'))[..., 0].astype(float) / 2.55
    ys, xs = np.nonzero(solid)
    marks = {}
    for percent in (10, 25, 50, 75):
        near = solid & (np.abs(level - percent) < 1.5)
        rows = np.nonzero(near)[0]
        marks[percent] = round(float(np.median(rows)) / 540, 3) if len(rows) else None
    marks[100] = round(float(ys.min()) / 540, 3)
    result[name] = {'box': [round(float(v) / 540, 3) for v in (xs.min(), ys.min(), xs.max(), ys.max())], 'marks': marks}
(folder / 'measure.json').write_text(json.dumps(result, indent=1) + '\n', encoding='utf-8', newline='\n')
print(len(result), 'objects measured')
