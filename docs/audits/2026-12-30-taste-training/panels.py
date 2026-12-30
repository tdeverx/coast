"""Prepare synthetic panels and evaluate their held-out predictions."""
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
import argparse
import json
import sys

original = Path(__file__).resolve().parents[1] / '2026-12-29-taste-feedback'


def prepare(directory, history):
    """Vary the catalogue, labels and viewer ids. Preserve the original four preference rotations."""
    directory.mkdir(parents=True, exist_ok=True)
    source = (original / 'panel.ts').read_text()
    for i in range(1, 5):
        replacements = {
            'synthetic-coast-v1/': f'synthetic-coast-replication-{i}/',
            'const viewers = [0,1,2,3];': f'const viewers = {list(range(4*i, 4*i+4))};',
            'n+8-2*v': 'n+8-2*(v%4)',
            'n+12-3*v': 'n+12-3*(v%4)',
        }
        # Sample only from the training side. All three histories predict the
        # same titles, with identical statements and independent refusals.
        eligible = 'titles.filter(t=>t.rated && t.fold!==fold)'
        if history == 'short':
            replacements[eligible] = """media.flatMap(medium =>
      titles.filter(t=>t.rated && t.fold!==fold && t.medium===medium)
        .sort((a,b)=>fraction('sample/'+v+'/'+a.key)-fraction('sample/'+v+'/'+b.key)).slice(0,24))"""
        elif history == 'selective':
            replacements[eligible] = eligible + """.filter(t=>
      opinion(v,t)>=4 || fraction('sample/'+v+'/'+t.key)<1/8)"""
        panel = source
        for old, new in replacements.items():
            if panel.count(old) != 1:
                raise ValueError(f'Unexpected panel source for {old}')
            panel = panel.replace(old, new)
        with (directory / f'fresh{i}.ts').open('x') as f:
            f.write(panel)


def pool(prefix, panels, dest):
    # Pool eligible pairs, never raw predictions from unrelated groups. The
    # original evaluator resamples families and compares within each group.
    cohorts = {'movie': [], 'show': [], 'overall': []}
    for panel in panels:
        data = json.loads(Path(f'{prefix}-{panel}-scores.json').read_text())
        for cohort in data['runs']:
            medium = cohort['medium']
            for target in cohort['targets']:
                row = dict(target)
                for key in ('id', 'group', 'cluster'):
                    row[key] = f'{panel}/{medium}/{target[key]}'
                cohorts[medium].append(row)
                cohorts['overall'].append(row)
    runs = [dict(medium=medium, split='franchise', budget='all', targets=rows)
            for medium, rows in cohorts.items()]
    Path(f'{dest}-scores.json').write_text(json.dumps({'runs': runs}))
    return cohorts


def describe(cohorts, arm):
    """Report fixed thresholds separately from the paired evaluator's ranking."""
    for medium, rows in cohorts.items():
        pairs = [(t['stars'], t['scores'][arm]) for t in rows if t['scores'][arm] is not None]
        scores = sorted(score for _, score in pairs)
        print(json.dumps(dict(
            medium=medium, predictions=len(pairs), targets=len(rows),
            lowBelow50=sum(r <= 2.5 and s < 50 for r, s in pairs),
            low=sum(r <= 2.5 for r, _ in pairs),
            likedBelow50=sum(r >= 4 and s < 50 for r, s in pairs),
            liked=sum(r >= 4 for r, _ in pairs),
            weak=sum(r <= 3 for r, _ in pairs), five=sum(r == 5 for r, _ in pairs),
            percentiles=[scores[(len(scores)-1)*p//100] for p in (0, 5, 50, 95, 100)] if pairs else [],
        )))


parser = argparse.ArgumentParser(description=__doc__)
commands = parser.add_subparsers(dest='command', required=True)
generate = commands.add_parser('prepare')
generate.add_argument('directory', type=Path)
generate.add_argument('--history', choices=['all', 'short', 'selective'], default='all')
summary = commands.add_parser('describe')
summary.add_argument('group', choices=['original', 'fresh'])
summary.add_argument('prefix')
summary.add_argument('arm')
compare = commands.add_parser('compare')
compare.add_argument('group', choices=['original', 'fresh'])
compare.add_argument('before')
compare.add_argument('before_arm')
compare.add_argument('after')
compare.add_argument('after_arm')
args = parser.parse_args()
if args.command == 'prepare':
    prepare(args.directory, args.history)
else:
    names = ['panel'] if args.group == 'original' else [f'fresh{i}' for i in range(1, 5)]
    with TemporaryDirectory() as work:
        left, right = Path(work) / 'left', Path(work) / 'right'
        if args.command == 'describe':
            describe(pool(args.prefix, names, left), args.arm)
            sys.exit(0)
        pool(args.before, names, left)
        pool(args.after, names, right)
        run([sys.executable, original / 'compare.py', left, args.before_arm, right, args.after_arm], check=True)
