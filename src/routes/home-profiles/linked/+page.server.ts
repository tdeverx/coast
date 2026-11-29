import { error, fail } from '@sveltejs/kit';
import { getSql } from '#lib/server/db/index.js';
import { unlinkHomeMember } from '#lib/server/auth/home-profiles.server.js';
import { AppError } from '#lib/server/security/errors.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({locals}) => {
  if (!locals.user || locals.home?.profileId || locals.home?.choosing)
    error(403,'Sign in directly to your Coast account to change home links.');
  const homes = await getSql()<{id:string;name:string}[]>`
    SELECT p.id,coalesce(nullif(owner.settings#>>'{profile,displayName}',''),owner.username) AS name
    FROM home_profiles p JOIN users owner ON owner.id=p.owner_id JOIN users member ON member.id=p.member_id
    WHERE p.member_id=${locals.user.id} AND member.password_hash IS NOT NULL ORDER BY p.created_at,p.id
  `;
  return {homes};
};

export const actions = {
  default: async ({locals,request}) => {
    if (!locals.user || locals.home?.profileId || locals.home?.choosing)
      return fail(403,{error:'Sign in directly to your Coast account to change home links.'});
    try {
      await unlinkHomeMember(locals.user,(await request.formData()).get('id'),true);
      return {saved:true};
    } catch (cause) {
      if (cause instanceof AppError) return fail(cause.status,{error:cause.message});
      throw cause;
    }
  },
} satisfies Actions;
