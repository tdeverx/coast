import { error } from '@sveltejs/kit';
import { forgetKept } from '#lib/media/kept-artwork.js';
import type { RequestHandler } from './$types';

/** Someone asks their browser to forget the pictures it kept. Nothing on the server changes. */
export const DELETE: RequestHandler = ({ locals }) => {
  if (!locals.user) error(401, 'Sign in to continue.');
  return new Response(null, { status: 204, headers: { 'Clear-Site-Data': forgetKept } });
};
