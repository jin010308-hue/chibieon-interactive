"""Packs the renders of render.js into one sheet: a row per look, columns watch / cheer / shock. python3 atlas.py <inDir> <out.webp> [cell]"""
import glob, sys
from PIL import Image
src, out, cell = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 168
looks = len(glob.glob(f'{src}/*-watch.png'))
sheet = Image.new('RGBA', (cell * 3, cell * looks))
for i in range(looks):
    for j, pose in enumerate(('watch', 'cheer', 'shock')):
        sheet.paste(Image.open(f'{src}/{i:02d}-{pose}.png').convert('RGBA').resize((cell, cell), Image.LANCZOS), (j * cell, i * cell))
sheet.save(out, quality=82, method=6)
