// What the server's admins get to. One answer for all admins together, set by the owner, who gets everywhere.
export const adminAreas = ['people', 'requests', 'automations', 'services', 'server', 'titles'] as const;
export type AdminArea = (typeof adminAreas)[number];
export const adminLevels = ['hidden', 'view', 'change'] as const;
export type AdminLevel = (typeof adminLevels)[number];
export type AdminAreas = Record<AdminArea, AdminLevel>;
/** What admins could do before there was an owner: everything. An update changes nobody's access by itself. */
export const openAreas: AdminAreas = { people: 'change', requests: 'change', automations: 'change', services: 'change', server: 'change', titles: 'change' };

type Someone = { id?: string; role: string; owner?: boolean };
/** How far someone gets into an area. */
export function levelOf(who: Someone | null | undefined, areas: AdminAreas, area: AdminArea): AdminLevel {
  if (who?.role !== 'admin') return 'hidden';
  return who.owner ? 'change' : areas[area];
}
/** Whether someone may change how a title looks for everyone, or which book an audiobook is. `areas` is what the owner lets admins get to, as it came with them. */
export const mayTitles = (who: { role?: string; owner?: boolean; areas?: AdminAreas } | null | undefined) => !!who?.role && levelOf({ role: who.role, owner: who.owner }, who.areas ?? openAreas, 'titles') === 'change';
export const reaches = (level: AdminLevel, needed: AdminLevel) => adminLevels.indexOf(level) >= adminLevels.indexOf(needed);
/** Whether `who` may change `whom`. Only the owner changes an admin, and nobody changes the owner. */
export function mayChange(who: Someone, areas: AdminAreas, whom: Someone): boolean {
  if (whom.owner) return false;
  if (who.owner) return true;
  return levelOf(who, areas, 'people') === 'change' && whom.role !== 'admin';
}
/** Whether `who` may make a member an admin. The owner's alone, until the owner lets the admins. */
export const mayMakeAdmin = (who: Someone, areas: AdminAreas, admins: boolean) => !!who.owner || (admins && levelOf(who, areas, 'people') === 'change');
