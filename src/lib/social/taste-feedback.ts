import type { TasteFeature, TasteMedium } from './taste-profile';
import { distinctStatements, narrower, statementRatingMinimum, traitsOf, type Statement, type Trait } from './taste-said';
import { fitPatterns, type TastePatterns } from './taste-patterns';
import { majorRole, screenRoles } from './taste-people';
import { pageTopic } from '../topics';
import { ratingUtility } from './taste-selected-audience';
import type { TasteV2Features, TasteV2Observation } from './taste-v2';

const names = (items?: TasteFeature[]) => items?.map(item => item.name) ?? [];

/** Resolve aliases identically in fitting and prediction, even when provider ids differ. */
export function feedbackTraits(medium: TasteMedium, features: TasteV2Features, roles = screenRoles(features)) {
  const screen = medium === 'movie' || medium === 'show';
  const studios = screen ? [...names(features.studios), ...names(features.networks)]
    : medium === 'game' ? names(features.developers) : [];
  const by = medium === 'music' ? names(features.artists)
    : medium === 'book' || medium === 'comic' ? names(features.writers) : [];
  // The worker already split provider buckets. A joined name left here was typed by hand.
  const traits = traitsOf({manual:true, genres:names(features.genres), tags:[...names(features.tags), ...names(features.themes)],
    studios:studios.slice(0, 6), by:by.slice(0, 4)});
  if (screen) traits.push(...roles.keys());
  return traits;
}

type Sample = {family:string; base:number; target:number; traits:Trait[]};
type Estimate = {coefficient:number; standalone:number};
type Term = Estimate & {exceptions:string[]};
export type StatementFit = Partial<Record<Trait,Term>>;

const familyOf = (row: TasteV2Observation) => row.family ?? row.features.franchises?.[0]?.id ?? row.work.id;

export function patternTraits(medium: TasteMedium, features: TasteV2Features, predicting = false) {
  const roles = screenRoles(features);
  const traits = feedbackTraits(medium, features, roles);
  const terms = new Set<string>(predicting ? traits.filter(t => majorRole(roles, t)) : traits);
  for (const label of [...names(features.tags), ...names(features.themes)]) {
    const word = label.trim().toLowerCase();
    if (word && !pageTopic(word) && !terms.has('genre:' + word)) terms.add('tag:' + word);
  }
  return [...terms];
}

export function fitPreferences(medium: TasteMedium, rated: readonly TasteV2Observation[]) {
  return fitPatterns(rated.map(row => ({id:familyOf(row), stars:row.work.rating!, traits:patternTraits(medium, row.features)})));
}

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

/** An answer keeps a direct pull next to what the ratings make of it. Half of it is
 * left at the first fit, then less with every rating, so the twelfth rating
 * cannot make an answer count for much less overnight. */
export const statementShare = (ratings: number) => Math.min(.5, statementRatingMinimum / 2 / Math.max(1, ratings));

export function fitStatements(medium: TasteMedium, statements: readonly Statement[],
  rows: readonly TasteV2Observation[], predict: (row: TasteV2Observation) => number | null, patterns?: TastePatterns): StatementFit {
  statements = distinctStatements(statements);
  const samples = new Map(statements.map(({trait}) => [trait, [] as Sample[]]));
  for (const row of rows) {
    const {work, features} = row;
    const traits = feedbackTraits(medium, features);
    const matching = traits.filter(trait => samples.has(trait));
    if (!matching.length) continue;
    const base = predict(row) ?? 50;
    const family = familyOf(row);
    const target = ratingUtility(work.rating!);
    for (const trait of matching) samples.get(trait)!.push({family, base, target, traits});
  }
  const model: StatementFit = {};
  for (const {trait, how, sure} of statements) {
    const matching = samples.get(trait)!;
    const groups = new Map<Trait, Sample[]>();
    for (const row of matching) for (const child of row.traits) {
      if (!narrower(child, trait) && !patterns?.[trait]?.[child]) continue;
      if (!groups.has(child)) groups.set(child, []);
      groups.get(child)!.push(row);
    }
    const exceptions = new Set<string>(how < 0 ? Object.keys(patterns?.[trait] ?? {}) : []);
    // Repeatedly watching a single maker does not identify the wider preference.
    // Otherwise all the ratings inform the main effect, even inside a subgroup.
    let broad = new Set(matching.map(row => row.family)).size >= 2;
    for (const [child, group] of groups) {
      if (new Set(group.map(row => row.family)).size < 2) continue;
      const direction = group.reduce((sum, row) => sum + row.target - 50, 0);
      if (direction * how >= 0) continue;
      if (group.length === matching.length) broad = false;
      // A narrower exception can cancel a statement, never reverse it.
      exceptions.add(child);
    }
    const prior = how * (ratingUtility(4) - ratingUtility(3)) / 100;
    const fitted = fit(broad ? matching : [], how > 0, prior, sure ? 2 : 1);
    // Both use a share of the room left, so together they never pass the end of the scale.
    const pull = prior * statementShare(rows.length);
    const together = (coefficient: number) => coefficient + pull * (1 - Math.abs(coefficient));
    model[trait] = {coefficient:together(fitted.coefficient), standalone:together(fitted.standalone), exceptions:[...exceptions]};
  }
  return model;
}

export function statementEffect(model: StatementFit, medium: TasteMedium, features: TasteV2Features, score: number | null,
  context?: readonly string[], trace?:Map<Trait,number>) {
  const roles = screenRoles(features);
  const traits = feedbackTraits(medium, features, roles);
  const estimate = score === null ? 'standalone' : 'coefficient';
  const matches: {trait:Trait; effect:number}[] = [];
  for (const trait of traits) {
    const term = model[trait];
    if (!term) continue;
    const exception = term.exceptions.some(key => (context ?? traits).includes(key) && majorRole(roles, key as Trait));
    const effect = exception ? 0 : term[estimate] * (roles.get(trait) ?? 1);
    matches.push({trait, effect});
  }
  if (!matches.length) return;
  // A specific preference takes precedence over a conflicting broad one.
  // Each remaining coefficient can only use a fraction of the room still left.
  let positive = 1;
  let negative = 1;
  for (const {trait, effect} of matches) {
    if (matches.some(other => other.effect * effect < 0 && majorRole(roles, other.trait) && narrower(other.trait, trait))) continue;
    const before = negative - positive;
    if (effect > 0) positive *= 1 - effect;
    else negative *= 1 + effect;
    trace?.set(trait,negative - positive - before);
  }
  return negative - positive;
}
