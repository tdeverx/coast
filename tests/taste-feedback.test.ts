import { measuredReasons } from '../src/lib/social/taste-reasons';
import { expect, test } from 'bun:test';
import { scorePersonalTaste, trainPersonalTaste, type PersonalTasteFeatures, type PersonalTasteObservation } from '../src/lib/social/taste-personal';
import { statementShare } from '../src/lib/social/taste-feedback';
import type { Statement } from '../src/lib/social/taste-said';

const named = (name: string) => [{id:'provider:' + name, name}];
const anime = (studio: string) => ({tags:named('Anime'), studios:named(studio)});
const drama = {genres:named('Drama')};
const hate: Statement = {trait:'tag:anime', name:'Anime', how:-2, sure:false};
function movie(id: string, rating: number | null, features: PersonalTasteFeatures): PersonalTasteObservation {
  return {work:{id, kind:'movie', medium:'movie', rating, implicit:0, explicit:0, consumed:false, chosen:false, repeated:false}, features};
}
const history = Array.from({length:16}, (_, i) => movie('m'+i, i%3 === 0 ? 3.5 : 5, drama));
const favourites = [5, 4.5, 5].map((stars,i) => movie('a'+i, stars, anime('Paper Moon')));

test('unprompted combinations can distinguish an exception from both of its parts', () => {
  for (const [genre, theme] of [['Romance', 'Queer'], ['Mystery', 'Tidal clock']]) {
    const pair = (inside: boolean, modifier: boolean) => ({
      genres:named(inside ? genre : 'Comedies'), tags:named(modifier ? theme : 'Other'),
    });
    const training = Array.from({length:40}, (_,i) =>
      movie('pair-' + i, i < 5 ? 5 : i < 25 ? 1.5 : 4, pair(i < 15, i < 5 || i >= 15 && i < 25)));
    const profile = trainPersonalTaste('movie', training);
    const hit = scorePersonalTaste(profile, pair(true, true));
    expect(hit.score!).toBeGreaterThanOrEqual(80);
    const reasons = measuredReasons({...hit, native:hit.score, rule:'personal'},[],new Map());
    expect(reasons[0].name).toContain(genre);
    expect(reasons[0].name).toContain(theme === 'Queer' ? 'Queer stories' : 'Other themes');
    expect(reasons[0].name).not.toContain('Tidal clock');
    expect(reasons[0].points).toBeGreaterThan(0);
    expect(scorePersonalTaste(profile, pair(true, false)).score!).toBeLessThan(50);
    expect(scorePersonalTaste(profile, pair(false, true)).score!).toBeLessThan(50);
    // Five entries from the same series are one observation for this purpose.
    for (const row of training.slice(0, 5)) row.family = 'same-story';
    const repeated = trainPersonalTaste('movie', training);
    expect(scorePersonalTaste(repeated, pair(true, true)).score!).toBeLessThan(hit.score!);
  }
});

test('a trained preference distinguishes a favourite studio from other anime without a statement overlay', () => {
  const model = trainPersonalTaste('movie', [...history, ...favourites], {statements:[hate]});
  const saved = JSON.parse(JSON.stringify(model));
  const trace = new Map();
  const fit = scorePersonalTaste(saved, anime('Paper Moon'), {trace});
  expect(fit.score!).toBeGreaterThanOrEqual(80);
  const reasons = measuredReasons({...fit, native:fit.baseline ?? fit.score, learned:fit.baseline, rule:'personal'},[
    {...hate, good:false, short:'You hate anime', line:'You said so yourself'},
  ],trace);
  expect(reasons.find(reason => reason.short === 'You hate anime')?.points ?? 0).toBe(0);
  // Here the history signal for Anime is larger than the pair's extra
  // lift, and the declaration itself was cancelled by the exception.
  expect(reasons[0]).toMatchObject({name:'Anime',good:true,source:'learned'});
  expect(reasons.find(reason => reason.name === 'Anime + Paper Moon')?.points).toBeGreaterThan(0);
  const independent = trainPersonalTaste('movie', [...history, ...favourites]);
  expect(scorePersonalTaste(saved, anime('Paper Moon')).score!).toBeLessThanOrEqual(
    scorePersonalTaste(independent, anime('Paper Moon')).score!);
  expect(scorePersonalTaste(saved, anime('Other')).score!).toBeLessThan(50);
  expect(scorePersonalTaste(saved, {themes:named('Japanese animation')}).score!).toBeLessThan(50);
  // A target readership alone says nothing about whether the work is animated.
  expect(scorePersonalTaste(saved, {themes:named('Shounen')}).score).toBeNull();
  expect(scorePersonalTaste(saved, {studios:named('Unseen')}).score).toBeNull();
  const alone = trainPersonalTaste('movie', [...history, ...favourites.slice(0,2)], {statements:[hate], excludeRoot:'a0'});
  expect(scorePersonalTaste(alone, anime('Paper Moon')).score!).toBeLessThan(50);
});

