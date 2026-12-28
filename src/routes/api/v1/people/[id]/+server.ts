import { error } from '@sveltejs/kit';
import { personDetailData } from '#lib/catalogue/details.server.js';
import { providerReadFailure } from '#lib/server/api/provider-read.server.js';

/** Who someone is. What they were in is asked for page by page at `credits`. */
export const GET = async ({ locals, params, request }) => {
  if (!locals.user) error(401, 'Sign in to view people.');
  try { return Response.json((await personDetailData(locals.user.id, Number(params.id))).person); }
  catch (cause) { return providerReadFailure(cause, request.signal); }
};
