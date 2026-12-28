import { error, isHttpError } from '@sveltejs/kit';
import { personDetailData } from '#lib/catalogue/details.server.js';
import { AppError } from '#lib/server/security/errors.js';

/** Who someone is. What they were in is asked for page by page at `credits`. */
export const GET = async ({ locals, params }) => {
  if (!locals.user) error(401, 'Sign in to view people.');
  try { return Response.json((await personDetailData(locals.user.id, Number(params.id))).person); }
  catch (cause) {
    if (cause instanceof AppError) return Response.json({ error: cause.message, code: cause.code }, { status: cause.status });
    if (isHttpError(cause)) return Response.json({ error: cause.body.message, code: 'request_failed' }, { status: cause.status });
    throw cause;
  }
};
