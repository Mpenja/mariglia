"""Shrinks the finished artwork to what the app needs: python3 tools/pack_art.py ART_FOLDER CIRULLA_REPO"""
import sys, pathlib
from PIL import Image
art, cir, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), pathlib.Path(__file__).parent.parent / 'public'
def put(src, dst, w, q):
    im = Image.open(src); im = im.convert('RGBA' if 'A' in im.getbands() else 'RGB')
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True); im.save(dst, 'WEBP', quality=q, method=6)
for d in ('genovesi1875', 'napoletane1875', 'sardeantica'):
    for f in sorted((art / 'decks' / d).glob('*.webp')): put(f, out / 'decks' / d / f.name, 500, 80)
for d in ('genovesi', 'sarde', 'napoletane'):
    for s in 'dcsb':
        for n in range(1, 11): put(cir / 'public/decks' / d / f'{s}{n}.webp', out / 'decks' / d / f'{s}{n}.webp', 500, 86)
for f in sorted((art / 'backs2').glob('*.webp')): put(f, out / 'backs' / f.name, 420, 80)
for n in ('reale', 'scozzese'): put(art / 'backs' / f'{n}.webp', out / 'backs' / f'{n}.webp', 420, 80)
for f in sorted((art / 'tables').glob('*.webp')): put(f, out / 'tables' / f.name, 768, 80)
for n in (180, 192, 512): (out / 'icons').mkdir(exist_ok=True); Image.open(art / 'icon' / f'mariglia-{n}.png').convert('RGB').quantize(200, method=Image.Quantize.MEDIANCUT, dither=1).save(out / 'icons' / f'mariglia-{n}.png', optimize=True)
