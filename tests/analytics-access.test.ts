import { expect, test } from 'bun:test';
import type { SessionUser } from '../src/lib/server/auth';
import { managedRoute } from '../src/lib/server/auth/managed-library.server';
import { reportContext } from '../src/lib/analytics/report-context.server';
import { GET as getReport } from '../src/routes/api/v1/analytics/+server';
import { GET as getDiagnostics } from '../src/routes/api/v1/diagnostics/+server';
import { GET as getPolicy, PATCH as changePolicy } from '../src/routes/api/v1/analytics/policy/+server';

const member: SessionUser = { id: crypto.randomUUID(), username: 'member', email: null, role: 'user', settings: {} };
const admin: SessionUser = { ...member, id: crypto.randomUUID(), role: 'admin' };

test('every analytics read scope and the collection policy require an unrestricted admin session', async () => {
  for (const actor of [null, member, { ...admin, access: { libraryOnly: true } }]) {
    const expectedStatus = actor ? 403 : 401;
    for (const query of ['', 'scope=personal', 'scope=admin', 'report=title&workId=bad-id']) {
      const url = new URL('https://coast.example/api/v1/analytics?' + query);
      const response = await getReport({ locals: { user: actor }, url } as Parameters<typeof getReport>[0]);
      expect(response.status).toBe(expectedStatus);
      expect(response.headers.get('cache-control')).toContain('no-store');
    }
    for (const method of ['GET', 'PATCH']) {
      const handler = method === 'GET' ? getPolicy : changePolicy;
      const request = new Request('https://coast.example/api/v1/analytics/policy', { method });
      const response = await handler({ locals: { user: actor }, request } as Parameters<typeof handler>[0]);
      expect(response.status).toBe(expectedStatus);
    }
  }
  expect(managedRoute('/api/v1/analytics', 'GET')).toBe(false);
  expect(managedRoute('/api/v1/analytics/policy', 'GET')).toBe(false);
  expect(managedRoute('/api/v1/analytics/events', 'POST')).toBe(true);
});

test('a home profile reports what went wrong in its browser, and never reads the log', async () => {
  for (const method of ['GET', 'POST']) expect(managedRoute('/api/v1/diagnostics', method)).toBe(true);
  expect(managedRoute('/api/v1/diagnostics', 'DELETE')).toBe(false);
  const ask = (user: SessionUser, query = '') => getDiagnostics({ locals: { user }, url: new URL('https://coast.example/api/v1/diagnostics' + query) } as Parameters<typeof getDiagnostics>[0]);
  const profile = { ...member, access: { libraryOnly: true } };
  expect(Object.keys(await (await ask(profile)).json())).toEqual(['level']);
  for (const user of [profile, { ...admin, access: { libraryOnly: true } }])
    expect(await Promise.resolve(ask(user, '?download')).catch(({ status }) => status)).toBe(403);
});

test('admin personal scope stays tied to the active profile while library scope can select a member', () => {
  expect(reportContext(admin, new URLSearchParams()).owner).toBe(admin.id);
  expect(reportContext(admin, new URLSearchParams('scope=admin')).owner).toBeNull();
  expect(reportContext(admin, new URLSearchParams({ scope: 'admin', profileId: member.id })).owner).toBe(member.id);
  expect(() => reportContext(admin, new URLSearchParams({ scope: 'personal', profileId: member.id }))).toThrow('another profile');
});
