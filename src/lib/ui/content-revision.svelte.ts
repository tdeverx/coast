export type ContentDomain = 'tracking' | 'social' | 'planning' | 'clubs';
export type ContentRevisionData = {
  [key: string]: unknown;
  user?: { id: string } | null;
  contentRevision?: Partial<Record<ContentDomain, string>> | null;
};

// A combined view already refreshes when any one of its server revisions changes.
// Keep one local counter per combination of domains, independent of routes and users.
const groups = new Map<string, readonly ContentDomain[]>();
const local = $state<Record<string, number>>({});

function localRevision(domains: readonly ContentDomain[]) {
  const key = domains.join(',');
  if (!groups.has(key)) groups.set(key, [...domains]);
  return local[key] ?? 0;
}

let held = $state.raw<{ user: string; revision: ContentRevisionData['contentRevision'] }>();
/**
 * Keeps what the server says about content as it is in `data` until the answer is called. What plays saves its progress every
 * few seconds, and each time the session is looked at that would ask for every row on the page anew, behind a film.
 */
export function holdContentRevision(data: ContentRevisionData) {
  const mine = held = { user: data.user?.id ?? '', revision: data.contentRevision };
  return () => { if (held === mine) held = undefined; };
}

/** Explicit refreshes still work when a successful write leaves the server signature unchanged. */
export function invalidateContentRevision(domains: readonly ContentDomain[], advanced: readonly ContentDomain[] = []) {
  for (const [key, watched] of groups) {
    // On hold nobody sees that the server's own went up, so what someone does then counts here.
    if (watched.some(d => domains.includes(d)) && (held || !watched.some(d => advanced.includes(d))))
      local[key] = (local[key] ?? 0) + 1;
  }
}

export function readContentRevision(domain: ContentDomain) {
  return localRevision([domain]);
}

/** Derive this primitive before subscribing, so session data replacement alone does not refresh content. */
export function contentRevisionKey(data: ContentRevisionData, domains: readonly ContentDomain[]) {
  const user = data.user?.id ?? '', revision = held?.user === user ? held.revision : data.contentRevision;
  return JSON.stringify([user, ...domains.map(domain => [domain, revision?.[domain] ?? '']), localRevision(domains)]);
}
