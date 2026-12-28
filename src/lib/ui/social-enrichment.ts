import type { ActivityStatus } from '#lib/social/status.js';

export type WorkSocial = {
  friends: { username: string; avatar?: string | null; status?: ActivityStatus; /** Only what that friend shares. */ rating?: number | null; watched?: boolean }[];
  total: number;
};
export type SocialEnrichment = Record<string, WorkSocial>;

/** Shelf-local results, who else was there or anything else known by title. Appends keep badges; a changed viewer/selection/revision discards them. */
export function createSocialEnrichment<Value = WorkSocial>(
  fetchBatch: (ids: string[], signal: AbortSignal) => Promise<Record<string, Value>>,
  publish: (value: Record<string, Value>) => void,
) {
  let scope: string | undefined;
  let ids = new Set<string>();
  const completed = new Set<string>();
  const requests = new Map<AbortController, string[]>();
  let queue: string[] = [];
  let results: Record<string, Value> = {};

  function cancel() {
    for (const request of requests.keys()) request.abort();
    requests.clear();
    queue = [];
  }

  function pump() {
    while (requests.size < 2 && queue.length) {
      const batch = queue.splice(0, 60);
      const request = new AbortController();
      requests.set(request, batch);
      void fetchBatch(batch, request.signal).then(value => {
        if (request.signal.aborted) return;
        let changed = false;
        for (const id of batch) {
          if (!ids.has(id)) continue;
          completed.add(id);
          if (Object.hasOwn(value, id)) {
            results[id] = value[id];
            changed = true;
          }
        }
        if (changed) publish({ ...results });
      }).catch(() => {
        // A later demand update can retry an unresolved ID.
      }).finally(() => {
        if (requests.delete(request)) pump();
      });
    }
  }

  function update(next: { scope: string; ids: string[]; active: boolean }) {
    ids = new Set(next.active ? next.ids : []);
    if (scope !== next.scope || !next.active) {
      cancel();
      scope = next.scope;
      completed.clear();
      results = {};
      publish({});
    } else {
      let changed = false;
      for (const id of completed) {
        if (ids.has(id)) continue;
        completed.delete(id);
        if (Object.hasOwn(results, id)) {
          delete results[id];
          changed = true;
        }
      }
      if (changed) publish({ ...results });
    }

    // A moving viewport often retains most of a pending batch. Reuse those
    // responses for the surviving cards and retire fully offscreen requests.
    const pending = new Set<string>();
    for (const [request, batch] of requests) {
      if (batch.some(id => ids.has(id))) {
        for (const id of batch) pending.add(id);
      } else {
        request.abort();
        requests.delete(request);
      }
    }
    queue = [...ids].filter(id => !completed.has(id) && !pending.has(id));
    pump();
  }

  return { update, cancel };
}