test('a trained hate or dislike cannot increase any score, even inside a favourite studio', () => {
  const rows = [...history, ...favourites];
  const studio: Statement = {trait:'studio:paper moon', name:'Paper Moon', how:1, sure:false};
  for (const statements of [[], [studio]]) {
    const prior = trainPersonalTaste('movie', rows, {statements});
    for (const how of [-1, -2] as const) {
      const model = trainPersonalTaste('movie', rows, {statements:[...statements, {...hate, how}]});
      for (const features of [anime('Paper Moon'), anime('Elsewhere'), {themes:named('Japanese animation')}]) {
        const before = scorePersonalTaste(prior, features).score ?? 50;
        expect(scorePersonalTaste(model, features).score!).toBeLessThanOrEqual(before);
      }
    }
  }
});

test('statements train per medium at twelve real ratings, including previously unseen traits', () => {
  const score = (ratings: PersonalTasteObservation[]) => scorePersonalTaste(
    trainPersonalTaste('movie', ratings, {statements:[hate]}), anime('Other')).score;
  const show = movie('show', 5, anime('Other'));
  show.work.medium = 'show';
  expect(score([...history.slice(0,11), show])).toBeNull();
  expect(score([...history.slice(0,11), {...history[11], statementEligible:false}])).toBeNull();
  expect(score(history.slice(0,12))!).toBeLessThan(50);
});

test('an explicit studio preference wins over a conflicting theme, and sequels cannot invent a studio exception', () => {
  const films = favourites.map(row => ({...row, features:{...row.features, franchises:named('One story')}}));
  const target = anime('Paper Moon');
  expect(scorePersonalTaste(trainPersonalTaste('movie', [...history, ...films], {statements:[hate]}), target).score!).toBeLessThan(50);
  const studio: Statement = {trait:'studio:paper moon', name:'Paper Moon', how:2, sure:false};
  const studioOnly = trainPersonalTaste('movie', history, {statements:[studio]});
  const both = trainPersonalTaste('movie', history, {statements:[hate, studio]});
  expect(scorePersonalTaste(both, target).score).toBe(scorePersonalTaste(studioOnly, target).score);
  expect(scorePersonalTaste(both, anime('Other')).score!).toBeLessThan(50);
});

test('overlapping preferences cannot erase the ratings that teach a broader trait', () => {
  const rated = history.map((row, i) => ({...row, features:{...drama, studios:named('Studio '+i%2)}}));
  const love: Statement = {trait:'genre:drama', name:'Drama', how:2, sure:false};
  const before = trainPersonalTaste('movie', rated);
  const after = trainPersonalTaste('movie', rated, {statements:[love]});
  const score = scorePersonalTaste(after, drama).score!;
  expect(score).toBeGreaterThanOrEqual(scorePersonalTaste(before, drama).score!);
  expect(score).toBeLessThan(100);
  expect(after.statements?.[love.trait]?.coefficient!).toBeLessThan(.6);
});

test('a familiar theme still carries its own evidence if a new provider uses a different id', () => {
  const films = history.map(row => ({...row, features:{tags:named('Anime')}}));
  const model = trainPersonalTaste('movie', films, {statements:[{...hate, how:1}]});
  const otherProvider = {themes:[{id:'another-provider:77', name:'Japanese animation'}]};
  expect(scorePersonalTaste(model, otherProvider, {baseline:true}).score).toBeNull();
  expect(scorePersonalTaste(model, otherProvider).score!).toBeGreaterThan(65);
  expect(scorePersonalTaste(model, {tags:named('Anime')}).score!).toBeGreaterThanOrEqual(
    scorePersonalTaste(model, {tags:named('Anime')}, {baseline:true}).score!);
});

