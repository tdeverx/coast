"""Packs a real library for the demo, small and in one file, OUTSIDE the repo. The data is personal: never commit it.
python3 coast-next/search/prepare.py <for-you-data folder> <where to write library.json>"""
import base64, io, json, sys
from pathlib import Path
from PIL import Image

source, target = Path(sys.argv[1]), Path(sys.argv[2])
data = json.loads((source / 'for-you.json').read_text())

def picture(art, name, width, quality=62):
    found = art.get(name)
    if not found or not found.get('file'): return None
    image = Image.open(source / found['file']).convert('RGB')
    if image.width > width: image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    out = io.BytesIO(); image.save(out, 'WEBP', quality=quality, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(out.getvalue()).decode()

medium = {'movie': 'watch', 'show': 'watch', 'film-collection': 'watch', 'album': 'listen', 'artist': 'listen', 'track': 'listen',
          'comic': 'read', 'comic-series': 'read', 'game': 'play'}
room = {'show': 60, 'movie': 48, 'film-collection': 4, 'album': 16, 'artist': 12, 'track': 4, 'comic': 8, 'comic-series': 6, 'game': 18}
# Titles with the most artwork first, so the demo is not half empty.
def worth(t): return -sum(bool(t['art'].get(k) and t['art'][k].get('file')) * v for k, v in {'backdrop': 4, 'thumb': 2, 'poster': 1}.items())
out, names, large = [], set(), 0
for t in sorted(data['titles'].values(), key=worth):
    kind = t['kind']
    if kind not in room or not room[kind] or t['title'] in names or not t['art'].get('poster') or not t['art']['poster'].get('file'): continue
    room[kind] -= 1; names.add(t['title'])
    has = bool(t['art'].get('backdrop') and t['art']['backdrop'].get('file'))
    out.append({'id': t['id'], 'kind': kind, 'medium': medium[kind], 'name': t['title'], 'year': t.get('year'), 'by': (t.get('credits') or [None])[0],
                'genres': t.get('genres', [])[:2], 'here': bool(t['inLibrary']),
                'tall': picture(t['art'], 'poster', 240), 'wide': picture(t['art'], 'thumb', 480) or picture(t['art'], 'backdrop', 480),
                'large': picture(t['art'], 'backdrop', 1440, 58) if has else None})
target.parent.mkdir(parents=True, exist_ok=True)
# What the places show and which universes there are, also personal, so it stands beside the data.
about = source / 'bar.json'
target.write_text(json.dumps({'titles': out, **(json.loads(about.read_text()) if about.exists() else {})}))
print(len(out), 'titles', round(target.stat().st_size / 1e6, 1), 'MB')
