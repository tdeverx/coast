import { expect, test } from 'bun:test';
import { fitWithTitleAnswers, withoutTitleAnswer } from '../src/lib/social/taste-v2';
import { measuredReasons } from '../src/lib/social/taste-reasons';
import { feedbackTraits } from '../src/lib/social/taste-feedback';
import { personKey, screenRoles } from '../src/lib/social/taste-people';
import { preparePersonalCatalogue, scorePersonalTaste, trainPersonalTaste, type PersonalTasteFeatures, type PersonalTasteObservation } from '../src/lib/social/taste-personal';
import { tasteOf, type Said, type Statement, type Trait } from '../src/lib/social/taste-said';

const actor = {id:'tmdb:126', name:'Blue Fern'};
const person = personKey(126);
const genre: Trait = 'genre:drama';
const drama = {genres:[{id:'drama', name:'Drama'}]};
const tell = (trait: Trait, how: Said): Statement => ({trait, name:trait === person ? actor.name : 'Drama', how, sure:false});
function seen(n: number, features: PersonalTasteFeatures, rating: number, medium: 'movie'|'show' = 'movie'): PersonalTasteObservation {
  return {features, work:{id:'story-' + n, kind:medium, medium, rating,
    implicit:0, explicit:0, consumed:false, chosen:false, repeated:false}};
}

const lead = {cast:[{...actor, order:0}]};
const cameo = {cast:[{...actor, order:125}]};
const missing = {cast:[actor]};
const recurring = {cast:[{...actor, episodes:40, totalEpisodes:40}]};
const guest = {cast:[{...actor, episodes:1, totalEpisodes:40}]};
function work(features: PersonalTasteFeatures) {
  return {id:'unseen', traits:feedbackTraits('movie', features), roles:screenRoles(features)};
}

test('one answer per ID across acting, creating and directing, including two people with one name', () => {
  const both = {...cameo, directors:[actor], creators:[actor]};
  expect(work(both).traits).toEqual([person]);
  expect(work(both).roles.get(person)).toBe(1);
  const opinion = tasteOf([tell(person, 2)], [], () => actor.name);
  expect(opinion.matchOf(work(both), null)).toEqual(opinion.matchOf(work(lead), null));
  expect(opinion.matchOf(work({cast:[{...actor, id:'tmdb:127', order:0}]}), null).score).toBeNull();
});

test('only a substantial part can hide a title or make an exception to a genre', () => {
  for (const [feature, large] of [[lead, true], [recurring, true], [cameo, false], [guest, false], [missing, false]] as const) {
    const target = work({...feature, ...drama});
    const positive = tasteOf([tell(genre, -2), tell(person, 2)], [], String);
    const negative = tasteOf([tell(genre, 2), tell(person, -2)], [], String);
    for (const trained of [false, true]) {
      expect(positive.matchOf(target, 50, undefined, trained).hidden).toBe(!large);
      expect(negative.matchOf(target, 50, undefined, trained).hidden).toBe(large);
    }
    expect(positive.matchOf(target, null).score! > 50).toBe(large);
    expect(negative.matchOf(target, null).score! < 50).toBe(large);
  }
});

test('each standalone title answer is left out of its own prediction and keeps every other opinion', () => {
  for (const count of [0, 5, 11, 12, 100]) {
    const history = Array.from({length:count}, (_, i) =>
      seen(i, i%3 ? drama : (i ? {genres:[{id:'other',name:'Other'}]} : lead), i%5+1));
    const target = {...drama,...lead,franchises:[{id:'light', name:'Light'}]};
    const answer = (id:number, how:Said) => {
      const row = seen(id,target,0);
      row.work.rating = null;
      row.answer = how;
      return row;
    };
    const fit = (votes:PersonalTasteObservation[]) => fitWithTitleAnswers('movie',history,votes,
      {statements:[tell(genre,1)]},true).model;
    for (const others of [[], [answer(200,-1),answer(201,2)]]) {
      const before = scorePersonalTaste(fit(others),target);
      for (const how of [-2,-1,1,2] as const) {
        const model = fit([...others,answer(202,how)]);
        const held = withoutTitleAnswer(model,'story-202');
        const after = scorePersonalTaste(held,target);
        expect({score:after.score,confidence:after.confidence}).toEqual({score:before.score,confidence:before.confidence});
        expect(withoutTitleAnswer(model,'other')).toBe(model);
      }
    }
  }
});

