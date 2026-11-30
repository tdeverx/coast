import { isHttpError, json } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { loadSettingsData } from '#lib/settings/data.server.js';
import { settingsCapability, settingsTarget, settingsTargetAllowed } from '#lib/settings/navigation.js';
import { getFeatureConfig } from '#lib/server/features.js';
import type { RequestHandler } from './$types';

const headers = { 'cache-control': 'private, no-store' };

export const GET: RequestHandler = async ({ locals, url }) => {
  try {
    const viewer = requireUser(locals.user);
    const target = settingsTarget(url.searchParams.get('target') ?? '', url);
    if (!target || target.profiles) return json({ error: 'Settings page not found.' }, { status: 404, headers });
    const capabilities = settingsCapability(target.section) ? (await getFeatureConfig(viewer.id)).features : undefined;
    if (!settingsTargetAllowed(target, viewer, capabilities))
      return json({ error: 'This settings page is unavailable to your account.' }, { status: 403, headers });
    return json(await loadSettingsData(viewer, target.section, new URL(target.href, url)), { headers });
  } catch (cause) {
    if (cause instanceof AppError) return json({ error: cause.message, code: cause.code }, { status: cause.status, headers });
    if (isHttpError(cause)) return json({ error: cause.body.message }, { status: cause.status, headers });
    throw cause;
  }
};
