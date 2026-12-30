"""Use Coast's paired evaluator and grade the actual first twenty items per row."""
import argparse
import csv
import json
import math
import statistics
import subprocess
import sys
from collections import defaultdict
from pathlib import Path
from tempfile import TemporaryDirectory

audit = Path(__file__).resolve().parents[1] / '2026-11-23-taste-v2' / 'evaluate.py'
mean = statistics.mean


def percent(n, total):
    return round(100*n/total, 3) if total else None


def stars(score):
    # Invert ratingUtility. This is a diagnostic conversion, not a UI promise.
    if score <= 50:
        return .5 + score / 20
    return 3 + (score-50)/30 if score <= 80 else 4 + (score-80)/20


def rows(panel):
    people, titles = panel['runs'], panel['targets']
    opinions = [[r['stars'] for r in p['outcomes']] for p in people]
    population = list(map(mean, zip(*opinions)))
    pool = defaultdict(list)
    for i, title in enumerate(titles):
        pool[title['medium']].append(i)
    discounts = [1/math.log2(i+2) for i in range(20)]
    def dcg(labels):
        return sum((2**s-1)*weight for s, weight in zip(labels, discounts))
    for viewer, ratings in zip(people, opinions):
        for arm in viewer['arms']:
            for row in arm['rows']:
                medium, top = row['medium'], row['top']
                possible = pool[medium]
                assert all(titles[i]['medium'] == medium for i in top)
                ideal = sorted((ratings[i] for i in possible), reverse=True)[:20]
                # Centre both this viewer and the other viewers on their own
                # average rating for the same catalogue. Identical lists on
                # every account have zero mean lift.
                def edge(i):
                    return (ratings[i]-population[i])*len(people)/(len(people)-1)
                lift = mean(map(edge, top))-mean(map(edge, possible)) if top else 0
                quality = [ratings[i] for i in top]
                yield dict(viewer=viewer['viewer'], group=viewer['group'], feedback=arm['feedback'],
                           medium=medium, kind=row['kind'], available=row['total'], displayed=len(top),
                           lift=round(lift, 6), ndcg=round(100*dcg(quality)/dcg(ideal), 5),
                           liked=sum(s >= 4 for s in quality), five=sum(s == 5 for s in quality),
                           weak=sum(s <= 3 for s in quality))


def observations(panel):
    for viewer in panel['runs']:
        for arm in viewer['arms']:
            for title, rating, prediction in zip(panel['targets'], viewer['outcomes'], arm['predictions'], strict=True):
                yield dict(viewer=viewer['viewer'], cohort=viewer['group'], feedback=arm['feedback'],
                           **title, **rating, **prediction)


def counts(items):
    scored = [r for r in items if r['card'] is not None]
    warm = [r for r in items if r['warm']]
    high = [r for r in scored if r['card'] >= 80]
    promoted = [r for r in warm if r['row'] is not None and r['row'] > 50 and r['confidence'] > 0]
    errors = [abs(stars(r['card'])-r['stars']) for r in scored]
    return dict(targets=len(items), scored=len(scored), warm=len(warm), above50=len(promoted),
                gatePct=percent(len(promoted), len(warm)), excellent=len(high),
                five=sum(r['stars'] == 5 for r in items), five80=sum(r['stars'] == 5 for r in high),
                storedFive80=sum(r['stars'] == 5 and (r['row'] or 0) >= 80 for r in warm),
                weak80=sum(r['stars'] <= 3 for r in high), low=sum(r['stars'] <= 2.5 for r in items),
                lowUnder50=sum(r['stars'] <= 2.5 and r['card'] < 50 for r in scored),
                mae=round(mean(errors), 4) if errors else None,
                halfStar=percent(sum(e <= .5000001 for e in errors), len(errors)),
                inside80=sum(r.get('exception') == 'inside' and r['card'] >= 80 for r in scored),
                inside=sum(r.get('exception') == 'inside' for r in items),
                outside50=sum(r.get('exception') == 'outside' and r['card'] < 50 for r in scored),
                outside=sum(r.get('exception') == 'outside' for r in items))


