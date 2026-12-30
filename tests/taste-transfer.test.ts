import { expect, test } from 'bun:test';
import { sharedTopics, sharedEstimate } from '../src/lib/social/taste-transfer';
import type { TasteV2Observation } from '../src/lib/social/taste-v2';

function history(medium:'movie'|'show'|'book', uniform=false): TasteV2Observation[] {
  return Array.from({length:16}, (_, i) => {
    const name = i<4 ? (medium === 'movie' ? 'SciFi' : 'Science Fiction') : 'Mystery';
    return {work:{id:medium+i, kind:medium, medium, rating:uniform || i < 4 ? 5 : 2,
      chosen:true, consumed:true, repeated:false, implicit:3, explicit:0}, features:{genres:[{id:name, name}]}};
  });
}

const subject = {tags:[{id:'provider:book', name:'sci-fi'}]};

test('strong evidence from two media can introduce a third without transferring a dislike', () => {
  const fit = sharedTopics();
  fit.absorb('movie', history('movie'));
  expect(fit.result()).toBeUndefined();
  fit.absorb('show', history('show'));
  const model = fit.result()!;
  const estimate = sharedEstimate(model, subject)!;
  expect(estimate.score).toBeGreaterThan(50);
  expect(estimate.score).toBeLessThan(80);
  expect(estimate.confidence).toBeLessThan(50);
  expect(sharedEstimate(model, {...subject, genres:subject.tags})).toEqual(estimate);
  expect(sharedEstimate(model, {tags:[{id:'weak',name:'Mystery'}]})).toBeUndefined();
  const contrary = history('book');
  for (const row of contrary) row.work.rating = 1;
  fit.absorb('book', contrary);
  expect(fit.result()).toBeUndefined();
});

test('same-family repeats, withheld ratings, weak imports and uniformly high ratings cannot establish transfer', () => {
  for (const edit of ['repeats','restricted','unreliable','uniform','unrated']) {
    const source = history('movie', edit==='uniform');
    for (const row of source.slice(0,4)) {
      if (edit==='repeats') row.family='one-series';
      if (edit==='restricted') row.statementEligible=false;
      if (edit==='unreliable') row.work.ratingReliability=.5;
      if (edit==='unrated') row.work.rating=null;
    }
    const fit = sharedTopics();
    fit.absorb('movie', source);
    fit.absorb('show', history('show'));
    expect(fit.result()).toBeUndefined();
  }
});
