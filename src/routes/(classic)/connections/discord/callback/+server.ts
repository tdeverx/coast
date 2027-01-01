import { error, redirect } from '@sveltejs/kit';
import { landDiscord } from '#lib/server/auth/discord.server.js';
import { AppError } from '#lib/server/security/errors.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
  event.setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
  let to: string;
  try { to = await landDiscord(event); } catch (cause) { if (cause instanceof AppError) error(cause.status, cause.message); throw cause; }
  redirect(303, to);
};
