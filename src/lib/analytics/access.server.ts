import { requireAdmin, type SessionUser } from '#lib/server/auth/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { canViewAnalytics } from './access';

export function requireAnalyticsAdmin(actor: SessionUser | null | undefined) {
  const admin = requireAdmin(actor);
  if (!canViewAnalytics(admin)) {
    throw new AppError(403, 'Coast Administrator access is required.', 'coast_admin_required');
  }
  return admin;
}
