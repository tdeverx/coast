import type { RequestHandler } from './$types';
import { analyticsReport } from '#lib/analytics/report.server.js';
import { AppError } from '#lib/server/security/errors.js';

const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };

export const GET: RequestHandler = async ({ locals, url }) => {
  try {
    const report = await analyticsReport(locals.user, url.searchParams);
    return Response.json(report, { headers });
  } catch (cause) {
    if (cause instanceof AppError) {
      return Response.json({ error: cause.message, code: cause.code }, { status: cause.status, headers });
    }
    throw cause;
  }
};
