import { error, redirect } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/index.js';
import { detailPanelUrl } from '#lib/media/detail-target.js';
import { settingsCapability, settingsTarget, settingsTargetAllowed } from '#lib/settings/navigation.js';
import { getFeatureConfig } from '#lib/server/features.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
  const viewer = requireUser(locals.user);
  const address = new URL(url);
  address.searchParams.delete('panel');
  const target = settingsTarget(address.href, url);
  if (!target) error(404, 'Settings page not found.');
  const capabilities = settingsCapability(target.section) ? (await getFeatureConfig(viewer.id)).features : undefined;
  if (!settingsTargetAllowed(target, viewer, capabilities))
    error(403, 'This settings page is unavailable to your account.');
  const destination = detailPanelUrl(new URL(viewer.access?.libraryOnly ? '/library' : '/for-you', url), target.href);
  redirect(303, destination.pathname + destination.search);
};
