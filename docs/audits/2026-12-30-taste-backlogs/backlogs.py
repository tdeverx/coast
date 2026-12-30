"""Separate actions, ratings and the loss of tracking. Only invented data."""
import csv
import json
import math
from collections import defaultdict
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

audit = Path(__file__).resolve().parents[1] / '2026-11-23-taste-v2' / 'evaluate.py'
methods = ['earlier', 'raw', 'other-week', 'concurrent', 'observable']
outcomes = ['liked', 'favourite', 'dislike', 'started', 'continued', 'returned']


def answer(row, outcome):
    if outcome == 'liked':
        return int(row['stars'] >= 4)
    if outcome == 'favourite':
        return int(row['stars'] == 5)
    if outcome == 'dislike':
        return int(row['stars'] <= 2.5)
    return row[outcome]


def fit(points):
    # One slope for the earlier rating and another for the interruption.
    # Compress identical inputs without merging their outcomes.
    cells = defaultdict(lambda: [0, 0])
    for features, y in points:
        cells[features][0] += y
        cells[features][1] += 1
    beta = [0., 0., 0.]

    def predict(x):
        value = beta[0] + beta[1]*x[1] + beta[2]*x[2]
        return 1 / (1 + math.exp(-value))

    for _ in range(24):
        for j in range(3):
            gradient, curvature = -beta[j], 1.
            for x, (positive, n) in cells.items():
                p = predict(x)
                gradient += (positive - p*n)*x[j]
                curvature += n*p*(1-p)*x[j]**2
            beta[j] += gradient / curvature
    return predict


def forecasts(data):
    grouped = defaultdict(list)
    for row in data['results']:
        assert row['peers'] == 9 and 0 <= row['late'] <= 9
        grouped[row['viewer']].append(row)
    cut = 3 if data['panel'] == 'smoke' else 48
    for viewer, rows in grouped.items():
        train = [r for r in rows if r['period'] < cut]
        test = [r for r in rows if r['period'] >= cut]
        usual = sum(r['behind'] for r in train)/len(train)
        prior = {(r['period'], r['index']): r['late']/r['peers'] for r in rows}

        def values(row, method):
            behind = int(row['behind'])
            x = (1, row['earlier'] - 3.5)
            if method == 'earlier':
                return (*x, 0)
            if method == 'raw':
                return (*x, behind)
            if method == 'observable' and row['flagged']:
                return (*x, 0)
            period = row['period'] - int(method == 'other-week')
            share = prior.get((period, row['index']), usual)
            extra = max(0., share - usual)/max(1e-9, 1 - usual)
            return (*x, behind * (1 - extra*row['peers']/(row['peers']+3)))

        for outcome in outcomes:
            models = {m: fit((values(r, m), answer(r, outcome)) for r in train) for m in methods}
            for row in test:
                targets = {m: models[m](values(row, m)) for m in methods}
                yield dict(viewer=viewer, scenario=row['scenario'], behind=row['behind'],
                           outcome=outcome, actual=answer(row, outcome), estimates=targets)


def report(panel):
    groups = defaultdict(list)
    for row in forecasts(panel):
        for key in (str(row['viewer']+1), 'all', row['scenario']):
            groups[(key, row['outcome'])].append(row)
    inputs = []
    for (viewer, outcome), rows in groups.items():
        targets = [dict(id=i, cluster=i, group=r['viewer'], stars=5 if r['actual'] else 1,
                        scores={'v1': 100*r['estimates']['raw'], **{m: 100*v for m, v in r['estimates'].items()}})
                   for i, r in enumerate(rows)]
        inputs.append(dict(medium=viewer+'/'+outcome, split='franchise', budget='fixed', targets=targets))
    with TemporaryDirectory() as directory:
        replay = Path(directory)/'windows.json'
        replay.write_text(json.dumps({'runs':inputs}, separators=(',', ':')))
        summary = subprocess.check_output([sys.executable, audit, replay, '--candidate','concurrent'])
    for run, ((who, target), rows) in zip(map(json.loads, summary.splitlines()), groups.items(), strict=True):
        assert run['medium'] == who+'/'+target
        record = dict(panel=panel['panel'], group=who, outcome=target, n=len(rows),
                      positives=sum(r['actual'] for r in rows), late=sum(r['behind'] for r in rows))
        for m in methods:
            record[m+'Rank'] = run['models'][m]['ranking'][0]
            record[m+'Brier'] = round(sum((r['estimates'][m]-r['actual'])**2 for r in rows)/len(rows), 5)
            record[m+'Misses'] = sum(r['actual'] and r['estimates'][m] < .5 for r in rows)
        yield record


writer = None
for file in sys.argv[1:]:
    for row in report(json.loads(Path(file).read_text())):
        if not writer:
            writer = csv.DictWriter(sys.stdout, fieldnames=list(row), lineterminator='\n')
            writer.writeheader()
        writer.writerow(row)
