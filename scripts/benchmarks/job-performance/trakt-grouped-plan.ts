/** Research only. No DB/provider calls, Coast UUIDs, mutations or publication decisions.
 * A root plan is a scheduling hint; the ordinary matcher remains authoritative.
 */
import type { TraktRecord } from '../../../src/lib/providers/trakt/adapter.server';

export type GroupedCategory = 'history' | 'collection' | 'ratings' | 'watchlist' | 'progress' | 'trackingStatus' | 'rewatch';
export type GroupedObservation = { category: GroupedCategory; record: TraktRecord; sequence: number };
export type GroupedList = { id: string; entries: readonly { rank: number; record: TraktRecord }[] };
type Provider = 'tmdb' | 'trakt' | 'imdb';
type PublicIds = Partial<Record<Provider, string>>;
type Kind = 'movie' | 'show' | 'season' | 'episode';
export type DeferredReason = 'missing-root-identity' | 'ambiguous-record' | 'conflicting-root-identities' | 'conflicting-leaf-identities' | 'invalid-history-identity';
export type PlannedReference = {
  index: number; sequence: number; record: TraktRecord;
  observation?: GroupedObservation;
  list?: { id: string; rank: number };
  rootKey?: string; targetKey?: string; deferredReason?: DeferredReason;
};
export type MetadataTarget = {
  key: string; kind: Kind; ids: PublicIds; rootKey: string; record: TraktRecord;
  seasonNumber?: number; episodeNumber?: number; implicit: boolean;
};
export type TraktRootGroup = {
  key: string; kind: 'movie' | 'show'; ids: PublicIds; aliases: string[];
  firstSequence: number; firstIndex: number; deferred: boolean;
  /** Root-only record suitable for root resolution; child observations retain their own record. */
  rootRecord: TraktRecord;
  observations: GroupedObservation[]; references: PlannedReference[]; targets: MetadataTarget[];
  requiredSeasonNumbers: number[]; episodeReferences: PlannedReference[];
};
export type PlannedHistory = {
  playId: string; occurredAt: string; reference: PlannedReference; duplicateReferences: PlannedReference[];
};
export type PlannedList = {
  id: string; members: PlannedReference[];
  /** Resolve every member first, then reconcile the complete list once, atomically. */
  unresolved: boolean; rootKeys: string[]; requiredReferenceIndexes: number[];
  readyForReconcile: false; reconcile: 'atomic-after-all-members';
};
export type GroupedTraktPlan = {
  groups: TraktRootGroup[]; references: PlannedReference[]; deferred: PlannedReference[];
  /** Global chronology, never group-local chronology. Raw observations remain unmodified. */
  history: PlannedHistory[]; lists: PlannedList[]; metadataTargets: MetadataTarget[];
};
const providers: Provider[] = ['tmdb', 'trakt', 'imdb'];
function ids(raw: Record<string, unknown> | undefined): PublicIds {
  const result: PublicIds = {};
  for (const provider of providers) {
    const value = raw?.[provider];
    if (provider === 'imdb') {
      if (typeof value === 'string' && /^tt\d+$/.test(value)) result[provider] = value;
    } else if ((typeof value === 'number' || typeof value === 'string') && /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value)) && Number(value) > 0)
      result[provider] = String(Number(value));
  }
  return result;
}
function aliases(kind: Kind, value: PublicIds) {
  return providers.flatMap(provider => value[provider] ? [`${kind}:${provider}:${value[provider]}`] : []);
}
function key(kind: Kind, value: PublicIds) { return aliases(kind, value)[0]; }
function number(value: unknown) { return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined; }
function identity(record: TraktRecord) {
  if (record.movie && (record.show || record.season || record.episode)) return null;
  if (record.season && record.episode) return null;
  if (record.movie) return { kind: 'movie' as const, root: record.movie, leaf: record.movie, leafKind: 'movie' as const };
  if (!record.show) return null;
  if (record.episode) return { kind: 'show' as const, root: record.show, leaf: record.episode, leafKind: 'episode' as const };
  if (record.season) return { kind: 'show' as const, root: record.show, leaf: record.season, leafKind: 'season' as const };
  return { kind: 'show' as const, root: record.show, leaf: record.show, leafKind: 'show' as const };
}
/** Stable aliases only. TVDB is deliberately a hint, not a union key: anthology
 * sources can share a TVDB parent while requiring separate source-TMDB ownership.
 */
