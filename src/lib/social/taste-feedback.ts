import type { TasteFeature, TasteMedium } from './taste-profile';
import { narrower, traitsOf, type Statement, type Trait } from './taste-said';
import { ratingUtility } from './taste-selected-audience';
import type { TasteV2Features, TasteV2Observation } from './taste-v2';

const names = (items?: TasteFeature[]) => items?.map(item => item.name) ?? [];

/** Resolve aliases identically in fitting and prediction, even when provider ids differ. */
function keys(medium: TasteMedium, features: TasteV2Features) {
  const screen = medium === 'movie' || medium === 'show';
  const studios = screen ? [...names(features.studios), ...names(features.networks)]
    : medium === 'game' ? names(features.developers) : [];
  const by = screen ? [...names(features.creators), ...names(features.directors)]
    : medium === 'music' ? names(features.artists)
    : medium === 'book' || medium === 'comic' ? names(features.writers) : [];
  return traitsOf({genres:names(features.genres), tags:[...names(features.tags), ...names(features.themes)],
    studios:studios.slice(0, 6), by:by.slice(0, 4)});
}

type Sample = {family:string; base:number; target:number; traits:Trait[]};
type Estimate = {coefficient:number; standalone:number};
type Term = Estimate & {interactions:Partial<Record<Trait, Estimate>>};
export type StatementFit = Partial<Record<Trait,Term>>;

/** Fit a residual as a share of the whole scale. The declaration contributes
 * one observation (two when confirmed). At prediction time the coefficient
 * uses only the room left in its direction, so evidence near 0 or 100 saturates
 * smoothly and a positive preference can never pull a high prediction down. */
function fit(rows: readonly Sample[], positive: boolean, prior: number, weight = 1): Estimate {
  let error = 0;
  let preference = 0;
  for (const {target, base} of rows) {
    error += (target - base) / 100;
    // With no common provider ids there is no base prediction to correct.
    // Learn a separate preference around neutral on the same canonical terms.
    preference += (target - 50) / 50;
  }
  function estimate(total: number) {
    const slope = (prior * weight + total) / (weight + rows.length);
    return positive ? Math.max(0, slope) : Math.min(0, slope);
  }
  return {coefficient:estimate(error), standalone:estimate(preference)};
}

export function fitStatements(medium: TasteMedium, statements: readonly Statement[],
  rows: readonly TasteV2Observation[], predict: (row: TasteV2Observation) => number | null): StatementFit {
  const samples = new Map(statements.map(({trait}) => [trait, [] as Sample[]]));
  for (const row of rows) {
    const {work, features} = row;
    const traits = keys(medium, features);
    const matching = traits.filter(trait => samples.has(trait));
    if (!matching.length) continue;
    const base = predict(row) ?? 50;
    const family = row.family ?? features.franchises?.[0]?.id ?? work.id;
    const target = ratingUtility(work.rating!);
    for (const trait of matching) samples.get(trait)!.push({family, base, target, traits});
  }
  const model: StatementFit = {};
  for (const {trait, how, sure} of statements) {
    const rows = samples.get(trait)!;
    const groups = new Map<Trait, Sample[]>();
    for (const row of rows) for (const child of row.traits) {
      if (!narrower(child, trait)) continue;
      if (!groups.has(child)) groups.set(child, []);
      groups.get(child)!.push(row);
    }
    const interactions: Term['interactions'] = {};
    // Repeatedly watching a single maker does not identify the wider preference.
    // Otherwise all the ratings inform the main effect, even inside a subgroup.
    let broad = new Set(rows.map(row => row.family)).size >= 2;
    for (const [child, group] of groups) {
      if (new Set(group.map(row => row.family)).size < 2) continue;
      const direction = group.reduce((sum, row) => sum + row.target - 50, 0);
      if (direction * how >= 0) continue;
      if (group.length === rows.length) broad = false;
      // Contrary evidence can cancel a like. Only the group's own ratings
      // can supply a positive estimate inside a disliked category.
      interactions[child] = how > 0 ? {coefficient:0, standalone:0} : fit(group, true, 0);
    }
    const prior = how * (ratingUtility(4) - ratingUtility(3)) / 100;
    model[trait] = {...fit(broad ? rows : [], how > 0, prior, sure ? 2 : 1), interactions};
  }
  return model;
}

export function statementEffect(model: StatementFit, medium: TasteMedium, features: TasteV2Features, score: number | null) {
  const traits = keys(medium, features);
  const estimate = score === null ? 'standalone' : 'coefficient';
  const matches: {trait:Trait; effect:number}[] = [];
  for (const trait of traits) {
    const term = model[trait];
    if (!term) continue;
    const cells = traits.flatMap(key => term.interactions[key] ?? []);
    const effect = cells.length ? cells.reduce((sum, value) => sum + value[estimate], 0) / cells.length : term[estimate];
    matches.push({trait, effect});
  }
  if (!matches.length) return;
  // A specific preference takes precedence over a conflicting broad one.
  // Each remaining coefficient can only use a fraction of the room still left.
  let positive = 1;
  let negative = 1;
  for (const {trait, effect} of matches) {
    if (matches.some(other => other.effect * effect < 0 && narrower(other.trait, trait))) continue;
    if (effect > 0) positive *= 1 - effect;
    else negative *= 1 + effect;
  }
  return negative - positive;
}
