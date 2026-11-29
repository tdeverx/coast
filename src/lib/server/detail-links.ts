import { error, redirect } from '@sveltejs/kit';
import { detailPanelUrl, mediaDetailTarget } from '#lib/media/detail-target.js';

/** Resolve a direct detail address through the same entry point as an in-app link. */
export function openDetailLink(url: URL): never {
  const target = mediaDetailTarget(url.pathname + url.search, url);
  if (!target) error(400, 'Choose a supported media detail link.');
  const destination = detailPanelUrl(new URL('/for-you', url), target.href);
  redirect(303, destination.pathname + destination.search);
}