function components<T>(items: readonly T[], getAliases: (item: T) => string[]) {
  const parent = items.map((_, index) => index), owner = new Map<string, number>();
  const find = (start: number): number => {
    let current = start;
    while (parent[current] !== current) current = parent[current];
    while (parent[start] !== start) { const next = parent[start]; parent[start] = current; start = next; }
    return current;
  };
  items.forEach((item, index) => {
    for (const alias of getAliases(item)) {
      const other = owner.get(alias);
      if (other === undefined) owner.set(alias, index);
      else parent[find(index)] = find(other);
    }
  });
  const result = new Map<number, T[]>();
  items.forEach((item, index) => { const root = find(index), values = result.get(root) ?? []; values.push(item); result.set(root, values); });
  return [...result.values()];
}
function mergeIds(values: PublicIds[]): { ids: PublicIds; conflict: boolean } {
  const result: PublicIds = {}; let conflict = false;
  for (const provider of providers) {
    const choices = [...new Set(values.flatMap(value => value[provider] ? [value[provider]!] : []))];
    if (choices.length > 1) conflict = true;
    if (choices.length) result[provider] = choices[0];
  }
  return { ids: result, conflict };
}
function bySequence(a: PlannedReference, b: PlannedReference) { return a.sequence - b.sequence || a.index - b.index; }

