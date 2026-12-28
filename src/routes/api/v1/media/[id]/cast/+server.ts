import { error, isHttpError } from '@sveltejs/kit';
import { titlePeople } from '#lib/catalogue/details.server.js';
import { AppError } from '#lib/server/security/errors.js';

export const GET = async ({ locals, params, request }) => {
  if (!locals.user) error(401, 'Sign in to view the cast.');
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) error(400, 'Invalid title.');
  try { return Response.json(await titlePeople(locals.user.id, params.id, request.signal)); }
  catch (cause) {
    if (cause instanceof AppError) return Response.json({ error: cause.message, code: cause.code }, { status: cause.status });
    if (isHttpError(cause)) return Response.json({ error: cause.body.message, code: 'request_failed' }, { status: cause.status });
    throw cause;
  }
};
