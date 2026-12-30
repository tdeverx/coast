"""Test one shared ordering against task-specific fits for the same people."""
import csv
import json
from collections import defaultdict
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

audit = Path(__file__).resolve().parents[1] / '2026-11-23-taste-v2' / 'evaluate.py'


def compare(panel):
    groups = defaultdict(list)
    for row in panel['rows']:
        groups[(row['name'],row['viewer'])].append(row)
        groups[(row['name'],'all')].append(row)
    runs = []
    for (question, viewer), items in groups.items():
        targets = [dict(id=i, cluster=r['family'], group=r['viewer']+'/'+r['medium'],
                        stars=5 if r['actual'] else 1,
                        scores=dict(v1=r['score'], pooled=100*r['pooled'], split=100*r['split']))
                   for i, r in enumerate(items)]
        runs.append(dict(medium=question+'/'+viewer, budget='fixed', split='franchise', targets=targets))
    with TemporaryDirectory() as work:
        replay=Path(work)/'replay.json'
        replay.write_text(json.dumps({'runs':runs}, separators=(',',':')))
        out=subprocess.check_output([sys.executable,audit,replay,'--candidate','split'])
    for run, ((question, viewer), items) in zip(map(json.loads,out.splitlines()),groups.items(),strict=True):
        assert run['medium']==question+'/'+viewer
        record = dict(panel=panel['set'], outcome=question, viewer=viewer, titles=len(items),
                      positive=sum(r['actual'] for r in items), pairs=run['models']['v1']['ratingPairs'][0])
        for name, data in run['models'].items():
            record[name+'Rank']=data['ranking'][0]
        for name in ('rate','pooled','split'):
            record[name+'Brier']=round(sum((r['actual']-r[name])**2 for r in items)/len(items),5)
            record[name+'Misses']=sum(r['actual'] and r[name]<.5 for r in items)
            record[name+'FalseHigh']=sum(not r['actual'] and r[name]>=.5 for r in items)
        yield record


writer=None
for arg in sys.argv[1:]:
    for result in compare(json.loads(Path(arg).read_text())):
        if not writer:
            writer=csv.DictWriter(sys.stdout,fieldnames=list(result),lineterminator='\n')
            writer.writeheader()
        writer.writerow(result)
