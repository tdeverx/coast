import { openDetailLink } from '#lib/server/detail-links.js';
import * as v from 'valibot';
import { error } from '@sveltejs/kit';
import {gameDetailData} from '#lib/games/detail.server.js';
import {AppError} from '#lib/server/security/errors.js';
import { DomainError } from '#lib/core/errors.js';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({locals, params, url, depends}) => {
  if (locals.user) openDetailLink(url);
  depends('coast:tracking');

  depends('coast:games');
  try {
    return await gameDetailData(null,params.id,url.searchParams.get('playthrough'),url.searchParams.get('version'));
  } catch (cause) {
    if (v.isValiError(cause)) error(400, 'Check the game and playthrough identifiers.');
    if (cause instanceof DomainError || cause instanceof AppError) error(cause.status, cause.message);
    throw cause;
  }
};
