import type { RequestPriority } from '#lib/server/security/request-priority.js';

export const jobPurposes = ['playback', 'interactive', 'bootstrap', 'manual', 'live', 'scheduled'] as const;
export type JobPurpose = typeof jobPurposes[number];

/** One visible bound for task-card commands and their server selection. */
export const taskControlLimit = 100;
/** Match the existing persistent-failure notification threshold. */
export const taskRetryAttentionAttempts = 3;

/** Scheduling scope does not determine whose work a job represents. */
export function jobIdentityScope(kind: string): 'account' | 'instance' {
  return ['jellyfin.library', 'jellyfin.streams', 'jellyfin.updates', 'tmdb.refresh', 'tmdb.recommendations', 'igdb.recommendations', 'igdb.steam-metadata','igdb.game-credits', 'trakt.air-schedule'].includes(kind)
    ? 'instance' : 'account';
}

export function purposePriority(purpose: JobPurpose): RequestPriority {
  return purpose === 'playback' || purpose === 'bootstrap' ? 0
    : purpose === 'interactive' || purpose === 'manual' ? 1 : purpose === 'live' ? 2 : 3;
}

export function readJobPurpose(payload: Record<string, unknown>, fallback: JobPurpose): JobPurpose {
  return jobPurposes.includes(payload._jobPurpose as JobPurpose) ? payload._jobPurpose as JobPurpose : fallback;
}

export function promotedPurpose(current: JobPurpose, requested: JobPurpose): JobPurpose {
  return purposePriority(requested) < purposePriority(current) ? requested : current;
}
