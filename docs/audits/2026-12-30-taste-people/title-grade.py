"""Summarize title-answers.ts from the original and candidate checkout."""
from collections import defaultdict
import csv
import json
from pathlib import Path
import runpy
import sys

audit = runpy.run_path(str(Path(__file__).resolve().parents[1] / '2026-12-30-taste-viewers' / 'grade.py'))
old, new = [json.loads(Path(p).read_text()) for p in sys.argv[1:3]]
buckets = defaultdict(list)
counts = defaultdict(lambda: defaultdict(int))
for i in range(0, len(old), 2):
    control, original = old[i:i+2]
    same, candidate = new[i:i+2]
    assert same == control
    viewer, arm = candidate['viewer'], int(candidate['feedback'])
    group = viewer.split('-')[0]
    for label, run in [('control', control), ('original', original), ('revised', candidate)]:
        assert run['viewer'] == viewer and int(run['feedback']) == arm
        for name in [viewer, group, group + '/' + str(arm)]:
            for key in ['liked', 'low', 'missing', 'five', 'five80', 'weak80', 'pairs', 'wins']:
                counts[name, label][key] += run[key]
    for a, b, c in zip(control['observations'], original['observations'], candidate['observations'], strict=True):
        assert a['id'] == b['id'] == c['id'] and a['stars'] == b['stars'] == c['stars']
        medium = c['medium']
        def score(v):
            return 50 if v['score'] is None else v['score']
        for label, source in [('control',a),('original',b)]:
            buckets[label+'-'+viewer].append(dict(id=str(arm)+'/'+c['id'], group=medium+'/'+str(arm),
                cluster=medium+'/'+c['family'], stars=c['stars'], genres=[],
                scores={'v1':score(source),'candidate':score(c)}))

results = audit['evaluate'](buckets, 400)
writer = csv.writer(sys.stdout, lineterminator='\n')
writer.writerow(['panel','viewer','rule','liked','under50','unscoredLiked','fives','fivesAt80',
                 'weakAt80','rankPct','deltaToRevisedLow','deltaToRevisedHigh'])
for (name, label), row in counts.items():
    interval = results.get(label+'-'+name, {}).get('delta95', [['','']])[0]
    writer.writerow([old[0]['set'], name, label, row['liked'], row['low'], row['missing'],
                     row['five'], row['five80'], row['weak80'],
                     round(100*row['wins']/row['pairs'], 3), *interval[:2]])
