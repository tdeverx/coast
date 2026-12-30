/** Private peer study in miniature. All forecasts and people are generated here. */
import {fixtures, screens} from '../2026-12-30-taste-viewers/fixtures';
import {compareFriendItemV2, validatedFriendContextV2} from '../../../src/lib/social/friend-taste-v2';
import {strict as assert} from 'node:assert';

const panel = await Bun.file(process.argv[2]).json();
assert(['development','validation'].includes(panel.set));
const {targets, viewer, indices} = fixtures(panel.set);
const people = indices.map(viewer);
assert.deepEqual(panel.targets.map(t => t.id), targets.map(t => t.id));
const date = (day:number, hour:number) => new Date(Date.UTC(2020, 0, day+1, hour)).toISOString();
const runs = [];
for (const relation of ['shared', 'specialist', 'unrelated', 'opposite']) {
  for (const i of indices) {
    const person = panel.runs[i];
    assert.equal(person.viewer, people[i].key);
    const rows = [];
    for (const medium of screens) for (const arm of person.arms) {
      // New noise for the friend. Neither their rating nor the decision to
      // use it can consult this viewer's eventual answer on the same title.
      const friend = people[relation === 'unrelated' ? (i+1) % people.length : i];
      const examples = targets.flatMap((t, n) => {
        if (t.medium !== medium) return [];
        const independent = friend.reveal({...t, key:t.key + '/friend'}).stars;
        const disagree = relation === 'opposite' || relation === 'specialist' && t.genres[0] % 2 === 1;
        return [{id:t.id, franchise:t.family, genres:panel.targets[n].genres, n,
          personal:arm.predictions[n].card, friendStars:disagree ? 5.5-independent : independent}];
      });
      // The first 240 titles are only used for the chronological gate.
      // Do not split any family, even if one member has no personal score.
      const history = examples.slice(0, 240);
      const earlier = new Set(history.map(row => row.franchise));
      const pairs = history.flatMap((row, day) => row.personal === null ? [] : [{...row,
        friendObservedAt:date(day, 6), predictedAt:date(day, 8), viewerRatedAt:date(day, 20),
        viewerStars:person.outcomes[row.n].stars}]);
      const cache = new Map<string, ReturnType<typeof validatedFriendContextV2>>();
      for (const row of examples.slice(240)) {
        assert(!earlier.has(row.franchise));
        if (row.personal === null) continue;
        const key = [...row.genres].sort().join('/');
        const context = cache.get(key) ?? validatedFriendContextV2(pairs, row.id, 'rating', row.genres);
        cache.set(key, context);
        const {assistedScore} = compareFriendItemV2(row.personal, row.friendStars, context.gate);
        const delta = row.friendStars - 3;
        const naive = Math.round(.85*row.personal + .15*(50 + 50*delta/(delta < 0 ? 2.5 : 2)));
        const group = [person.viewer, medium, +arm.feedback].join('/');
        rows.push({id:group+'/'+row.id, group, cluster:row.franchise, stars:person.outcomes[row.n].stars,
          assisted:assistedScore !== null, local:context.scope === 'genres',
          scores:{v1:row.personal, candidate:assistedScore ?? row.personal, naive}});
      }
    }
    runs.push({medium:relation+'/'+person.viewer, split:'franchise', budget:'fixed', targets:rows});
  }
}
console.log(JSON.stringify({set:panel.set, runs}));
