import { featureLabel, featureTopic } from '../topics';
import { isPerson } from './taste-people';
import { selectedRuleLabels, type SelectedRule } from './taste-selected';
import { traitsOf, wordOf, type Ratings, type Reason, type Trait } from './taste-said';
import type { TasteV2Signal } from './taste-v2';

export type MatchReason = Omit<Reason,'trait'> & {
  /** A combination or an adjustment has no answer of its own. */
  trait?:Trait;
  key?:string;
  points?:number;
  source?:'learned'|'said'|'both';
  /** What they gave everything else that has it. */
  ratings?:Ratings;
  /** How much of what has it they saw, read, played or heard, how often to the end or again, and how often they gave up. */
  seen?:{many:number; done:number; again:number; left:number};
  /** What it is, where it is no single thing: two together, how they usually choose, or a comparison with the titles most like it. */
  as?:'pair'|'habit'|'likeness'|'details';
  /** They made it, and are not only in it. */
  made?:boolean;
  /** It adds up things that have no name of their own. It counts, but says nothing to anyone. */
  minor?:boolean;
  /** What they said of it, where what they did counts for more. */
  told?:Reason['how'];
  /** What they said does not hold for this one, because of something narrower. */
  but?:{trait:Trait; name:string};
};
export type Because = {from:Trait; trait:Trait; name:string};

/** What someone does with it, and what one of it is called. Music is records and artists, so it has no word for one. */
export const mediumWords:Partial<Record<string,{did:string; one:string}>> = {
  movie:{did:'watched',one:'movie'}, show:{did:'watched',one:'show'}, book:{did:'read',one:'book'},
  comic:{did:'read',one:'comic'}, game:{did:'played',one:'game'}, music:{did:'played',one:'title'},
};
export const starsSay = (stars:number) => stars.toFixed(1).replace('.0','');
const saysRated = ({many,stars}:Ratings) => many === 1 ? `1 rated ${starsSay(stars)}` : `${many} rated ${starsSay(stars)} on average`;
/** The evidence on one line: how much of it, what they gave it, and what they liked most of it. */
function evidence({seen,ratings,good}:MatchReason, medium:string) {
  return [seen?.many && `${seen.many} ${mediumWords[medium]?.did ?? 'played'}`, good && seen?.again && `${seen.again} more than once`,
    !good && seen?.left && `${seen.left} dropped`, ratings && saysRated(ratings),
    ratings && ratings.many > 1 && (good ? `Highest: ${ratings.best.title}` : `Lowest: ${ratings.worst.title}`)].filter(Boolean).join(' · ');
}
/** Their stars say the same as the number does. An average under what they usually give is no praise. */
export const agrees = ({good,ratings}:Pick<MatchReason,'good'|'ratings'>) => !!ratings
  && (good ? ratings.stars >= 3.5 && ratings.stars >= ratings.usual - .05 : ratings.stars < 3 || ratings.stars < ratings.usual - .05);
/** The few words that fit under a card. */
export function cardReason(reason?:MatchReason) {
  if (!reason) return;
  const {trait,name,how,ratings,short} = reason;
  return trait && !how && ratings && agrees(reason) ? `You rate ${wordOf(trait,name)} ${starsSay(ratings.stars)}` : short;
}

const makers = new Set<string>(['directors','creators','writers','studios','networks','artists','developers']);
type Match = {
  score:number | null;
  native:number | null;
  pending?:boolean;
  learned?:number | null;
  rule:SelectedRule | null;
  signals:TasteV2Signal[];
};

function target({dimension,id,name,groupExample}:TasteV2Signal):Trait | undefined {
  if (groupExample) return;
  if (dimension === 'cast' || dimension === 'creators' || dimension === 'directors') {
    const key = id.replace(/^tmdb:/,'person:');
    if (isPerson(key)) return key;
    return;
  }
  if (dimension === 'genres' || dimension === 'themes' || dimension === 'tags') return featureTopic(dimension, name)?.trait;
  const traits = dimension === 'studios' || dimension === 'networks' || dimension === 'developers' ? traitsOf({studios:[name]})
    : dimension === 'artists' ? traitsOf({by:[name]}) : [];
  if (traits.length === 1) return traits[0];
}

/** The same signed movements supply the card, About and the detailed sum.
 * Only identities with one real answer get a correction menu. */
