import { featureLabel, featureTopic } from '../topics';
import { isPerson } from './taste-people';
import { selectedRuleLabels, type SelectedRule } from './taste-selected';
import { traitsOf, type Reason, type Trait } from './taste-said';
import type { TasteV2Signal } from './taste-v2';

export type MatchReason = Omit<Reason,'trait'> & {
  /** A combination or an adjustment has no answer of its own. */
  trait?:Trait;
  key?:string;
  points?:number;
  source?:'learned'|'said'|'both';
};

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
export function measuredReasons(match:Match, stated:readonly Reason[], pulls:ReadonlyMap<Trait,number>, pattern?:string) {
  if (match.score === null) return [];
  const reasons = new Map<string,MatchReason>();
  function add(key:string, name:string, points:number, line:string, trait?:Trait) {
    const old = reasons.get(key);
    const total = points + (old?.points ?? 0);
    reasons.set(key,{key,trait,name,short:name,good:total>0,points:total,line,source:'learned'});
  }
  for (const signal of match.signals) {
    if (!signal.contribution) continue;
    const trait = target(signal);
    const name = signal.groupExample ? signal.name.split(' · ')[0] + ' overall' : featureLabel(signal);
    const hidden = !signal.groupExample && (signal.dimension === 'themes' || signal.dimension === 'tags');
    const key = trait ?? (hidden ? 'other-themes' : signal.dimension + ':' + signal.id);
    const line = signal.groupExample ? 'Strongest example: ' + signal.groupExample
      : signal.dimension === 'combination' && signal.id !== 'viewing-pattern' ? 'How these fit together'
      : signal.works + (signal.works === 1 ? ' title' : ' titles') + ' · ' + signal.rated + ' rated';
    add(key,name,signal.contribution,line,trait);
  }
  const before = match.learned === undefined ? match.score : match.learned ?? 50;
  if (pattern) add('pattern',pattern,before - 50,'You rated this combination highly');
  if (match.rule && match.rule !== 'personal' && match.native !== null && before !== match.native) {
    add('adjustment',selectedRuleLabels[match.rule],before - match.native,'Adjustment from similar titles');
  }

  // A fit is a fraction of the room left. A new viewer's pulls are in
  // raw points. Allocate only their actual, displayed change after the
  // scale, rounding and any limit at the top or bottom of the range.
  const total = [...pulls.values()].reduce((sum, n) => sum + n,0);
  const changeInScore = match.score - before;
  for (const reason of stated) {
    if (!reason.how) continue;
    const {trait} = reason;
    const learned = reasons.get(trait);
    const change = total ? (pulls.get(trait) ?? 0) / total * changeInScore : 0;
    const points = change + (learned?.points ?? 0);
    if (learned && Math.abs(change) <= Math.abs(learned.points!)) {
      reasons.set(trait,{...learned,points,good:points>0,source:change ? 'both' : 'learned'});
    } else {
      reasons.set(trait,{...reason,key:trait,points,source:learned ? 'both' : 'said',
        line:change ? reason.line : match.pending ? 'Updating your match…' : 'No change to this match'});
    }
  }
  return [...reasons.values()].sort((a,b) => Math.abs(b.points!) - Math.abs(a.points!));
}
