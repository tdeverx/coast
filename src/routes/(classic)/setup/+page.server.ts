import { authArtwork } from '#lib/auth/artwork.server.js';
import * as v from 'valibot';
import type { PageServerLoad, Actions } from './$types';
import { fail, redirect } from '@sveltejs/kit';
import { makeOwner, useTmdb } from '#lib/server/auth/arrival.server.js';
import { AppError } from '#lib/server/security/errors.js';
export const load = (async ({ locals, url }) => {
  if (!locals.setup && !locals.user) redirect(303, '/login');
  const admin = locals.user?.role === 'admin';
  const complete = !locals.setup && !locals.needsTmdb;
  const requested = url.searchParams.get('step');
  if (complete && (!admin || !['admin', 'catalogue', 'start'].includes(requested ?? ''))) redirect(303, '/for-you');
  const step = locals.setup ? 'admin' : !admin ? 'blocked' : requested === 'admin' ? 'admin'
    : locals.needsTmdb || requested === 'catalogue' ? 'catalogue' : 'start';
  return { accountRequired: locals.setup, catalogueRequired: locals.needsTmdb,
    adminName: admin ? locals.user?.username : undefined, step, authArtwork: await authArtwork() };
}) satisfies PageServerLoad;
export const actions = {
  account: async (event) => {
    if (!event.locals.setup) return fail(409, {error: 'Coast is already configured.'});
    try { await makeOwner(event, async () => Object.fromEntries(await event.request.formData())); }
    catch (e) { return fail(e instanceof AppError ? e.status : 400, { error: v.isValiError(e) ? e.issues[0].message : e instanceof Error ? e.message : 'Setup could not be completed.' }); }
    redirect(303, event.locals.needsTmdb === false ? '/setup?step=start' : '/setup');
  },
  tmdb: async (event) => {
    try { await useTmdb(event, (await event.request.formData()).get('tmdbCredential'));
    } catch (cause) {
      return fail(cause instanceof AppError ? cause.status : 400, {
        error:cause instanceof AppError ? cause.message : 'Coast could not connect to TMDB.',
      });
    }
    redirect(303,'/setup?step=start');
  },
} satisfies Actions;