export function measuredReasons(match:Match, stated:readonly Reason[], pulls:ReadonlyMap<Trait,number>, pattern?:string,
  {medium='movie',ratings,exception}:{medium?:string; ratings?:(trait:Trait)=>Ratings|undefined; exception?:Because} = {}) {
  if (match.score === null) return [];
  const reasons = new Map<string,MatchReason>();
  function add(key:string, name:string, points:number, line:string, trait?:Trait, more:Partial<MatchReason> = {}) {
    const old = reasons.get(key);
    const total = points + (old?.points ?? 0);
    reasons.set(key,{key,trait,name,short:name.replace(/^Other themes$/,'Smaller themes').replace('Other themes','a smaller theme'),good:total>0,points:total,line,source:'learned',...more});
  }
  for (const signal of match.signals) {
    if (!signal.contribution) continue;
    const trait = target(signal);
    const name = signal.groupExample ? signal.name.split(' · ')[0] + ' overall' : featureLabel(signal);
    const hidden = !signal.groupExample && (signal.dimension === 'themes' || signal.dimension === 'tags');
    const key = trait ?? (hidden ? 'other-themes' : signal.dimension + ':' + signal.id);
    const pair = signal.dimension === 'combination', habit = signal.id === 'viewing-pattern', minor = !trait && hidden;
    const line = signal.groupExample ? 'Strongest example: ' + signal.groupExample
      : minor ? 'Smaller things it has in common with what you know'
      : pair && !habit ? 'How these fit together'
      : signal.works + (signal.works === 1 ? ' title' : ' titles') + ' · ' + signal.rated + ' rated';
    // Two spellings of one thing are counted by the one that saw more of it, never twice.
    const had = reasons.get(key)?.seen, seen = {many:signal.watched, done:signal.completed, again:signal.returns, left:signal.drops};
    add(key,name,signal.contribution,line,trait,{
      ...(minor && {minor}), ...(pair && {as:habit ? 'habit' as const : 'pair' as const, minor:!habit && name.split(' + ').includes('Other themes')}),
      ...(trait && {made:makers.has(signal.dimension), seen:had && had.many > seen.many ? had : seen, ratings:ratings?.(trait)}),
    });
  }
  const before = match.learned === undefined ? match.score : match.learned ?? 50;
  if (pattern) add('pattern',pattern,before - 50,'You rated this combination highly',undefined,{as:'pair'});
  if (match.rule && match.rule !== 'personal' && match.native !== null && before !== match.native) {
    const details = match.rule === 'details';
    add('adjustment',selectedRuleLabels[match.rule],before - match.native,details ? 'Its details and how they go together, next to everything you rated' : 'Adjustment from similar titles',undefined,{as:details ? 'details' : 'likeness'});
  }

  // A fit is a fraction of the room left. A new viewer's pulls are in
  // raw points. Allocate only their actual, displayed change after the
  // scale, rounding and any limit at the top or bottom of the range.
  const total = [...pulls.values()].reduce((sum, n) => sum + n,0);
  const changeInScore = match.score - before;
  for (const reason of stated) {
    if (!reason.how) continue;
    const {trait} = reason;
    const told = {ratings:ratings?.(trait), ...(exception?.from === trait && {but:{trait:exception.trait, name:exception.name}})};
    const learned = reasons.get(trait);
    const change = total ? (pulls.get(trait) ?? 0) / total * changeInScore : 0;
    const points = change + (learned?.points ?? 0);
    if (learned && Math.abs(change) <= Math.abs(learned.points!)) {
      reasons.set(trait,{...learned,...told,told:reason.how,points,good:points>0,source:change ? 'both' : 'learned'});
    } else {
      reasons.set(trait,{...reason,...told,seen:learned?.seen,key:trait,points,source:learned ? 'both' : 'said',
        line:change ? reason.line : match.pending ? 'Updating your match…' : 'No change to this match'});
    }
  }
  // Written last, once it is known on which side each of them stands.
  for (const reason of reasons.values()) {
    if (!reason.trait) continue;
    if (!reason.how) reason.line = evidence(reason,medium) || reason.line;
    else if (reason.ratings) reason.line += ' · ' + saysRated(reason.ratings);
  }
  return [...reasons.values()].sort((a,b) => Math.abs(b.points!) - Math.abs(a.points!));
}
