import * as v from 'valibot';
import { ProviderActionError, requestDeliveryMessages } from '../contracts';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import type { RequestSeasonBlockReason } from '#lib/media/requests.js';
import type {
  DiscoverKind,
  Metadata,
  ProviderTransport,
  RequestDestination,
  RequestScope,
} from '../contracts';
export const SeerrPermission = {
  ADMIN: 2,
  MANAGE_USERS: 8,
  MANAGE_REQUESTS: 16,
  REQUEST: 32,
  REQUEST_4K: 1024,
  REQUEST_4K_MOVIE: 2048,
  REQUEST_4K_TV: 4096,
  REQUEST_ADVANCED: 8192,
  REQUEST_VIEW: 16384,
  REQUEST_MOVIE: 262144,
  REQUEST_TV: 524288,
  MANAGE_ISSUES: 1048576,
  VIEW_ISSUES: 2097152,
  CREATE_ISSUES: 4194304,
} as const;
export function seerrAllows(permissions: number, permission: number) {
  return !!(permissions & SeerrPermission.ADMIN) || !!(permissions & permission);
}
export function canRequest(permissions: number, kind: DiscoverKind, is4k = false) {
  return (
    (seerrAllows(permissions, SeerrPermission.REQUEST) ||
      seerrAllows(
        permissions,
        kind === 'movie' ? SeerrPermission.REQUEST_MOVIE : SeerrPermission.REQUEST_TV
      )) &&
    (!is4k ||
      seerrAllows(permissions, SeerrPermission.REQUEST_4K) ||
      seerrAllows(
        permissions,
        kind === 'movie' ? SeerrPermission.REQUEST_4K_MOVIE : SeerrPermission.REQUEST_4K_TV
      ))
  );
}
/** A home can inherit request capabilities without inheriting management or quota bypass. */
export function homeRequestPermissions(owner: number, member: number) {
  let permissions = 0;
  for (const [kind, standard, fourK] of [
    ['movie', SeerrPermission.REQUEST_MOVIE, SeerrPermission.REQUEST_4K_MOVIE],
    ['show', SeerrPermission.REQUEST_TV, SeerrPermission.REQUEST_4K_TV],
  ] as const) {
    if (canRequest(owner, kind) && canRequest(member, kind)) {
      permissions |= standard;
      if (canRequest(owner, kind, true) && canRequest(member, kind, true)) permissions |= fourK;
    }
  }
  return permissions;
}

const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const quotaSchema = v.object({
  days: v.nullish(count), limit: v.nullish(count), remaining: v.nullish(count), restricted: v.boolean(),
});
const quotasSchema = v.object({movie:quotaSchema, tv:quotaSchema});
export type SeerrQuotas = v.InferOutput<typeof quotasSchema>;
/** The limits that stand on an account itself. Null follows Seerr's own default, 0 is no limit. */
export type SeerrLimits = { movie: number | null; tv: number | null };
const limitsSchema = v.object({ movieQuotaLimit: v.nullish(count), tvQuotaLimit: v.nullish(count) });

export function quotaRemaining(quota: SeerrQuotas['movie']) {
  return quota.restricted ? 0 : quota.limit ? quota.remaining ?? 0 : Infinity;
}

/** Keep the stricter count and window, including an all-time window. */
export function capRequestQuota(owner: SeerrQuotas['movie'], member: SeerrQuotas['movie']) {
  if (!owner.limit) return { limit: member.limit ?? 0, days: member.days ?? 0 };
  if (!member.limit) return { limit: owner.limit, days: owner.days ?? 0 };
  return {
    limit: Math.min(owner.limit, member.limit),
    days: !owner.days || !member.days ? 0 : Math.max(owner.days, member.days),
  };
}

