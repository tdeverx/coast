"""Compare saved predictions for the very same liked titles, separating newly scored cases."""
import csv
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path


def state(score):
    if score is None:
        return 'unknown'
    return 'low' if score < 50 else 'atLeast50'


def compare(before, after):
    assert before['set'] == after['set'] and before['targets'] == after['targets']
    counts = defaultdict(Counter)
    for viewer, other in zip(before['runs'], after['runs'], strict=True):
        assert viewer['viewer'] == other['viewer'] and viewer['outcomes'] == other['outcomes']
        for a, b in zip(viewer['arms'], other['arms'], strict=True):
            assert a['feedback'] == b['feedback']
            cases = zip(before['targets'], viewer['outcomes'], a['predictions'], b['predictions'], strict=True)
            for title, answer, old, new in cases:
                if title['medium'] == 'book' or answer['stars'] < 4:
                    continue
                change = state(old['card']) + '_' + state(new['card'])
                for outcome in (['liked', 'fiveStars'] if answer['stars'] == 5 else ['liked']):
                    for group in ('all', 'group/' + viewer['group'], 'viewer/' + viewer['viewer']):
                        counts[(outcome, group)][change] += 1
    for (outcome, group), changes in sorted(counts.items()):
        yield dict(panel=before['set'], outcome=outcome, group=group, **changes)


states = ['unknown', 'low', 'atLeast50']
columns = ['panel', 'outcome', 'group'] + [a + '_' + b for a in states for b in states]
writer = csv.DictWriter(sys.stdout, fieldnames=columns, restval=0, lineterminator='\n')
writer.writeheader()
paths = iter(map(Path, sys.argv[1:]))
for old, new in zip(paths, paths, strict=True):
    writer.writerows(compare(json.loads(old.read_text()), json.loads(new.read_text())))
