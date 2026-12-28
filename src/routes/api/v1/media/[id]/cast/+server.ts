import { error } from '@sveltejs/kit';
import { titlePeople } from '#lib/catalogue/details.server.js';
import { providerReadFailure } from '#lib/server/api/provider-read.server.js';

export const GET = async ({ locals, params, request }) => {
  if (!locals.user) error(401, 'Sign in to view the cast.');
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) error(400, 'Invalid title.');
  try { return Response.json(await titlePeople(locals.user.id, params.id, request.signal)); }
  catch (cause) { return providerReadFailure(cause, request.signal); }
};