def paired(before, after):
    assert before['set'] == after['set'] and before['targets'] == after['targets']
    assert len(before['runs']) == len(after['runs'])
    for a, b in zip(before['runs'], after['runs']):
        assert {k:v for k,v in a.items() if k != 'arms'} == {k:v for k,v in b.items() if k != 'arms'}
    buckets = defaultdict(list)
    for a, b in zip(observations(before), observations(after), strict=True):
        assert (a['id'],a['viewer'],a['feedback']) == (b['id'],b['viewer'],b['feedback'])
        medium, person, arm = a['medium'], a['viewer'], int(a['feedback'])
        group = f'{person}/{medium}/{arm}'
        row = dict(id=group+'/'+a['id'], group=group, cluster=medium+'/'+a['family'],
                   stars=a['stars'], genres=a['genres'])
        def point(d):
            return d['card'] if d['card'] is not None else 50
        row['scores'] = {'v1':point(a), 'candidate':point(b)}
        for key in [medium, f'{medium}/{arm}']:
            buckets[key].append(row)
        if medium == 'book':
            buckets['book/'+person].append(row)
            continue
        for key in ['screen',person,'group/'+a['cohort'],'screen/'+str(arm)]:
            buckets[key].append(row)
        if a['card'] is not None and b['card'] is not None:
            buckets['common'].append(row)
        if a['row'] is not None and b['row'] is not None:
            buckets['stored'].append({**row,'scores':{'v1':a['row'],'candidate':b['row']}})
    return buckets


def evaluate(buckets, bootstrap):
    runs = []
    for key, items in buckets.items():
        changed = any(r['scores']['v1'] != r['scores']['candidate'] for r in items)
        individual = ('/' not in key and '-' in key) or key.startswith('book/') and '-' in key
        runs.append(dict(medium=key, split='franchise', budget='all' if changed and individual else 'fixed',
                         targets=items))
    with TemporaryDirectory() as directory:
        data = Path(directory) / 'paired.json'
        data.write_text(json.dumps({'runs':runs}, separators=(',',':')))
        result = subprocess.check_output([sys.executable, audit, data, '--candidate', 'candidate',
                                          '--bootstrap', str(bootstrap)])
    return {r['medium']:r['models']['candidate'] for r in map(json.loads, result.splitlines())}


def groups(row):
    person, medium, arm = row['viewer'], row['medium'], int(row['feedback'])
    yield medium
    yield medium+'/'+str(arm)
    if medium == 'book':
        yield 'book/'+person
        return
    yield 'screen'
    yield 'screen/'+str(arm)
    yield person
    yield 'group/'+row.get('cohort', row.get('group'))


def summarize(panel):
    data, served = defaultdict(list), defaultdict(list)
    for item in observations(panel):
        for key in groups(item):
            data[key].append(item)
    for item in rows(panel):
        for key in groups(item):
            served[key].append(item)
        if item['medium'] != 'book':
            served['rows/'+item['kind']].append(item)
    summaries = {key:counts(items) for key,items in data.items()}
    for key, items in served.items():
        summaries.setdefault(key, {}).update(
            {field:round(mean(r[field] for r in items), 5)
             for field in ('lift','ndcg','liked','weak','displayed','available')},
            rowFive=sum(r['five'] for r in items), lists=len(items))
    return summaries


def write_csv(path, records):
    with path.open('x', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=list(records[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(records)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for field in ('before','after','out'):
        parser.add_argument(field, type=Path)
    args = parser.parse_args()
    left, right = [json.loads(p.read_text()) for p in (args.before, args.after)]
    results = evaluate(paired(left, right), 400)
    before, after = summarize(left), summarize(right)
    report = []
    for name, values in results.items():
        interval = values.get('delta95', [[0,0]])[0]
        report.append(dict(name=name, pairs=values['ratingPairs'][0],
            rankBefore=values['v1onCommon'][0], rankAfter=values['ranking'][0],
            lower=interval[0] if values.get('delta95') else None,
            upper=interval[1] if values.get('delta95') else None,
            likedWeak=values['ranking'][1], fiveVsMiddle=values['ranking'][2],
            **after.get(name, {})))
    args.out.mkdir(parents=True, exist_ok=False)
    write_csv(args.out/'viewers.csv', report)
    write_csv(args.out/'rows.csv', list(rows(right)))
    (args.out/'report.json').write_text(json.dumps(dict(ranking=results, before=before, after=after)))
    for name in ['screen','movie','show','stored','common','book']:
        if name not in results:
            continue
        result = results[name]
        print(name, result['v1onCommon'], 'to', result['ranking'], result['ratingPairs'][0], 'pairs')
    for name in ['screen','rows/feed','rows/genre','rows/related','book']:
        print(name, {k:(before[name][k],v) for k,v in after[name].items()
                     if k in ('scored','gatePct','five80','weak80','storedFive80','mae','lift','ndcg','rowFive')})
    print('Clear viewer declines', [r['name'] for r in report if r['upper'] is not None and r['upper'] < 0])


if __name__ == '__main__':
    main()