const userSchema = v.object({
  id: v.number(),
  username: v.nullish(v.string()),
  displayName: v.optional(v.string()),
  permissions: v.number(),
});
export type SeerrUser=v.InferOutput<typeof userSchema>;
export const requestSchema = v.object({
  id: v.number(),
  status: v.number(),
  is4k: v.optional(v.boolean(), false),
  serverId: v.nullish(v.number()),
  type: v.optional(v.string()),
  createdAt: v.optional(v.string()),
  requestedBy: v.optional(v.object({ id: v.number(), displayName: v.optional(v.string()) })),
  seasons: v.optional(v.array(v.object({ seasonNumber: v.number(), status: v.number() })), []),
  media: v.optional(
    v.object({
      id: v.number(),
      tmdbId: v.number(),
      mediaType: v.optional(v.string()),
      status: v.number(),
      status4k: v.optional(v.number()),
    })
  ),
});
export type SeerrRequest = v.InferOutput<typeof requestSchema>;

// What Radarr and Sonarr are fetching for a title, as Seerr last saw their queues. A season pack is there once per episode.
const downloadsSchema = v.fallback(v.array(v.object({
  size: v.number(), sizeLeft: v.number(), estimatedCompletionTime: v.nullish(v.string()),
  episode: v.nullish(v.object({ seasonNumber: v.optional(v.number()) })),
})), []);
const movingSchema = v.object({ media: v.optional(v.object({ downloadStatus: v.optional(downloadsSchema, []), downloadStatus4k: v.optional(downloadsSchema, []) })) });
export type SeerrDownload = v.InferOutput<typeof downloadsSchema>[number];
/** Everything of a request that Seerr takes over when it is changed: what is left out there is lost. */
const keptSchema = v.object({
  profileId: v.nullish(v.number()), rootFolder: v.nullish(v.string()), languageProfileId: v.nullish(v.number()), tags: v.nullish(v.array(v.number())),
});

/** Seerr admits seasons whose selected-quality status is unknown or deleted. */
export function seerrSeasonCoverage(status?: number): 'Available' | RequestSeasonBlockReason | undefined {
  switch (status) {
    case undefined: case 1: case 7: return undefined;
    case 2: return 'Pending';
    case 3: return 'Processing';
    case 4: return 'Partially available';
    case 5: return 'Available';
    case 6: return 'Blocked';
    default: return 'Unavailable';
  }
}

/** Seerr deduplicates by quality across its backends, excluding completed and declined requests. */
export function requestClaimsQuality(request: SeerrRequest, is4k: boolean) {
  return request.is4k === is4k && request.status !== 3 && request.status !== 5;
}
const issueUserSchema = v.object({ id: v.number(), displayName: v.nullish(v.string()), username: v.nullish(v.string()), jellyfinUsername: v.nullish(v.string()) });
const issueSchema = v.object({
  id: v.number(),
  issueType: v.number(),
  status: v.number(),
  updatedAt: v.string(),
  media: v.nullish(v.object({ id: v.number() })),
  modifiedBy: v.nullish(issueUserSchema),
  comments: v.optional(v.array(v.object({ id: v.number(), message: v.string(), createdAt: v.string(), user: v.nullish(issueUserSchema) })), []),
});
export type SeerrIssue = v.InferOutput<typeof issueSchema>;
export type SeerrIssueUser = v.InferOutput<typeof issueUserSchema>;
/** The four kinds and the two states of an issue, as Seerr counts them. */
export const seerrIssueKind = { video: 1, audio: 2, subtitles: 3, other: 4 } as const;
export const seerrIssueOpen = 1;
export type SeerrIssueScope = { mediaId: number; kind: number; message: string; season: number; episode: number };