test('an answer respects direction, strength and role size throughout cold and trained matching', () => {
  for (const count of [0, 5, 12, 100]) {
    const history = Array.from({length:count}, (_, i) => seen(i, i%2 ? drama : {genres:[{id:'other',name:'Other'}]}, i%5+1));
    const predict = (statements: Statement[]) => {
      const profile = trainPersonalTaste('movie', history, {statements});
      const taste = tasteOf(statements, [], String);
      return (features: PersonalTasteFeatures) => {
        const base = scorePersonalTaste(profile, features).score;
        return taste.matchOf(work(features), base, undefined, !!profile.statements).score ?? 50;
      };
    };
    for (const background of [[], [tell(genre, -2)], [tell(genre, 2)]]) {
      const [hate, dislike, like, love] = ([-2,-1,1,2] as const).map(how => predict([...background, tell(person, how)]));
      const neutral = predict(background);
      for (const feature of [lead, cameo, missing, guest, recurring, {}]) {
        for (const target of [feature, {...drama, ...feature}]) {
          expect(love(target)).toBeGreaterThanOrEqual(like(target));
          expect(like(target)).toBeGreaterThanOrEqual(neutral(target));
          expect(hate(target)).toBeLessThanOrEqual(dislike(target));
          expect(dislike(target)).toBeLessThanOrEqual(neutral(target));
        }
      }
      expect(love(lead)).toBeGreaterThan(like(lead));
      expect(love(lead)).toBeGreaterThan(love(cameo));
      expect(love(cameo)).toBeGreaterThan(50);
      expect(love(missing)).toBe(love(cameo));
      expect(hate(lead)).toBeLessThan(dislike(lead));
      expect(hate(lead)).toBeLessThan(hate(cameo));
      expect(hate(cameo)).toBeLessThan(50);
      expect(hate(missing)).toBe(hate(cameo));
    }
  }
});

test('a loved lead keeps their influence in a cast of 10 or 120 known people', () => {
  const players = Array.from({length:119}, (_, i) => ({id:'tmdb:' + (500 + i), name:'Guest ' + i, episodes:1, totalEpisodes:40}));
  const love = [tell(person, 2)];
  const taste = tasteOf(love, [], String);
  for (const size of [8, 24]) {
    const history = Array.from({length:size}, (_, i) =>
      i % 2 ? seen(i, recurring, 5, 'show') : seen(i, {...drama, cast:players}, 3, 'show'));
    const profile = trainPersonalTaste('show', history, {statements:love});
    const score = (n:number) => {
      const features = {...drama, cast:[...recurring.cast,...players.slice(0,n-1)]};
      const base = scorePersonalTaste(profile, features);
      const final = taste.matchOf(work(features), base.score, undefined, !!profile.statements);
      const impact = base.signals.find(s => s.id === actor.id)?.contribution;
      return {score:final.score!, impact:impact!};
    };
    const solo = score(1), small = score(10), large = score(120);
    expect(large.impact).toBeGreaterThan(0);
    expect(Math.abs(small.score-large.score)).toBeLessThanOrEqual(2);
    expect(Math.abs(small.impact-large.impact)).toBeLessThanOrEqual(2);
    expect(large.impact).toBeGreaterThan(solo.impact * .7);
  }
});

test('a catalogue still counts cast coverage while retaining only relevant frequencies', () => {
  const titles = [lead, {cast:[...lead.cast,{...actor,id:'tmdb:888'}]}, {cast:[{...actor,id:'tmdb:777'}]}, drama];
  const full = preparePersonalCatalogue('movie',titles);
  const partial = preparePersonalCatalogue('movie',titles,new Set([actor.id]));
  expect(partial.known).toEqual(full.known);
  expect(partial.known.cast).toBe(3);
  expect(partial.counts).toEqual({[JSON.stringify(['cast',actor.id])]:2,[JSON.stringify(['genres','drama'])]:1});
});

test('the mature fit still joins an episode credit with a different show', () => {
  const history = Array.from({length:12}, (_, i) => seen(i, i ? drama : guest, 5, 'show'));
  history[1].credits = [{features:recurring,rating:5}];
  const trained = trainPersonalTaste('show',history);
  expect(trained.affinities.find(t => t.dimension === 'cast')).toMatchObject({id:actor.id,works:2});
  expect(scorePersonalTaste(trained,recurring).score!).toBeGreaterThan(50);
  expect(trainPersonalTaste('show',history.slice(0,1)).affinities.some(t => t.id === actor.id)).toBe(true);
});

test('late credits can teach a preference for leads without making a cameo decisive', () => {
  for (const stars of [1, 5]) {
    const history = Array.from({length:12}, (_, i) => seen(i, {cast:[
      ...Array.from({length:125}, (_, j) => ({id:'tmdb:' + (1000 + i*200 + j), name:'Other ' + j, order:j})),
      ...cameo.cast,
    ]}, stars));
    const profile = trainPersonalTaste('movie', history);
    expect(profile.affinities.filter(t => t.dimension === 'cast').map(t => t.id)).toEqual([actor.id]);
    const full = scorePersonalTaste(profile, lead);
    const small = scorePersonalTaste(profile, cameo);
    const reasons = measuredReasons({...full,native:full.score,rule:'personal'},[],new Map());
    expect(reasons[0]).toMatchObject({trait:person,short:actor.name,good:stars === 5});
    const sign = Math.sign(stars-3);
    expect(sign * (full.score! - 50)).toBeGreaterThan(sign * (small.score! - 50));
    expect(sign * (small.score! - 50)).toBeGreaterThan(0);
    expect(full.confidence).toBeGreaterThan(small.confidence);
    expect(scorePersonalTaste(profile, missing).score).toEqual(small.score);
  }
});