export function planTraktImport(observations: readonly GroupedObservation[], lists: readonly GroupedList[] = []): GroupedTraktPlan {
  const references: PlannedReference[] = observations.map((observation, index) => ({ index, sequence: observation.sequence, record: observation.record, observation }));
  let nextSequence = observations.reduce((max, item) => Math.max(max, item.sequence), -1) + 1;
  for (const list of lists) for (const entry of list.entries) references.push({ index: references.length, sequence: nextSequence++, record: entry.record, list: { id: list.id, rank: entry.rank } });
  const valid: PlannedReference[] = [];
  for (const reference of references) {
    const value = identity(reference.record);
    if (!value) reference.deferredReason = 'ambiguous-record';
    else if (!key(value.kind, ids(value.root.ids))) reference.deferredReason = 'missing-root-identity';
    else valid.push(reference);
  }
  const groups: TraktRootGroup[] = [];
  for (const rootReferences of components(valid, item => { const value = identity(item.record)!; return aliases(value.kind, ids(value.root.ids)); })) {
    rootReferences.sort(bySequence);
    const first = rootReferences[0], rootIdentity = identity(first.record)!;
    const merged = mergeIds(rootReferences.map(item => ids(identity(item.record)!.root.ids)));
    const rootKey = key(rootIdentity.kind, merged.ids)!;
    const explicit = rootReferences.find(item => identity(item.record)!.leafKind === rootIdentity.kind) ?? first;
    const root = identity(explicit.record)!.root;
    const rootWithIds = { ...root, ids: { ...root.ids,
      ...(merged.ids.tmdb ? { tmdb: Number(merged.ids.tmdb) } : {}),
      ...(merged.ids.trakt ? { trakt: Number(merged.ids.trakt) } : {}),
      ...(merged.ids.imdb ? { imdb: merged.ids.imdb } : {}),
    } };
    const rootRecord: TraktRecord = rootIdentity.kind === 'movie' ? { movie: rootWithIds as NonNullable<TraktRecord['movie']> } : { show: rootWithIds as NonNullable<TraktRecord['show']> };
    const group: TraktRootGroup = { key: rootKey, kind: rootIdentity.kind, ids: merged.ids,
      aliases: [...new Set(rootReferences.flatMap(item => aliases(rootIdentity.kind, ids(identity(item.record)!.root.ids))))],
      firstSequence: first.sequence, firstIndex: first.index, deferred: merged.conflict, rootRecord,
      observations: rootReferences.flatMap(item => item.observation ? [item.observation] : []), references: rootReferences, targets: [],
      requiredSeasonNumbers: [...new Set(rootReferences.flatMap(item => {
        const value = number(item.record.episode?.season ?? item.record.season?.number);
        return value === undefined ? [] : [value];
      }))].sort((a, b) => a - b),
      episodeReferences: rootReferences.filter(item => !!item.record.episode) };
    for (const reference of rootReferences) {
      reference.rootKey = rootKey;
      if (merged.conflict) reference.deferredReason = 'conflicting-root-identities';
    }
    if (!merged.conflict) {
      group.targets.push({ key: rootKey, kind: group.kind, ids: merged.ids, rootKey, record: rootRecord, implicit: false });
      for (const reference of rootReferences.filter(item => identity(item.record)!.leafKind === rootIdentity.kind)) reference.targetKey = rootKey;
      const children = rootReferences.filter(item => !item.targetKey);
      const seasons = new Map<number, MetadataTarget>();
      for (const reference of children) {
        const record = reference.record, seasonNumber = number(record.episode?.season ?? record.season?.number);
        if (seasonNumber === undefined) { reference.deferredReason = 'conflicting-leaf-identities'; continue; }
        if (!seasons.has(seasonNumber)) seasons.set(seasonNumber, { key: `${rootKey}:season:${seasonNumber}`, kind: 'season', ids: {}, rootKey,
          seasonNumber, record, implicit: true });
      }
      group.targets.push(...seasons.values());
      for (const leafReferences of components(children.filter(item => !item.deferredReason), item => {
        const value = identity(item.record)!;
        const found = aliases(value.leafKind, ids(value.leaf.ids));
        // A source season number is safe only within this already-proven public root.
        return value.leafKind === 'season' ? [...found, `${rootKey}:season:${item.record.season!.number}`] : found;
      })) {
        const leaf = identity(leafReferences[0].record)!, mergedLeaf = mergeIds(leafReferences.map(item => ids(identity(item.record)!.leaf.ids)));
        const placements = new Set(leafReferences.map(item => `${item.record.episode?.season ?? item.record.season?.number}:${item.record.episode?.number ?? ''}`));
        if (mergedLeaf.conflict || placements.size !== 1 || (leaf.leafKind === 'episode' && (!key('episode', mergedLeaf.ids) || number(leafReferences[0].record.episode?.number) === undefined))) {
          for (const item of leafReferences) item.deferredReason = 'conflicting-leaf-identities';
          continue;
        }
        const firstLeaf = leafReferences[0], seasonNumber = number(firstLeaf.record.episode?.season ?? firstLeaf.record.season?.number)!;
        const targetKey = leaf.leafKind === 'season' ? `${rootKey}:season:${seasonNumber}` : `${rootKey}:${key('episode', mergedLeaf.ids)}`;
        const target: MetadataTarget = { key: targetKey, kind: leaf.leafKind, ids: mergedLeaf.ids, rootKey, seasonNumber,
          ...(leaf.leafKind === 'episode' ? { episodeNumber: firstLeaf.record.episode!.number } : {}), record: firstLeaf.record, implicit: false };
        if (leaf.leafKind === 'season') Object.assign(seasons.get(seasonNumber)!, target);
        else group.targets.push(target);
        for (const item of leafReferences) item.targetKey = targetKey;
      }
      // Disjoint leaf aliases at one position are not proof of one episode.
      // Let the ordinary TMDB matcher settle numbering/source disagreements.
      const placements = new Map<string, PlannedReference[]>();
      for (const reference of children.filter(item => item.record.episode && !item.deferredReason)) {
        const episode = reference.record.episode!, placement = `${episode.season}:${episode.number}`;
        const peers = placements.get(placement) ?? []; peers.push(reference); placements.set(placement, peers);
      }
      const conflictingTargets = new Set<string>();
      for (const peers of placements.values()) if (new Set(peers.map(item => item.targetKey)).size > 1)
        for (const item of peers) { item.deferredReason = 'conflicting-leaf-identities'; conflictingTargets.add(item.targetKey!); }
      group.targets = group.targets.filter(target => !conflictingTargets.has(target.key));
    }
    groups.push(group);
  }
  groups.sort((a, b) => a.firstSequence - b.firstSequence || a.firstIndex - b.firstIndex);
  const history: PlannedHistory[] = [], plays = new Map<string, PlannedHistory>();
  for (const reference of references.filter(item => item.observation?.category === 'history').sort(bySequence)) {
    if (reference.deferredReason) continue;
    const value = identity(reference.record)!, at = reference.record.watched_at, id = reference.record.id;
    if (!['movie', 'episode'].includes(value.leafKind) || !Number.isSafeInteger(id) || id! <= 0 || !at || !Number.isFinite(Date.parse(at))) {
      reference.deferredReason = 'invalid-history-identity'; continue;
    }
    const playId = String(id), occurredAt = new Date(at).toISOString(), previous = plays.get(playId);
    if (previous) {
      if (previous.reference.deferredReason) { reference.deferredReason = 'invalid-history-identity'; continue; }
      if (previous.reference.targetKey === reference.targetKey && previous.occurredAt === occurredAt) previous.duplicateReferences.push(reference);
      else {
        previous.reference.deferredReason = 'invalid-history-identity';
        for (const duplicate of previous.duplicateReferences) duplicate.deferredReason = 'invalid-history-identity';
        reference.deferredReason = 'invalid-history-identity';
      }
    } else { const play = { playId, occurredAt, reference, duplicateReferences: [] }; plays.set(playId, play); history.push(play); }
  }
  const orderedHistory = history.filter(item => !item.reference.deferredReason).sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || bySequence(a.reference, b.reference));
  const plannedLists: PlannedList[] = lists.map(list => {
    const members = references.filter(item => item.list?.id === list.id).sort((a, b) => a.list!.rank - b.list!.rank || a.index - b.index);
    return { id: list.id, members, unresolved: members.some(member => !!member.deferredReason),
      rootKeys: [...new Set(members.flatMap(item => item.rootKey ? [item.rootKey] : []))], requiredReferenceIndexes: members.map(item => item.index),
      readyForReconcile: false, reconcile: 'atomic-after-all-members' };
  });
  return { groups, references, deferred: references.filter(item => !!item.deferredReason), history: orderedHistory, lists: plannedLists,
    metadataTargets: groups.flatMap(group => group.targets) };
}
