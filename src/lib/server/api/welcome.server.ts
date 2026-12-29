import { skip, visit, week } from '#lib/welcome/service.server.js';
import type { ApiContext } from './context.server';

/** Coming back: being here, being done with the greeting, and what the last week went to. */
export async function handleWelcome({ user, path, method, request }: ApiContext): Promise<Response | undefined> {
  if (path[0] !== 'welcome' || path.length !== 2) return undefined;
  const [, what] = path;
  if (method === 'POST' && what === 'visit') return Response.json({ away: await visit(user.id) });
  if (method === 'POST' && what === 'skip') { await skip(user.id); return Response.json({ ok: true }); }
  if (method === 'GET' && what === 'week') return Response.json(await week(user.id, request.signal), { headers: { 'Cache-Control': 'private, no-store' } });
}
