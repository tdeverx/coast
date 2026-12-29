import { anotherCopy } from '#lib/reports/copy.server.js';
import { oneReport, ownReports, reportAbout, reportLinks, waitingReports } from '#lib/reports/read.server.js';
import { report, step } from '#lib/reports/service.server.js';
import { AppError } from '#lib/server/security/errors.js';
import { uuid, type ApiContext } from './context.server';

/** Something is wrong with a title: telling it, having it too, and looking after it. */
export async function handleReports({ user, path, method, url, body, request }: ApiContext): Promise<Response | undefined> {
  if (path[0] !== 'reports') return undefined;
  const [, what, more] = path;
  if (method === 'GET' && path.length === 2) {
    if (what === 'mine') return Response.json(await ownReports(user));
    if (what === 'waiting') return Response.json(await waitingReports(user));
    if (what === 'about') return Response.json(await reportAbout(user, uuid(url.searchParams.get('id'))));
    return Response.json(await oneReport(user, uuid(what)));
  }
  if (method === 'GET' && path.length === 3 && more === 'links') return Response.json(await reportLinks(user, uuid(what)));
  if (method === 'POST' && path.length === 1) return Response.json(await report(user, body, request.headers.get('user-agent')));
  if (method === 'POST' && path.length === 3 && more === 'copy') {
    await anotherCopy(user, uuid(what));
    return Response.json({ ok: true });
  }
  if (method === 'POST' && path.length === 2) return Response.json(await step(user, uuid(what), body));
  throw new AppError(404, 'Action not found.');
}
