"""Run Coast's own ranking evaluator, keeping the comparison within each arm."""
import csv
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

audit = Path(__file__).resolve().parents[1] / '2026-11-23-taste-v2' / 'evaluate.py'


def grade(panel):
    runs = panel['runs']
    for relation in sorted({run['medium'].split('/')[0] for run in runs}):
        subset = [r for r in runs if r['medium'].startswith(relation + '/')]
        runs.append(dict(medium=relation+'/all', budget='fixed', split='franchise',
                         targets=[row for r in subset for row in r['targets']]))
    with TemporaryDirectory() as directory:
        path = Path(directory) / 'forecasts.json'
        path.write_text(json.dumps(panel, separators=(',', ':')))
        report = subprocess.check_output([sys.executable, audit, path, '--candidate', 'candidate'])
    for run, data in zip(runs, map(json.loads, report.splitlines()), strict=True):
        assert run['medium'] == data['medium']
        relation, viewer = run['medium'].split('/')
        rows = run['targets']
        row = dict(panel=panel['set'], relation=relation, viewer=viewer, scored=len(rows),
                   assisted=sum(t['assisted'] for t in rows), local=sum(t['assisted'] and t['local'] for t in rows))
        for model, value in data['models'].items():
            row[model+'Rank'] = value['ranking'][0]
            row[model+'Five80'] = value['greenFive']
            row[model+'Weak80'] = value['greenWeak']
            row[model+'Misses'] = sum(t['stars'] >= 4 and t['scores'][model] < 50 for t in rows)
        yield row


if __name__ == '__main__':
    out = None
    for name in sys.argv[1:]:
        for record in grade(json.loads(Path(name).read_text())):
            if not out:
                out = csv.DictWriter(sys.stdout, fieldnames=list(record), lineterminator='\n')
                out.writeheader()
            out.writerow(record)
