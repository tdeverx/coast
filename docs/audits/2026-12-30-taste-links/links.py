"""Grade fictional interest and enjoyment as different outcomes."""
import csv
import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

evaluator = Path(__file__).resolve().parents[1] / '2026-11-23-taste-v2' / 'evaluate.py'


def evaluate(groups, attention):
    runs = []
    for name, rows in groups.items():
        targets = []
        for index, row in enumerate(rows):
            scores = {k: 100*v for k, v in row['attention'].items()} if attention else row['scores']
            stars = 5 if row['started'] else 1
            targets.append(dict(id=index, cluster=index, group=row['viewer'], scores=scores,
                                stars=stars if attention else row['stars']))
        runs.append(dict(medium=name, split='franchise', budget='fixed', targets=targets))
    with TemporaryDirectory() as work:
        replay = Path(work) / 'fiction.json'
        replay.write_text(json.dumps({'runs': runs}, separators=(',', ':')))
        data = subprocess.check_output([sys.executable, evaluator, replay, '--candidate', 'all'])
    output = {row['medium']: row['models'] for row in map(json.loads, data.splitlines())}
    assert output.keys() == groups.keys()
    return output


def grade(panel):
    groups = {}
    for run in panel['runs']:
        who = run['viewer']
        assert who not in groups
        groups[who] = [dict(viewer=who, **r) for r in run['rows']]
        assert len(groups[who]) == 160
    groups['all'] = [r for group in groups.values() for r in group]
    enjoyment = evaluate(groups, False)
    attention = evaluate(groups, True)
    for who, rows in groups.items():
        for key, result in enjoyment[who].items():
            for row in rows:
                assert 0 <= row['scores'][key] <= 100
            started = attention[who].get(key)
            brier = sum((r['started'] - r['attention'][key])**2 for r in rows) / len(rows) if started else None
            yield dict(panel=panel['set'], viewer=who, model=key, titles=len(rows), pairs=result['ratingPairs'][0],
                       rank=result['ranking'][0], likedVsWeak=result['ranking'][1],
                       liked=sum(r['stars'] >= 4 for r in rows),
                       likedBelow50=sum(r['stars'] >= 4 and r['scores'][key] < 50 for r in rows),
                       five=sum(r['stars'] == 5 for r in rows),
                       fiveBelow50=sum(r['stars'] == 5 and r['scores'][key] < 50 for r in rows),
                       five80=result['greenFive'], weak80=result['greenWeak'],
                       startRank=started['ranking'][0] if started else '', brier=round(brier, 5) if started else '')


writer = None
for file in sys.argv[1:]:
    for record in grade(json.loads(Path(file).read_text())):
        if not writer:
            writer = csv.DictWriter(sys.stdout, fieldnames=list(record), lineterminator='\n')
            writer.writeheader()
        writer.writerow(record)
