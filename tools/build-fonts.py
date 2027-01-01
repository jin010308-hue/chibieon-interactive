#!/usr/bin/env python3
"""Builds fonts/*.woff2, fonts/fonts.css and the preload lines of index.html and pang.html from the original OFL font files.
   Needs: pip install fonttools brotli. Run again when new screens bring many new Korean syllables (a missing one is drawn in the plain
   interface font, never as a box).
     python3 tools/build-fonts.py <folder with PretendardVariable.woff2, Jua.ttf, Hahmlet.ttf (700), BagelFatOne.ttf, DoHyeon.ttf, Gaegu.ttf (700), Inter.ttf (variable, or the latin woff2 of @fontsource-variable/inter under that name)>
   Sources: npm package "pretendard" and fonts.google.com. Every syllable used anywhere in the game goes into the main files; the interface
   font also has a second file with the other 1,400 common syllables, downloaded only when a player's name needs one."""
import glob, hashlib, io, os, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC = sys.argv[1]; OUT = os.path.join(ROOT, 'fonts')
read = lambda f: open(f, encoding='utf8').read()
files = [f for f in glob.glob(ROOT + '/*.html') + glob.glob(ROOT + '/*.js') + glob.glob(ROOT + '/src/**/*.js', recursive=True) + glob.glob(ROOT + '/i18n/*.js')]
text = ''.join(map(read, files))
used = {c for c in text if 0xAC00 <= ord(c) <= 0xD7A3}
common = {bytes([a, b]).decode('euc-kr') for a in range(0xB0, 0xC9) for b in range(0xA1, 0xFF)}  # the 2,350 syllables of KS X 1001
latin = {chr(i) for i in range(0x20, 0x7F)} | set('·…–—‘’“”×÷±₩€©®°→←↑↓↔•※')
accents = {c for c in read(ROOT + '/i18n/vi.js') + read(ROOT + '/i18n/walk.js') if 0xA0 <= ord(c) < 0x2000 and not 0x1100 <= ord(c) < 0x1200}
jamo = {chr(i) for i in range(0x3131, 0x3164)}
# our own names: a cut-down font may not carry a reserved name ("Pretendard")
JOBS = [('ui', 'Chibi UI', 'PretendardVariable.woff2', used | latin | accents | jamo), ('ui-more', 'Chibi UI', 'PretendardVariable.woff2', common - used),
        ('cute', 'Chibi Cute', 'Jua.ttf', used | latin), ('table', 'Chibi Table', 'Hahmlet.ttf', used | latin | accents),
        ('arcade', 'Chibi Arcade', 'BagelFatOne.ttf', used | latin), ('sport', 'Chibi Sport', 'DoHyeon.ttf', used | latin),
        ('hand', 'Chibi Hand', 'Gaegu.ttf', used | latin), ('inter', 'Chibi Inter', 'Inter.ttf', latin)]
def ranges(cps):
    out, cps = [], sorted(cps)
    for c in cps:
        if out and out[-1][1] == c - 1: out[-1][1] = c
        else: out.append([c, c])
    return ','.join(f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in out)
os.makedirs(OUT, exist_ok=True)
for old in glob.glob(OUT + '/*.woff2'): os.remove(old)
made = {}
for key, family, src, chars in JOBS:
    font = TTFont(os.path.join(SRC, src), recalcTimestamp=False); have = set(font.getBestCmap())
    opt = subset.Options(); opt.layout_features = ['kern', 'tnum', 'calt', 'ccmp', 'locl', 'mark', 'mkmk', 'liga']; opt.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    s = subset.Subsetter(opt); s.populate(unicodes=[ord(c) for c in chars]); s.subset(font)
    for rec in font['name'].names:
        if rec.nameID in (1, 3, 4, 6): rec.string = (family if rec.nameID in (1, 4) else family.replace(' ', '') + '-' + key)
    buf = io.BytesIO(); font.flavor = 'woff2'; font.save(buf); data = buf.getvalue()
    name = f'{key}.{hashlib.sha256(data).hexdigest()[:8]}.woff2'; open(os.path.join(OUT, name), 'wb').write(data)
    made[key] = (name, ranges({ord(c) for c in chars} & have)); print(f'{name} {len(data) // 1024} KB, not in the font: {"".join(sorted(c for c in chars if ord(c) not in have))}')
face = lambda fam, key, weight, rng: f"@font-face {{ font-family: '{fam}'; src: url({made[key][0]}) format('woff2'); font-weight: {weight}; font-display: swap; unicode-range: {rng}; }}"
PLAIN = 'U+20-7E,U+A0-FF,U+2010-20CF,U+2190-2199,U+3131-318E,U+AC00-D7A3'  # a face is only downloaded when its letters are on the screen
css = ['/* made by tools/build-fonts.py: the faces. Which screen uses which font: type.css. Licences: LICENSE.txt */',
       '/* up to 800: at 900 small Korean letters fill up. Old: every small label at weight 900-1000 */', face('Chibi UI', 'ui', '45 800', 'U+20-7E,U+A0-10FF,U+1E00-20CF,U+2190-2199,U+3131-318E,U+AC00-D7A3'),
       '/* stated after the file above, so its syllables win and everything else stays there */', face('Chibi UI', 'ui-more', '45 800', made['ui-more'][1]),
       '/* letters and digits only: Japanese and Chinese text keeps its punctuation in the phone\'s own font */', face('Chibi Latin', 'ui', '45 800', 'U+20-7E')]
# one weight each, declared for all weights: otherwise the browser smears them to fake a bold
css += [face(fam, key, '100 900', PLAIN) for fam, key in (('Chibi Cute', 'cute'), ('Chibi Table', 'table'), ('Chibi Arcade', 'arcade'), ('Chibi Sport', 'sport'), ('Chibi Hand', 'hand'))]
css += ['/* the names used by text painted on costumes, props, the badge and the pedestal: same look as before */', face('Jua', 'cute', '400', PLAIN), face('Inter', 'inter', '400 800', PLAIN)]
open(os.path.join(OUT, 'fonts.css'), 'w', encoding='utf8').write('\n'.join(css) + '\n')
for page in ('index.html', 'pang.html'):
    p = os.path.join(ROOT, page); t = read(p)
    for key in ('ui', 'cute'): t = re.sub(rf'fonts/{key}\.[0-9a-f]{{8}}\.woff2', f'fonts/{made[key][0]}', t)
    open(p, 'w', encoding='utf8').write(t)
