import { onDestroy } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { isMediaGroup } from '#lib/media/actions.js';
import { useClient } from '../client-context';
import { createOperation } from '../operation.svelte';
import { relationshipCommand, type Relationship } from '../relationships';
import type { MediaCardPresentation, MediaView } from '../types';

export const shelfSelectionLimit = 60;
type Target = { id: string; tracking?: 'tracking' | 'tracking/bulk' };
type TrackingAction = 'watch' | 'progress';

export function shelfSelectionTarget(item: MediaView | MediaCardPresentation): Target | undefined {
  if ('href' in item) return item.kind !== 'person' && item.workId ? { id: item.workId } : undefined;
  return { id: item.id, tracking: isMediaGroup(item) ? 'tracking/bulk' : 'tracking' };
}

export function createShelfBulkSelection(scope: () => string) {
  const { changeMany, feedback } = useClient();
  const selected = new SvelteMap<string, Target>();
  const operation = createOperation();
  let session = $state<string>();
  let controller: AbortController | undefined;
  let confirmation = $state<TrackingAction>();
  const active = $derived(session !== undefined && session === scope());
  const canTrack = $derived(selected.size > 0 && [...selected.values()].every(target => !!target.tracking));

  function cancel() {
    controller?.abort();
    session = undefined;
    selected.clear();
    confirmation = undefined;
  }

  $effect(() => {
    if (session !== undefined && !active) cancel();
  });
  onDestroy(cancel);

  async function apply(command: (target: Target) => { path: string; body: unknown }) {
    if (!active || !selected.size || operation.busy) return;
    const targets = [...selected.values()];
    const batch = new AbortController();
    controller = batch;
    let count = 0;
    try {
      const completed = await operation.run(async () => {
        await changeMany(targets.map(command), undefined, 'POST', {
          signal: batch.signal,
          onApplied: index => {
            count++;
            if (!batch.signal.aborted && active) selected.delete(targets[index].id);
          },
        });
      });
      if (!batch.signal.aborted && active) {
        if (completed) {
          cancel();
          feedback.notify(`Updated ${count} ${count === 1 ? 'title' : 'titles'}.`);
        } else if (count) {
          feedback.notify(`Updated ${count} of ${targets.length} titles. The remaining titles are still selected.`);
        }
      }
    } finally {
      if (controller === batch) controller = undefined;
    }
  }

  return {
    get active() { return active; },
    get count() { return selected.size; },
    get busy() { return operation.busy; },
    get error() { return operation.error; },
    get canTrack() { return canTrack; },
    get confirmation() { return confirmation; },
    set confirmation(value: TrackingAction | undefined) { confirmation = value; },
    has: (id: string) => selected.has(id),
    start(target: Target) {
      cancel();
      operation.error = '';
      session = scope();
      selected.set(target.id, target);
    },
    toggle(target: Target) {
      if (!active || operation.busy) return;
      if (selected.has(target.id)) selected.delete(target.id);
      else if (selected.size < shelfSelectionLimit) selected.set(target.id, target);
    },
    cancel,
    relationship: (kind: Exclude<Relationship, 'queued'>, value: boolean) =>
      apply(target => relationshipCommand(target.id, kind, value)),
    track() {
      const action = confirmation;
      confirmation = undefined;
      if (!action || !canTrack) return;
      return apply(target => ({
        path: target.tracking ?? 'tracking',
        body: {
          mediaId: target.id, action, acknowledged: true,
          ...(action === 'progress' ? { positionSeconds: 0 } : {}),
        },
      }));
    },
  };
}
