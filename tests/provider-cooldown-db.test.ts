import { afterAll, expect, test } from 'bun:test';
import { getDb, getSql, closeDb } from '../src/lib/server/db';
import { createFirstAdmin } from '../src/lib/server/auth';
import { createApiToken } from '../src/lib/server/public-api/tokens.server';
import { createWebhook, emitWebhook } from '../src/lib/server/public-api/webhooks.server';
import { registerActionHandler, runQueueOnce } from '../src/lib/server/queue';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
afterAll(async () => { if (process.env.COAST_DB_TEST === '1') await closeDb(); });

run('an unsent cooldown releases a job until Retry-After without spending webhook delivery attempts', async () => {
  const owner = (await createFirstAdmin({ username: 'cooldown-fixture', password: 'Cooldown-fixture-pass!' })).user;
  const credential = await createApiToken(owner, { name: 'Events', scopes: ['webhooks:manage'] });
  await getDb().transaction(tx => createWebhook(tx, owner.id, credential.id,
    { url: 'https://example.com/events', events: ['tracking.changed'] }));
  await getDb().transaction(tx => emitWebhook(tx, owner.id, 'tracking.changed', { action: 'watch' }));
  let dispatched = 0;
  registerActionHandler('webhook.deliver', async () => {
    dispatched++;
    throw new ProviderHttpError(429, 120, undefined, dispatched === 1);
  });
  const sql = getSql();
  const before = Date.now();
  expect(await runQueueOnce()).toBe(true);
  let [job] = await sql`select id,state,attempts,payload,next_attempt_at from outbox_actions where kind='webhook.deliver'`;
  expect(job.state).toBe('pending');
  expect(job.attempts).toBe(1);
  expect(job.payload._webhookAttemptBase).toBe(1);
  expect(job.next_attempt_at.getTime()).toBeGreaterThanOrEqual(before + 120_000);
  expect(dispatched).toBe(1);
  // An ordinary upstream response consumes a delivery attempt; the prior
  // unsent deferral retains its credit and the worker claim stays monotonic.
  await sql`update outbox_actions set next_attempt_at=now() where id=${job.id}`;
  expect(await runQueueOnce()).toBe(true);
  [job] = await sql`select id,state,attempts,payload from outbox_actions where id=${job.id}`;
  expect(job.state).toBe('pending');
  expect(job.attempts).toBe(2);
  expect(job.payload._webhookAttemptBase).toBe(1);
  expect(dispatched).toBe(2);
  // With only a current lease in the queue, an idle poll does no work.
  await sql`update outbox_actions set state='running',locked_at=now() where id=${job.id}`;
  expect(await runQueueOnce()).toBe(false);
  // The same probe must allow stale lease recovery even with no pending job.
  await sql`update outbox_actions set locked_at=now()-interval '6 minutes' where id=${job.id}`;
  expect(await runQueueOnce()).toBe(true);
  expect(dispatched).toBe(3);
});
