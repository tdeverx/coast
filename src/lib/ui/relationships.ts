import type { change } from './client';
export type Relationship = 'collected' | 'watchlist' | 'favourite' | 'queued';

/** Shared Coast relationships use one delivery contract for every work category. */
export function relationshipCommand(workId: string, relationship: Relationship, value: boolean) {
  if (relationship === 'collected') return { path: `collection/${workId}`, body: { collected: value } };
  if (relationship === 'queued') return { path: 'up-next', body: { mediaId: workId, queued: value } };
  return { path: 'tracking', body: { mediaId: workId, action: relationship, value } };
}
export function setRelationship(workId: string, relationship: Relationship, value: boolean, deliver: typeof change) {
  const { path, body } = relationshipCommand(workId, relationship, value);
  return deliver(path, body);
}
