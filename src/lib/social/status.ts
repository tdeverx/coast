export const statusPreferences = ['automatic', 'away', 'busy', 'invisible'] as const;
/** Open is Online that friends may join without an invite. The classic interface cannot set it and shows it as Online. */
export const storedStatusPreferences = [...statusPreferences, 'open'] as const;
export type StatusPreference = typeof storedStatusPreferences[number];
/** Busy with an end, or none when `until` is null. `was` is what comes back after. It stays behind once that is over, to say what came meanwhile. */
export type Busy = { since: string; until: string | null; was: StatusPreference };
export type ActivityStatus = 'online' | 'away' | 'busy' | 'offline';
export const statusLabels = { online: 'Online', away: 'Away', busy: 'Busy', offline: 'Offline' } as const;
export const preferenceLabels = { automatic: 'Online', away: 'Away', busy: 'Busy', invisible: 'Invisible', open: 'Online' } as const;
export const IDLE_MS = 5 * 60_000;
export const OFFLINE_MS = 90_000;
export function activityStatus(preference: StatusPreference, heartbeatAt: number | null, activeAt: number | null, now: number): ActivityStatus {
  if (preference === 'invisible' || heartbeatAt === null || now - heartbeatAt >= OFFLINE_MS) return 'offline';
  if (preference !== 'automatic' && preference !== 'open') return preference;
  return activeAt !== null && now - activeAt < IDLE_MS ? 'online' : 'away';
}
