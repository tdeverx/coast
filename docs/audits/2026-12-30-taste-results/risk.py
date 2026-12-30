"""Grade likely misses without changing the fixed predictions or evaluator."""
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path


def measure(panel):
    for person in panel['runs']:
        for arm in person['arms']:
            top = {i for row in arm['rows'] for i in row['top']}
            for i, (target, answer, p) in enumerate(zip(panel['targets'], person['outcomes'], arm['predictions'], strict=True)):
                score, stars = p['card'], answer['stars']
                negative = score is not None and score < 50
                # A stored confidence of zero is different from no stored match.
                confidence = p['confidence'] if p['warm'] and p['row'] is not None else None
                band = 'unknown' if confidence is None else '0-39' if confidence < 40 else '40-69' if confidence < 70 else '70-100'
                medium = 'book' if target['medium'] == 'book' else 'screen'
                flags = dict(total=1, scored=score is not None, under50=negative,
                             liked=stars >= 4, likedUnder50=stars >= 4 and negative,
                             likedUnscored=stars >= 4 and score is None,
                             likedSeen=stars >= 4 and i in top,
                             five=stars == 5, fiveUnder50=stars == 5 and negative,
                             fiveUnscored=stars == 5 and score is None,
                             fiveSeen=stars == 5 and i in top,
                             threeHalf=stars == 3.5, threeHalfUnder50=stars == 3.5 and negative,
                             weak=stars <= 3, weak80=stars <= 3 and (score or 0) >= 80,
                             low=stars <= 2.5, low60=stars <= 2.5 and (score or 0) >= 60,
                             lowUnder50=stars <= 2.5 and negative)
                for name in ('all', 'confidence/' + band, 'viewer/' + person['viewer'],
                             'group/' + person['group'], 'feedback/' + str(int(arm['feedback'])),
                             'medium/' + target['medium']):
                    yield (medium, name), flags


def summarize(panel):
    sums = defaultdict(lambda: defaultdict(int))
    for key, values in measure(panel):
        for field, value in values.items():
            sums[key][field] += value
    return sums


if __name__ == '__main__':
    writer = None
    for path in map(Path, sys.argv[1:]):
        panel = json.loads(path.read_text())
        stage = path.stem.removesuffix('-' + panel['set'])
        for (medium, name), counts in sorted(summarize(panel).items()):
            row = dict(stage=stage, panel=panel['set'], medium=medium, group=name, **counts)
            if writer is None:
                writer = csv.DictWriter(sys.stdout, fieldnames=list(row), lineterminator='\n')
                writer.writeheader()
            writer.writerow(row)
