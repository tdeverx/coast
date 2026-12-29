import { error } from '@sveltejs/kit';
import { personShelf } from '#lib/catalogue/details.server.js';
import { providerReadFailure } from '#lib/server/api/provider-read.server.js';

export const GET = async ({ locals, params, request }) => {
  if (!locals.user) error(401, 'Sign in to view credits.');
  const id = Number(params.id);
  if (!Number.isSafeInteger(id) || id < 1) error(400, 'Invalid person.');
  try { return Response.json(await personShelf(locals.user.id, id)); } catch (cause) { return providerReadFailure(cause, request.signal); }
};
