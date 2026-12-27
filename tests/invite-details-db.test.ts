import { afterAll, beforeAll, expect, test } from 'bun:test';
import { closeDb, getSql } from '../src/lib/server/db';
import { createInvite, inviteDetails, inviteServers, revokeInvite } from '../src/lib/server/auth/invites.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const admin = { id: crypto.randomUUID(), username: 'details-admin', role: 'admin' as const, email: null, settings: {} }, member = { ...admin, id: crypto.randomUUID(), username: 'details-member', role: 'user' as const };
beforeAll(async () => { if (process.env.COAST_DB_TEST === '1') await getSql()`insert into users(id,username,role) values(${admin.id},'details-admin','admin'),(${member.id},'details-member','user')`; });
afterAll(async () => { if (process.env.COAST_DB_TEST === '1') await closeDb(); });

run('one invite says what it gives, how it went, and never its code', async () => {
  const { id, code } = await createInvite(admin, { label: 'Cousins', maxUses: 3, defaults: { membershipDays: 90 } });
  const made = await inviteDetails(admin, id);
  expect(made).toMatchObject({ id, label: 'Cousins', issuer: 'details-admin', issuerId: admin.id, status: 'active', account: 'coast', membershipDays: 90, claimCount: 0, maxUses: 3, hasSetupFailure: false, presetId: null });
  expect(JSON.stringify(made)).not.toContain(code);
  await getSql()`insert into invite_claims(invite_id,user_id,username,setup_failed_at) values(${id},${member.id},'details-member',now())`;
  await revokeInvite(admin, id);
  expect(await inviteDetails(admin, id)).toMatchObject({ status: 'revoked', hasSetupFailure: true });
});
run('only an admin can look at one, or at the servers for it', async () => {
  const { id } = await createInvite(admin, {});
  await expect(inviteDetails(member, id)).rejects.toThrow();
  await expect(inviteDetails(null, id)).rejects.toThrow();
  expect(() => inviteServers(member)).toThrow();
  await expect(inviteDetails(admin, crypto.randomUUID())).rejects.toThrow('Invite not found.');
});
