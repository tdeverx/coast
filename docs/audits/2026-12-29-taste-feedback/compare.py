"""Pair two synthetic publications and grade them with the existing evaluator."""
import json
from pathlib import Path
from subprocess import run
import sys
from tempfile import TemporaryDirectory

def scores(prefix, arm):
    runs = json.loads(Path(prefix + '-scores.json').read_text())['runs']
    return {r['medium']: {t['id']: {**t, 'scores': t['scores'][arm]} for t in r['targets']} for r in runs}

if len(sys.argv) != 5:
    sys.exit('Usage: compare.py BEFORE_PREFIX ARM AFTER_PREFIX ARM')
before = scores(*sys.argv[1:3])
after = scores(*sys.argv[3:])
assert before.keys() == after.keys()
runs = []
for medium, rows in before.items():
    assert rows.keys() == after[medium].keys()
    targets = []
    for key, old in rows.items():
        new = after[medium][key]
        assert all(old[k] == new[k] for k in ('genres','stars','group','cluster'))
        targets.append({**old, 'scores': {'v1': old['scores'], 'candidate': new['scores']}})
    runs.append(dict(medium=medium, split='franchise', budget='all', targets=targets))

with TemporaryDirectory() as tmp:
    paired = Path(tmp) / 'paired.json'
    paired.write_text(json.dumps({'runs': runs}))
    evaluator = Path(__file__).resolve().parents[1] / '2026-11-23-taste-v2' / 'evaluate.py'
    run([sys.executable, evaluator, paired, '--candidate', 'candidate', '--bootstrap', '400'], check=True)
