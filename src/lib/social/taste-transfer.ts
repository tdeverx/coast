import { pageTopic, pageTopics, topicOf } from '../topics';
import { fromStars } from './taste-v2-ordinal';
import type { TasteMedium } from './taste-profile';
import type { TasteV2Features, TasteV2Observation } from './taste-v2';

type Evidence = {mass:number; sum:number; qualifies:boolean};
export type SharedTopics = Record<string, {mass:number; lift:number}>;

function topics(features: TasteV2Features) {
  const genres = features.genres?.map(t => t.name);
  const tags = [...features.tags ?? [], ...features.themes ?? []].map(t => t.name);
  const keys = new Set<string>();
  for (const topic of pageTopics({genres, tags, manual:true})) {
    if (!topic.unsure && topicOf.has(topic.trait)) keys.add(topic.trait);
  }
  for (const raw of [...genres ?? [], ...tags]) {
    const text = raw.trim().toLowerCase();
    if (text && text.length <= 120 && !pageTopic(text)) keys.add('exact:' + text);
  }
  return keys;
}

/** Collect only the viewer's own eligible, fully weighted ratings. A family has
 * one mean and one vote per subject, even if several entries carry that label. */
export function sharedTopics() {
  const seen = new Map<string, Map<TasteMedium, Evidence>>();
  function absorb(medium: TasteMedium, rows: readonly TasteV2Observation[]) {
    const families = new Map<string,{total:number; count:number; keys:Set<string>}>();
    for (const {work, family = work.id, features, statementEligible} of rows) {
      if (work.rating === null || (work.ratingReliability ?? 1) < 1 || statementEligible === false) continue;
      const group = families.get(family) ?? {total:0, count:0, keys:new Set<string>()};
      group.total += work.rating;
      group.count++;
      for (const key of topics(features)) group.keys.add(key);
      families.set(family, group);
    }
    const groups = new Map<string,number[]>();
    let likes = 0;
    for (const {total, count, keys} of families.values()) {
      const stars = total / count;
      if (stars >= 4) likes++;
      for (const key of keys) {
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(stars);
      }
    }
    for (const [key, ratings] of groups) {
      let sum = 0, mass = 0, liked = 0;
      for (const stars of ratings) {
        const vote = fromStars(stars);
        const weight = .55 + .45 * Math.abs(vote);
        sum += weight * vote;
        mass += weight;
        if (stars >= 4) liked++;
      }
      // A high average is easy for someone who rates only their favourites.
      // Screen for an excess of likes relative to their own rate in this medium.
      const usual = likes / families.size;
      const expected = ratings.length * usual;
      const spread = Math.sqrt(expected * (1 - usual));
      const qualifies = liked >= 2 && liked > expected + 1.96 * spread;
      if (!seen.has(key)) seen.set(key, new Map());
      seen.get(key)!.set(medium, {mass, sum, qualifies});
    }
  }
  function result() {
    const learned: SharedTopics = {};
    for (const [key, sources] of seen) {
      const votes = [...sources.values()];
      if (votes.some(t => t.sum < 0) || votes.filter(t => t.qualifies && t.sum > 0).length < 2) continue;
      const mass = votes.reduce((s, t) => s + t.mass, 0);
      const net = votes.reduce((s, t) => s + t.sum, 0);
      learned[key] = {mass, lift:25 * net / (3 + mass)};
    }
    if (Object.keys(learned).length) return learned;
  }
  return {absorb, result};
}

/** A medium with no history can borrow a positive hint, with half the
 * usual range and confidence. Overlapping terms cannot add confidence. */
export function sharedEstimate(learned: SharedTopics, features: TasteV2Features) {
  let mass = 0, total = 0, strongest = 0;
  for (const key of topics(features)) {
    const value = learned[key];
    if (!value) continue;
    total += value.mass * value.lift;
    mass += value.mass;
    strongest = Math.max(strongest, value.mass);
  }
  if (!mass) return;
  const score = Math.round(50 + total / mass);
  if (score > 50) return {score, confidence:Math.round(50 * strongest / (strongest + 3))};
}
