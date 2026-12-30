import {knownPeople} from '#lib/catalogue/screen-credits.server.js';
import {getSql} from '#lib/server/db/index.js';
import {trackReadQuery} from '#lib/server/db/read-cancellation.js';
import {getFeatureConfig} from '#lib/server/features.js';
import {AppError} from '#lib/server/security/errors.js';
import {isPerson, personKey} from './taste-people';
import type {PersonPick} from './taste-page';
import type {Statement, Trait} from './taste-said';

type Resolved = Statement & {keys:Trait[]; picks?:PersonPick[]};

/** Resolve a name only when it belongs to one known screen maker. Keep
 * ambiguous answers editable under the exact key the owner originally used.
 * A read (including a refresh) never rewrites an answer. */
export async function personStatements(userId:string):Promise<Resolved[]> {
  const sql = getSql();
  const rows = await trackReadQuery(() => sql<Statement[]>`select trait,name,how,sure
    from taste_statements where user_id=${userId} order by updated_at desc,trait`);
  const old = rows.filter(s => s.trait.startsWith('by:')).map(s => s.trait.slice(3));
  const people = rows.filter(s => isPerson(s.trait)).map(s => s.trait.slice(7));
  if (!old.length && !people.length) return rows.map(one => ({...one, keys:[one.trait]}));
  const config = await getFeatureConfig(userId);
  const managed = !!config.homeOwnerId;
  const known = old.length || managed ? await knownPeople(userId, {names:old, ids:people}) : [];
  const authors = old.length ? await trackReadQuery(() => sql<{name:string}[]>`
    select distinct lower(btrim(w)) as name from (
      select unnest(authors) as w from reading_works
      union all select unnest(artist_names) from music_works
      union all select title from music_works where kind='artist'
    ) writers where lower(btrim(w))=any(${sql.array(old,'TEXT')}::text[])`) : [];
  const answers = new Map<Trait, Resolved>();
  for (const one of rows) {
    let trait = one.trait;
    let picks:PersonPick[] | undefined;
    if (trait.startsWith('by:')) {
      const name = trait.slice(3);
      if (!authors.some(a => a.name === name)) {
        const candidates = [...new Map(known.filter(c => c.name.toLowerCase() === name).map(c => [c.id,c])).values()];
        if (managed && !candidates.some(c => c.visible)) continue;
        if (candidates.length === 1 && candidates[0].maker) trait = personKey(Number(candidates[0].id));
        else if (candidates.length) picks = candidates.flatMap(c => c.visible && c.title
          ? [{trait:personKey(Number(c.id)),title:c.title}] : []);
      }
    }
    if (isPerson(trait) && (!config.features.screen ||
      managed && !known.some(c => c.id === trait.slice(7) && c.visible))) continue;
    const existing = answers.get(trait);
    if (existing) existing.keys.push(one.trait);
    else answers.set(trait, {...one, trait, keys:[one.trait], ...(picks?.length && {picks})});
  }
  return [...answers.values()];
}

export async function statementTarget(userId:string, asked:Trait, supplied?:string) {
  if (!isPerson(asked) && !asked.startsWith('by:')) return {trait:asked, keys:[asked]};
  const answer = (await personStatements(userId)).find(s => s.trait === asked || s.keys.includes(asked));
  const trait = answer?.trait ?? asked;
  const keys = answer?.keys ?? [trait];
  if (!isPerson(trait)) return {trait, keys};
  const config = await getFeatureConfig(userId);
  if (!config.features.screen) throw new AppError(403, 'People are unavailable.');
  const known = await knownPeople(userId, {ids:[trait.slice(7)]});
  const visible = known.find(c => c.visible);
  // An ordinary profile can reach a remote TMDB person before importing
  // their first title. Saving a private answer must make no provider request.
  const name = visible?.name ?? (!config.homeOwnerId && (supplied?.trim() || answer?.name));
  if (!name || name.length > 200) throw new AppError(404, 'This person was not found.');
  return {trait, keys, name};
}
