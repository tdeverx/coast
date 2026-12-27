"""Packs a real library for the demo, small and in one file, OUTSIDE the repo. The data is personal: never commit it.
python3 coast-next/search/prepare.py <for-you-data folder> <where to write library.json>"""
import base64, colorsys, io, json, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image

source, target = Path(sys.argv[1]), Path(sys.argv[2])
data = json.loads((source / 'for-you.json').read_text())

clip = Path(__file__).parent.parent / 'hero' / 'clip.py'

def file(art, name): return source / art[name]['file'] if art.get(name) and art[name].get('file') else None

def picture(art, name, width, quality=62, mode='RGB'):
    found = file(art, name)
    if not found: return None
    image = Image.open(found).convert(mode)
    if image.width > width: image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    out = io.BytesIO(); image.save(out, 'WEBP', quality=quality, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(out.getvalue()).decode()

def tint(art, name):
    """The colour a picture is mostly made of, where strong colours count for more than pale ones."""
    if not file(art, name): return None
    total, sums = 0, [0, 0, 0]
    small = Image.open(file(art, name)).convert('RGB').resize((32, 18))
    for pixel in (small.getpixel((x, y)) for x in range(32) for y in range(18)):
        _, strong, bright = colorsys.rgb_to_hsv(*(part / 255 for part in pixel))
        weight = 0.02 + strong * bright
        total += weight; sums = [old + part * weight for old, part in zip(sums, pixel)]
    hue, strong, bright = colorsys.rgb_to_hsv(*(part / total / 255 for part in sums))
    return '#' + ''.join(f'{round(part * 255):02x}' for part in colorsys.hsv_to_rgb(hue, strong, max(bright, 0.45)))

def trailer(art):
    """Stands in for a trailer, with black bars burnt in. Coast has the real ones."""
    with tempfile.TemporaryDirectory() as folder:
        out = Path(folder) / 'clip.webm'
        subprocess.run([sys.executable, clip, file(art, 'backdrop'), out], check=True)
        return 'data:video/webm;base64,' + base64.b64encode(out.read_bytes()).decode()

rows = {row['key']: [item['id'] for item in row['items'] if 'id' in item] for row in data['rows']}
months = ' January February March April May June July August September October November December'.split(' ')
def why(t):
    """Why a title is featured, in a few words, and only ever something that is true of it."""
    if t.get('watchlist'): return 'On your watchlist'
    if t['id'] in rows.get('requests.available', []): return 'Your request is here'
    if (t.get('releaseDate') or '') >= '2026-07':
        year, month, day = t['releaseDate'].split('-')
        return f'New since {int(day)} {months[int(month)]}'
    return 'Handpicked'
featured = rows.get('hero', [])
# Always there: what is featured, and names that are hard to fit.
wanted = {*featured, *(id for list in data.get('awkward', {}).values() for id in list), *rows.get('progress.next', [])}

medium = {'movie': 'watch', 'show': 'watch', 'film-collection': 'watch', 'album': 'listen', 'artist': 'listen', 'track': 'listen',
          'comic': 'read', 'comic-series': 'read', 'game': 'play'}
room = {'show': 60, 'movie': 48, 'film-collection': 4, 'album': 16, 'artist': 12, 'track': 4, 'comic': 8, 'comic-series': 6, 'game': 18}
# Titles with the most artwork first, so the demo is not half empty.
def worth(t): return -100 * (t['id'] in wanted) - sum(bool(t['art'].get(k) and t['art'][k].get('file')) * v for k, v in {'backdrop': 4, 'thumb': 2, 'poster': 1}.items())
# Known, but not in the library: these are the ones the bar links out for. Coast marks games and artists as neither.
def outside(t): return t['kind'] in ('movie', 'show', 'album') and t['inLibrary'] is False
out, names = [], set()
for t in sorted(data['titles'].values(), key=worth):
    kind, away = t['kind'], outside(t)
    if kind not in medium or (not away and not room[kind] and t['id'] not in wanted) or (t['title'], away) in names or not t['art'].get('poster') or not t['art']['poster'].get('file'): continue
    if not away and t['id'] not in wanted: room[kind] -= 1
    names.add((t['title'], away))
    has = bool(file(t['art'], 'backdrop')) and (not away or t['id'] in wanted)
    done = t.get('progress') or {}
    out.append({'id': t['id'], 'kind': kind, 'medium': medium[kind], 'name': t['title'], 'year': t.get('year'), 'by': (t.get('credits') or [None])[0],
                'genres': t.get('genres', [])[:2], 'here': not away, 'minutes': t.get('runtimeMinutes'),
                'done': round(done['value'] / done['total'], 3) if done.get('total') else 0,
                'tall': picture(t['art'], 'poster', 240), 'wide': None if away else picture(t['art'], 'thumb', 480) or picture(t['art'], 'backdrop', 480),
                'large': picture(t['art'], 'backdrop', 1440, 58) if has else None,
                **({'story': t.get('overview'), 'certificate': t.get('certification'), 'tint': tint(t['art'], 'backdrop' if has else 'poster'),
                    'logo': picture(t['art'], 'logo', 640, 80, 'RGBA')} if has or not away else {}),
                **({'why': why(t)} if t['id'] in featured else {}),
                **({'trailer': trailer(t['art'])} if t['id'] in featured[::3] else {})})
target.parent.mkdir(parents=True, exist_ok=True)
# What the places show and which universes there are, also personal, so it stands beside the data.
about = source / 'bar.json'
target.write_text(json.dumps({'titles': out, 'featured': featured, **(json.loads(about.read_text()) if about.exists() else {})}))
print(len(out), 'titles', round(target.stat().st_size / 1e6, 1), 'MB')