test('learning a like or love cannot lower a calibrated match, including at a conflicting studio', () => {
  const rows = Array.from({length:80}, (_,i) =>
    movie('rated' + i, i % 4 ? 5 : 1, i % 4 ? drama : anime('Frost')));
  const base = trainPersonalTaste('movie', rows);
  for (const how of [1, 2] as const) {
    const model = trainPersonalTaste('movie', rows, {statements:[
      {...hate, how}, {trait:'genre:drama', name:'Drama', how, sure:false},
    ]});
    for (const features of [drama, anime('Frost'), anime('Another'), {...drama, ...anime('Frost')}]) {
      const before = scorePersonalTaste(base, features).score!;
      const after = scorePersonalTaste(model, features);
      expect(after.score!).toBeGreaterThanOrEqual(before);
      expect(after.baseline).toBe(before);
      expect(after.score).toBe(scorePersonalTaste(model, features, {details:false}).score!);
      expect(Math.round(after.base! + after.signals.reduce((sum, s) => sum + s.contribution, 0))).toBe(after.score!);
    }
  }
});

test('private title answers are ordered, leave no stars and cannot double count a pin or change a rated vote', () => {
  const scores = ([-2, -1, 1, 2] as const).map(answer => {
    const row = {...movie('answer', null, drama), answer};
    const model = trainPersonalTaste('movie', [row]);
    expect(model.ratings).toBe(0);
    expect(trainPersonalTaste('movie', [{...row,work:{...row.work,explicit:5}}])).toEqual(model);
    expect(trainPersonalTaste('movie', history.map(r => ({...r,answer,work:{...r.work,explicit:5}}))))
      .toEqual(trainPersonalTaste('movie', history));
    return scorePersonalTaste(model,drama).score!;
  });
  expect(scores[0]).toBeLessThan(scores[1]);
  expect(scores[1]).toBeLessThan(50);
  expect(scores[2]).toBeGreaterThan(50);
  expect(scores[3]).toBeGreaterThan(scores[2]);
});

test('a refusal is a weak training label, never another rating or an explanation for its own fold', () => {
  const refused = {...movie('pass', null, drama), refused:true};
  const plain = trainPersonalTaste('movie', history);
  const weak = trainPersonalTaste('movie', [...history, refused]);
  expect(weak.ratings).toBe(plain.ratings);
  expect(weak.ordinal).not.toEqual(plain.ordinal);
  expect(scorePersonalTaste(weak, drama).score!).toBeLessThanOrEqual(scorePersonalTaste(plain, drama).score!);
  expect(trainPersonalTaste('movie', [...history, refused, refused])).toEqual(weak);
  expect(trainPersonalTaste('movie', [...history, refused], {excludeRoot:'pass'})).toEqual(plain);
  expect(trainPersonalTaste('movie', history.map(row => ({...row, refused:true})))).toEqual(plain);
});

test('an answer fades with the ratings instead of losing its weight at the first fit', () => {
  const shares = [12, 13, 20, 50, 500].map(statementShare);
  expect(shares).toEqual([...shares].sort((a, b) => b - a));
  expect(shares[0]).toBe(.5);
  expect(shares.at(-1)!).toBeLessThan(.02);
  // Ratings that agree with the scale say nothing against the answer, so only its own pull is left.
  const strength = (how: Statement['how'], count: number) => {
    const rows = Array.from({length:count}, (_, i) => movie('n' + i, [3,4,5][i % 3], i % 2 ? drama : anime('Studio ' + i)));
    const model = trainPersonalTaste('movie', rows, {statements:[{...hate, how}]});
    return model.statements!['tag:anime']!.coefficient * Math.sign(how);
  };
  for (const how of [-2, -1, 1, 2] as const) {
    expect(strength(how, 12)).toBeGreaterThan(strength(how, 60));
    expect(strength(how, 60)).toBeGreaterThan(0);
    expect(strength(how, 12)).toBeLessThan(1);
  }
  expect(strength(2, 12)).toBeGreaterThan(strength(1, 12));
  expect(strength(-2, 12)).toBeGreaterThan(strength(-1, 12));
});
