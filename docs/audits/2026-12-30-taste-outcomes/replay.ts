import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { fixtures, screens, type Title } from '../2026-12-30-taste-viewers/fixtures';
import { compare, questions } from './estimate';

const [set, dest] = Bun.argv.slice(2);
assert(['smoke','development','validation'].includes(set) && dest);
const {viewer, indices, targets}=fixtures(set);
const words = (t:Title) => [
  ...t.genres.map(x=>'genre:'+x), ...t.tags.map(x=>'theme:'+x),
  'studio:'+t.maker, 'creator:'+t.creator,
];
const rows=[];
for (const index of set==='smoke'?[0,18]:indices) {
  const person=viewer(index);
  for (const medium of screens) {
    const training=person.ratings.filter(r=>r.t.medium===medium);
    const forecast=compare(training.map(r=>({words:words(r.t), stars:r.stars})));
    for (const target of targets.filter(t=>t.medium===medium)) {
      const predictions=forecast(words(target));
      const {stars}=person.reveal(target);
      for (const p of predictions) {
        assert(p.pooled>=0 && p.pooled<=1 && p.split>=0 && p.split<=1);
        rows.push({viewer:person.key, medium, family:target.family, actual:Number(questions[p.name](stars)), ...p});
      }
    }
  }
}
writeFileSync(dest,JSON.stringify({set,rows}),{flag:'wx'});
