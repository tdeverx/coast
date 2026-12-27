import { openDetailLink } from '#lib/server/detail-links.js';
import {error} from '@sveltejs/kit';
import * as v from 'valibot';
import {AppError} from '#lib/server/security/errors.js';
import {musicDetailData} from '#lib/music/detail.server.js';
import type {PageServerLoad} from './$types';
export const load:PageServerLoad=async({locals,params,url,depends})=>{
  if (locals.user) openDetailLink(url);
 depends('coast:tracking');
 try{return await musicDetailData(null,params.id,Number(url.searchParams.get('page')??1));}
 catch(cause){if(v.isValiError(cause))error(400,'Check the music identifier and page.');if(cause instanceof AppError)error(cause.status,cause.message);throw cause;}
};
