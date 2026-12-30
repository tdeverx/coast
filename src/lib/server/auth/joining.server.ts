// Whoever joins by an invite is in its group from then on, so what the group gives reaches them now and later.
import * as v from 'valibot';
import type { SQL } from 'bun';
import { inviteDefaultsSchema, type InviteDefaults } from '#lib/auth/invites.js';
import { joining, rightOf, type RightValue } from '#lib/auth/rights.js';
import type { FeaturePermissions } from '#lib/features.js';

type Own = { right: string; value: RightValue }[];
type Invite = { created_by: string | null; defaults: InviteDefaults | null; preset_id: string | null; own_rights: string[] | null };
/** What the new account starts with. Without a group it is what the invite itself says. */
export async function joiningGroup(sql: SQL, invite: Invite | undefined) {
  const defaults = invite?.defaults ? v.parse(inviteDefaultsSchema, invite.defaults) : null;
  const [group] = defaults && invite?.preset_id ? await sql<{ id: string; defaults: InviteDefaults; features: FeaturePermissions }[]>`select id, defaults, features from invite_presets where id = ${invite.preset_id} for share` : [];
  if (!defaults || !group) return { defaults, access: defaults?.access ?? {}, permissions: {}, shares: !!defaults?.sharingGrant, group: null, own: [] as Own };
  const { sheet, own } = joining({ defaults: v.parse(inviteDefaultsSchema, group.defaults), features: group.features }, defaults, invite!.own_rights);
  // Being kept to the libraries goes with the Jellyfin account, and that one is made as the invite says.
  const { libraryOnly: _, ...access } = sheet.defaults.access;
  return { defaults, access: { ...access, ...(defaults.access.libraryOnly && { libraryOnly: true }) }, permissions: sheet.features, shares: !!sheet.defaults.sharingGrant, group: group.id, own };
}
/** Keeps what is theirs alone as something else than their group. There is nothing to go back to but the group, so nothing is kept of before. */
export async function keepOwn(sql: SQL, userId: string, own: Own, by: string | null) {
  for (const { right, value } of own) await sql`insert into access_exceptions(user_id, "right", value, created_by) values(${userId}, ${right}, ${JSON.stringify(value)}::jsonb, ${by}) on conflict (user_id, "right") do nothing`;
}
/** Once Coast made their Jellyfin account: what the invite alone said about that one is theirs too. Only on the group's own server, because the group says nothing about another. */
export async function keepOwnJellyfin(sql: SQL, userId: string) {
  const [row] = await sql<(Invite & { group: InviteDefaults })[]>`select i.created_by, i.defaults, i.own_rights, i.preset_id, g.defaults as "group"
    from invite_claims claim join registration_invites i on i.id = claim.invite_id join users u on u.id = claim.user_id join invite_presets g on g.id = i.preset_id and g.id = u.group_id
    join onboarding_provisioning p on p.user_id = u.id left join provider_connections theirs on theirs.id = p.connection_id left join provider_connections source on source.id = (g.defaults->>'connectionId')::uuid
    where claim.user_id = ${userId} and i.defaults is not null and g.defaults->>'account' <> 'coast'
      and coalesce((g.defaults->>'serverId')::uuid, source.instance_id, (g.defaults->>'connectionId')::uuid) = coalesce(p.authority_instance_id, theirs.instance_id)`;
  if (!row) return;
  const { own } = joining({ defaults: v.parse(inviteDefaultsSchema, row.group), features: {} }, v.parse(inviteDefaultsSchema, row.defaults), row.own_rights, true);
  await keepOwn(sql, userId, own.filter(({ right }) => rightOf(right)?.managed), row.created_by);
}
