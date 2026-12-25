import { requireAnalyticsAdmin } from '#lib/analytics/access.server.js';
import { AppError } from '#lib/server/security/errors.js';
import { readJsonBody } from '#lib/server/security/request-body.js';
import { analyticsPolicy, changeAnalyticsPolicy } from '#lib/analytics/policy.server.js';
import type { RequestHandler } from './$types';

const headers = { 'cache-control': 'private, no-store', Vary: 'Cookie' };

const handlePolicy: RequestHandler = async ({ locals, request }) => {
  try {
    requireAnalyticsAdmin(locals.user, request.method === 'PATCH' ? 'change' : 'view');
    const policy = request.method === 'PATCH'
      ? await changeAnalyticsPolicy(await readJsonBody(request, 1024, false))
      : await analyticsPolicy();
    return Response.json(policy, { headers });
  } catch (cause) {
    if (cause instanceof AppError) {
      return Response.json({ error: cause.message, code: cause.code }, { status: cause.status, headers });
    }
    throw cause;
  }
};

export { handlePolicy as GET, handlePolicy as PATCH };
