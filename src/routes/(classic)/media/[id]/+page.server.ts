import { managedDetails } from '#lib/server/auth/managed-library.server.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';
import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import * as v from 'valibot';
import { eq } from 'drizzle-orm';
import { openDetailLink } from '#lib/server/detail-links.js';
import { requireEnabledCategory } from '#lib/server/experimental.js';
import { publicDetails } from '#lib/social/public.server.js';
import {screenDetailChildren} from '#lib/media/detail-target.js';
import { getDb } from '#lib/server/db/index.js';
import { readingWorks } from '#lib/server/db/schema.js';

export const load = (async (event) => {
  const { locals, params, depends } = event;
  depends('coast:tracking');

  if (!v.is(v.pipe(v.string(), v.uuid()), params.id)) error(400, 'Check the media identifier.');
  if(locals.user?.access?.libraryOnly) {
    try {
      const [scoped, config] = await Promise.all([
        managedDetails(locals.user.id,params.id,event.url.searchParams.get('after')),
        getFeatureConfig(locals.user.id),
      ]);
      return {scoped, requests:config.features.requests};
    }
    catch(cause) { if(cause instanceof AppError)error(cause.status,cause.message); throw cause; }
  }
  if (locals.user) openDetailLink(event.url);

  const [reading] = await getDb().select({ kind: readingWorks.kind }).from(readingWorks).where(eq(readingWorks.id, params.id));
  if (reading) {
    try {
      requireEnabledCategory(await getFeatureConfig(null),reading.kind);
    } catch (cause) {
      if (cause instanceof AppError) error(cause.status,cause.message);
      throw cause;
    }
    error(401, 'Sign in to browse reading.');
  }

  const includeChildren = screenDetailChildren(event.url.searchParams.get('section'));
  const initial = {...await publicDetails(params.id,includeChildren),requestable:false};
  return {...initial,enhancement:Promise.resolve(initial)};
}) satisfies PageServerLoad;
