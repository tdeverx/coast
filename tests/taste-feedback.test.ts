import { expect, test } from 'bun:test';
import { scorePersonalTaste, trainPersonalTaste, type PersonalTasteFeatures, type PersonalTasteObservation } from '../src/lib/social/taste-personal';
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

test('a trained preference distinguishes a favourite studio from other anime without a statement overlay', () => {
  const model = trainPersonalTaste('movie', [...history, ...favourites], {statements:[hate]});
  const saved = JSON.parse(JSON.stringify(model));
  expect(scorePersonalTaste(saved, anime('Paper Moon')).score!).toBeGreaterThanOrEqual(80);
  expect(scorePersonalTaste(saved, anime('Other')).score!).toBeLessThan(50);
  expect(scorePersonalTaste(saved, {themes:named('Shounen')}).score!).toBeLessThan(50);
  expect(scorePersonalTaste(saved, {studios:named('Unseen')}).score).toBeNull();
  const alone = trainPersonalTaste('movie', [...history, ...favourites.slice(0,2)], {statements:[hate], excludeRoot:'a0'});
  expect(scorePersonalTaste(alone, anime('Paper Moon')).score!).toBeLessThan(50);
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
  const otherProvider = {themes:[{id:'another-provider:77', name:'Shounen'}]};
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
