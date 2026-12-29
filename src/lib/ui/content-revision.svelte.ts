export type ContentDomain = 'tracking' | 'social' | 'planning';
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

/** Explicit refreshes still work when a successful write leaves the server signature unchanged. */
export function invalidateContentRevision(domains: readonly ContentDomain[], advanced: readonly ContentDomain[] = []) {
  for (const [key, watched] of groups) {
    if (watched.some(d => domains.includes(d)) && !watched.some(d => advanced.includes(d)))
      local[key] = (local[key] ?? 0) + 1;
  }
}

export function readContentRevision(domain: ContentDomain) {
  return localRevision([domain]);
}

/** Derive this primitive before subscribing, so session data replacement alone does not refresh content. */
export function contentRevisionKey(data: ContentRevisionData, domains: readonly ContentDomain[]) {
  return JSON.stringify([data.user?.id ?? '', ...domains.map(domain => [domain, data.contentRevision?.[domain] ?? '']), localRevision(domains)]);
}