const searchSchema = v.object({
  results: v.array(
    v.object({
      id: v.number(),
      mediaType: v.string(),
      title: v.optional(v.string()),
      name: v.optional(v.string()),
      originalTitle: v.optional(v.string()),
      originalName: v.optional(v.string()),
      overview: v.optional(v.string()),
      posterPath: v.nullish(v.string()),
      backdropPath: v.nullish(v.string()),
      releaseDate: v.optional(v.string()),
      firstAirDate: v.optional(v.string()),
    })
  ),
});
const serverSchema = v.object({
  id: v.number(),
  name: v.string(),
  is4k: v.optional(v.boolean(), false),
  isDefault: v.optional(v.boolean(), false),
});
/** One media-server destination contains its standard and 4K backend choices. */
export function groupDestination(
  instanceId: string,
  name: string,
  servers: v.InferOutput<typeof serverSchema>[],
  permissions: number,
  kind: DiscoverKind
): RequestDestination[] {
  const standard = servers.find((s) => !s.is4k && s.isDefault) || servers.find((s) => !s.is4k),
    fourK = servers.find((s) => s.is4k && s.isDefault) || servers.find((s) => s.is4k);
  if (!canRequest(permissions, kind) || (!standard && !fourK)) return [];
  return [
    {
      id: instanceId,
      name,
      standardServerId: standard?.id,
      fourKServerId: fourK?.id,
      can4k: !!fourK && canRequest(permissions, kind, true),
    },
  ];
}
export function remainingSeasons(
  requested: number[],
  existing: SeerrRequest[],
  is4k: boolean
) {
  const claimed = new Set(
    existing.filter(r => requestClaimsQuality(r, is4k)).flatMap(r => r.seasons.map(s => s.seasonNumber))
  );
  return [...new Set(requested)].filter((n) => !claimed.has(n));
}
export class SeerrAdapter {
  constructor(
    private request: ProviderTransport,
    private apiKey: string,
    private userId?: number
  ) {}
  private async call(path: string, init: RequestInit = {}) {
    const pending = this.request(`/api/v1${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': this.apiKey,
        ...(this.userId !== undefined ? { 'X-Api-User': String(this.userId) } : {}),
        ...init.headers,
      },
    });
    if (path !== '/request' || init.method !== 'POST') return pending;
    try {
      return await pending;
    } catch (error) {
      if (error instanceof ProviderHttpError && error.status === 403) {
        const denial = v.safeParse(v.object({message:v.picklist(['Movie Quota exceeded.', 'Series Quota exceeded.'])}),error.responseBody);
        if (denial.success) throw new ProviderActionError(requestDeliveryMessages['request-quota'],'request-quota');
      }
      throw error;
    }
  }
  private catalogue(data: unknown): Metadata[] {
    return v
      .parse(searchSchema, data)
      .results.filter((x) => x.mediaType === 'movie' || x.mediaType === 'tv')
      .map((x) => ({
        provider: 'seerr',
        externalId: String(x.id),
        externalIds: { tmdb: String(x.id) },
        kind: x.mediaType === 'tv' ? 'show' : 'movie',
        title: x.title || x.name || 'Untitled',
        originalTitle: x.originalTitle || x.originalName,
        overview: x.overview,
        releaseDate: x.releaseDate || x.firstAirDate || undefined,
        posterPath:
          x.posterPath && /^\/[\w.-]+$/.test(x.posterPath)
            ? `https://image.tmdb.org/t/p/w780${x.posterPath}`
            : undefined,
        backdropPath:
          x.backdropPath && /^\/[\w.-]+$/.test(x.backdropPath)
            ? `https://image.tmdb.org/t/p/original${x.backdropPath}`
            : undefined,
      }));
  }
  async search(query: string, page = 1) {
    return this.catalogue(
      await this.call(
        `/search?${new URLSearchParams({ query, page: String(page), language: 'en' })}`
      )
    );
  }
  async trending(page = 1) {
    return this.catalogue(await this.call(`/discover/trending?page=${page}&language=en`));
  }
  async user() {
    return v.parse(userSchema, await this.call('/auth/me'));
  }
  async jellyfinUser(jellyfinId: string) {
    return v.parse(userSchema, await this.call(`/user/jellyfin/${encodeURIComponent(jellyfinId)}`));
  }
  async mapJellyfinUser(jellyfinId: string, allowImport: boolean, managed = false) {
    try {
      return await this.jellyfinUser(jellyfinId);
    } catch (error) {
      if (!allowImport || !(error instanceof ProviderHttpError) || error.status !== 404) throw error;
    }
    if (managed) {
      const settings = v.parse(v.object({defaultPermissions: count}), await this.call('/settings/main'));
      // Imported users receive installation defaults until their policy is set.
      const allowedDefaults = SeerrPermission.REQUEST | SeerrPermission.REQUEST_MOVIE | SeerrPermission.REQUEST_TV |
        SeerrPermission.REQUEST_4K | SeerrPermission.REQUEST_4K_MOVIE | SeerrPermission.REQUEST_4K_TV;
      if (settings.defaultPermissions & ~allowedDefaults)
        throw new ProviderActionError('Seerr gives new users permissions that cannot be granted to managed profiles.', 'permission');
    }
    try {
      await this.call('/user/import-from-jellyfin', {
        method: 'POST', body: JSON.stringify({jellyfinUserIds:[jellyfinId]}),
      });
    } catch (error) {
      // Another request may have imported this exact account concurrently.
      if (!(error instanceof ProviderHttpError) || error.status !== 409) throw error;
    }
    return this.jellyfinUser(jellyfinId);
  }
  async quota(id: number) {
    return v.parse(quotasSchema, await this.call(`/user/${id}/quota`));
  }
  async limits(id: number): Promise<SeerrLimits> {
    const now = v.parse(limitsSchema, await this.call(`/user/${id}/settings/main`));
    return { movie: now.movieQuotaLimit ?? null, tv: now.tvQuotaLimit ?? null };
  }
  /** Sets how many, and leaves the days and everything else on the account as it is. Seerr takes the whole page at once, so all of it goes back. */
  async setLimits(id: number, to: Partial<SeerrLimits>) {
    const path = `/user/${id}/settings/main`, existing = v.parse(v.looseObject({}), await this.call(path));
    await this.call(path, { method: 'POST', body: JSON.stringify({ ...existing,
      ...(to.movie !== undefined ? { movieQuotaLimit: to.movie } : {}), ...(to.tv !== undefined ? { tvQuotaLimit: to.tv } : {}) }) });
  }
  async capHomeUser(owner: SeerrUser, member: SeerrUser) {
    if (member.id === 1 || member.id === owner.id || seerrAllows(member.permissions, SeerrPermission.ADMIN))
      throw new ProviderActionError('Seerr did not return a separate managed user.', 'identity');
    const permissions = homeRequestPermissions(owner.permissions, member.permissions);
    if (permissions !== member.permissions)
      await this.call(`/user/${member.id}/settings/permissions`, {
        method: 'POST', body: JSON.stringify({permissions}),
      });
    const [ownerQuota, memberQuota] = await Promise.all([this.quota(owner.id), this.quota(member.id)]);
    const movie = capRequestQuota(ownerQuota.movie, memberQuota.movie), tv = capRequestQuota(ownerQuota.tv, memberQuota.tv);
    const same = (quota: SeerrQuotas['movie'], cap: typeof movie) =>
      (quota.limit ?? 0) === cap.limit && (quota.days ?? 0) === cap.days;
    if (!same(memberQuota.movie, movie) || !same(memberQuota.tv, tv)) {
      const path = `/user/${member.id}/settings/main`;
      const existing = v.parse(v.looseObject({}), await this.call(path));
      await this.call(path, {
        method: 'POST',
        body: JSON.stringify({...existing, movieQuotaLimit:movie.limit, movieQuotaDays:movie.days,
          tvQuotaLimit:tv.limit, tvQuotaDays:tv.days}),
      });
    }
    return permissions;
  }
  async servers(kind: DiscoverKind) {
    return v.parse(
      v.array(serverSchema),
      await this.call(`/service/${kind === 'movie' ? 'radarr' : 'sonarr'}`)
    );
  }
  async requests(offset = 0, all = false, verifiedAccount?:SeerrUser) {
    const me = verifiedAccount ? v.parse(userSchema,verifiedAccount) : await this.user();
    if(this.userId!==undefined&&me.id!==this.userId)
      throw new ProviderActionError('The linked request account changed.','permission');
    if (all && !seerrAllows(me.permissions, SeerrPermission.MANAGE_REQUESTS))
      throw new ProviderActionError(
        'You do not have permission to manage other users’ requests.',
        'permission'
      );
    const page=v.parse(
      v.object({
        results: v.array(requestSchema),
        pageInfo: v.optional(
          v.object({ results: v.optional(v.number()), pages: v.optional(v.number()) })
        ),
      }),
      await this.call(
        `/request?take=100&skip=${offset}&sort=added${all ? '' : `&requestedBy=${me.id}`}`
      )
    );
    if(page.results.length>100||new Set(page.results.map(item=>item.id)).size!==page.results.length||
      !all&&page.results.some(item=>item.requestedBy&&item.requestedBy.id!==me.id))
      throw new Error('Seerr returned an unexpected request page.');
    return page;
  }
  async details(kind: DiscoverKind, tmdbId: number) {
    return v.parse(
      v.object({
        id: v.number(),
        seasons: v.optional(
          v.array(v.object({ seasonNumber: v.number(), episodeCount: v.number() })),
          []
        ),
        mediaInfo: v.optional(
          v.object({
            id: v.optional(v.number()),
            // Where it is in Radarr or Sonarr, and in Jellyfin.
            serviceUrl: v.nullish(v.string()),
            serviceUrl4k: v.nullish(v.string()),
            mediaUrl: v.nullish(v.string()),
            status: v.number(),
            status4k: v.optional(v.number()),
            requests: v.optional(v.array(requestSchema), []),
            seasons: v.optional(
              v.array(
                v.object({
                  seasonNumber: v.number(),
                  status: v.number(),
                  status4k: v.optional(v.number()),
                })
              ),
              []
            ),
          })
        ),
      }),
      await this.call(`/${kind === 'show' ? 'tv' : 'movie'}/${tmdbId}`)
    );
  }
  async create(scope: RequestScope, beforeSubmit?: (units: number) => Promise<void>) {
    const me = await this.user();
    if (this.userId !== undefined && me.id !== this.userId)
      throw new ProviderActionError('The linked request account changed.', 'identity');
    if (!canRequest(me.permissions, scope.kind, scope.is4k))
      throw new ProviderActionError(
        'You do not have permission to request this version.',
        'permission'
      );
    const details = await this.details(scope.kind, scope.tmdbId);
    if (details.id !== scope.tmdbId)
      throw new ProviderActionError('Seerr returned a different title.', 'identity');
    const requests = details.mediaInfo?.requests || [];
    const scopeSeasons = [...new Set(scope.seasons)];
    const active = requests.filter(r => requestClaimsQuality(r, scope.is4k));
    // A prior successful delivery can be recovered only from this user's matching receipt.
    if (
      scope.kind === 'show' &&
      (!scopeSeasons.length ||
        scopeSeasons.some(
          (n) =>
            !Number.isSafeInteger(n) ||
            n < 0 ||
            !details.seasons.some((s) => s.seasonNumber === n && s.episodeCount > 0)
        ))
    )
      throw new ProviderActionError(
        'Choose at least one valid season to request.',
        'invalid-request'
      );
    const own = active.filter(r => r.requestedBy?.id === me.id &&
      (scope.kind === 'movie' || r.seasons.length === scopeSeasons.length &&
        scopeSeasons.every(n => r.seasons.some(s => s.seasonNumber === n))));
    let existing = own.find(r => (r.serverId ?? undefined) === scope.serverId);
    if (!existing && own.some(r => r.serverId == null || scope.serverId === undefined)) {
      // Seerr uses null for implicit routing. Match it to an explicit backend only
      // after checking the current default for this quality, including server ID zero.
      const servers = await this.servers(scope.kind);
      const defaultId = servers.find(s => s.is4k === scope.is4k && s.isDefault)?.id;
      existing = own.find(r => defaultId !== undefined &&
        (r.serverId ?? defaultId) === (scope.serverId ?? defaultId));
    }
    if (existing) return {request:existing, seasons:scopeSeasons};
    const covered = () => new ProviderActionError(requestDeliveryMessages['request-covered'], 'request-covered');
    if (scope.kind === 'movie' && active.length) throw covered();
    const seasons = remainingSeasons(scopeSeasons, requests, scope.is4k).filter(
      (n) =>
        !details.mediaInfo?.seasons.some(
          (s) => s.seasonNumber === n && seerrSeasonCoverage(scope.is4k ? s.status4k : s.status)
        )
    );
    if (scope.kind === 'show' && !seasons.length) throw covered();
    if (
      scope.kind === 'movie' &&
      (scope.is4k ? details.mediaInfo?.status4k : details.mediaInfo?.status) === 5
    )
      throw covered();
    await beforeSubmit?.(scope.kind === 'show' ? seasons.length : 1);
    const response = await this.call('/request', {
      method: 'POST',
      body: JSON.stringify({
        mediaType: scope.kind === 'show' ? 'tv' : 'movie',
        mediaId: scope.tmdbId,
        is4k: scope.is4k,
        serverId: scope.serverId,
        ...(scope.kind === 'show' ? { seasons } : {}),
      }),
    });
    // Seerr returns this message with HTTP 202 when the seasons became covered after preflight.
    if (scope.kind === 'show' && response && typeof response === 'object' &&
        'message' in response && response.message === 'No seasons available to request' &&
        !('id' in response) && !('status' in response))
      throw covered();
    const receipt = v.parse(v.pipe(requestSchema,v.check(r => Number.isSafeInteger(r.id) && r.id>0 &&
      (!r.requestedBy || r.requestedBy.id===me.id) && (!r.media || r.media.tmdbId===scope.tmdbId) &&
      (!r.type || r.type===(scope.kind==='show'?'tv':'movie')) &&
      (r.serverId==null || scope.serverId===undefined || r.serverId===scope.serverId) &&
      (!response || typeof response!=='object' || !('is4k' in response) || r.is4k===scope.is4k) &&
      r.seasons.every(s=>seasons.includes(s.seasonNumber)), 'Expected a receipt for the submitted request.')),response);
    return {request:receipt, seasons:receipt.seasons.length ? receipt.seasons.map(s=>s.seasonNumber) : seasons};
  }
  /** The requests of others that have any of it, each with what of it. For a show only the seasons that were asked about, and each of them once. */
  async claims(scope: Pick<RequestScope, 'kind' | 'tmdbId' | 'is4k' | 'seasons'>, mine: number) {
    const { mediaInfo } = await this.details(scope.kind, scope.tmdbId), left = new Set(scope.seasons);
    return (mediaInfo?.requests ?? []).filter((one) => requestClaimsQuality(one, scope.is4k) && one.requestedBy?.id !== mine).flatMap((request) => {
      if (scope.kind === 'movie') return [{ request, seasons: [] as number[] }];
      const seasons = request.seasons.map((season) => season.seasonNumber).filter((season) => left.delete(season));
      return seasons.length ? [{ request, seasons }] : [];
    }).slice(0, scope.kind === 'movie' ? 1 : undefined);
  }
  /** Reports a problem. Seerr has no key against doubles, so one of this account that says the very same is taken for it. */
  async report(scope: SeerrIssueScope, me: number) {
    const { results } = v.parse(v.object({ results: v.array(issueSchema) }), await this.call(`/issue?${new URLSearchParams({ take: '20', skip: '0', sort: 'added', filter: 'all', createdBy: String(me) })}`));
    const same = results.find((one) => one.media?.id === scope.mediaId && one.issueType === scope.kind && one.comments.some(({ message }) => message === scope.message));
    return same ?? v.parse(issueSchema, await this.call('/issue', {
      method: 'POST',
      body: JSON.stringify({ issueType: scope.kind, message: scope.message, mediaId: scope.mediaId, problemSeason: scope.season, problemEpisode: scope.episode }),
    }));
  }
  /** The issues that changed last, first. Who wrote which comment only comes with one by itself. */
  async issues(skip: number, take: number) {
    return v.parse(v.object({ results: v.array(issueSchema) }), await this.call(`/issue?${new URLSearchParams({ take: String(take), skip: String(skip), sort: 'modified', filter: 'all' })}`)).results;
  }
  async issue(id: number) {
    return v.parse(issueSchema, await this.call(`/issue/${id}`));
  }
  async comment(id: number, message: string) {
    return v.parse(issueSchema, await this.call(`/issue/${id}/comment`, { method: 'POST', body: JSON.stringify({ message }) }));
  }
  async settle(id: number, open: boolean) {
    return v.parse(issueSchema, await this.call(`/issue/${id}/${open ? 'open' : 'resolved'}`, { method: 'POST' }));
  }
  /** Takes a movie or a whole show away for good, files and all. Radarr or Sonarr forgets it too, so that it can be asked for again. */
  async removeMovie(mediaId: number, is4k: boolean) {
    await this.call(`/media/${mediaId}/file?is4k=${is4k}`, { method: 'DELETE' });
  }
  async requestDetails(requestId: number) {
    return v.parse(requestSchema, await this.call(`/request/${requestId}`));
  }
  /** One request with what is being fetched for it right now. */
  async moving(requestId: number) {
    const answer = await this.call(`/request/${requestId}`), request = v.parse(requestSchema, answer), { media } = v.parse(movingSchema, answer);
    return { request, downloads: (request.is4k ? media?.downloadStatus4k : media?.downloadStatus) ?? [] };
  }
  /** The free room in bytes where one of its servers keeps things. Unknown when it doesn't say. */
  async freeRoom(kind: DiscoverKind, serverId: number) {
    const { rootFolders } = v.parse(v.object({ rootFolders: v.optional(v.array(v.object({ freeSpace: v.nullish(v.number()) })), []) }), await this.call(`/service/${kind === 'movie' ? 'radarr' : 'sonarr'}/${serverId}`));
    const free = rootFolders.flatMap(({ freeSpace }) => (freeSpace ? [freeSpace] : []));
    return free.length ? Math.max(...free) : undefined;
  }
  /** Other seasons in a request that still waits for an answer. Seerr can't change its quality. */
  async change(requestId: number, seasons: number[]) {
    const answer = await this.call(`/request/${requestId}`), request = v.parse(requestSchema, answer), kept = v.parse(keptSchema, answer);
    if (request.status !== 1) throw new ProviderActionError('This request was answered already.', 'invalid-request');
    const now = request.seasons.map((season) => season.seasonNumber);
    if (now.length === seasons.length && seasons.every((season) => now.includes(season))) return seasons;
    const changed = await this.call(`/request/${requestId}`, {
      method: 'PUT',
      body: JSON.stringify({
        mediaType: 'tv', seasons, serverId: request.serverId ?? undefined, profileId: kept.profileId ?? undefined, rootFolder: kept.rootFolder ?? undefined,
        languageProfileId: kept.languageProfileId ?? undefined, tags: kept.tags ?? undefined,
      }),
    });
    const saved = v.safeParse(requestSchema, changed);
    // Without a request in the answer nothing was left to ask for, and Seerr kept what it had.
    if (!saved.success) throw new ProviderActionError(requestDeliveryMessages['request-covered'], 'request-covered');
    return saved.output.seasons.length ? saved.output.seasons.map((season) => season.seasonNumber) : seasons;
  }
  async manage(requestId: number, action: 'cancel' | 'approve' | 'decline') {
    const me = await this.user();
    let request: SeerrRequest;
    try {
      request = v.parse(requestSchema, await this.call(`/request/${requestId}`));
    } catch (error) {
      if (action === 'cancel' && (error as { status?: number }).status === 404) return;
      throw error;
    }
    const manager = seerrAllows(me.permissions, SeerrPermission.MANAGE_REQUESTS);
    if (
      action === 'cancel'
        ? !manager && (request.requestedBy?.id !== me.id || request.status !== 1)
        : !manager
    )
      throw new ProviderActionError(
        'You do not have permission to change this request.',
        'permission'
      );
    if (
      (action === 'approve' && request.status === 2) ||
      (action === 'decline' && request.status === 3)
    )
      return;
    await this.call(`/request/${requestId}${action === 'cancel' ? '' : `/${action}`}`, {
      method: action === 'cancel' ? 'DELETE' : 'POST',
    });
  }
  /** Sends one that failed on its way again. Seerr takes no second request beside it, and lets only whoever manages requests do this. */
  async retry(requestId: number) {
    await this.call(`/request/${requestId}/retry`, { method: 'POST' });
  }
}
