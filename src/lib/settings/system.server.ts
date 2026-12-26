import { listProviders } from '#lib/providers/instances.server.js';
import { requireAdmin, type SessionUser } from '#lib/server/auth/index.js';
import { getConfig, type CoastConfig } from '#lib/server/config.js';
import { sharedProviderFeatures } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';
import { policyPages, selectSettings } from './sections.js';

/** The same accounts the administrator settings pages let in. */
function requireSettingsAdmin(actor: SessionUser | null, area: 'server' | 'services') {
  const user = requireAdmin(actor, area, 'view');
  if (user.access?.libraryOnly) throw new AppError(403, 'This page requires Coast admin access.');
  return user;
}

type PolicyField = (typeof policyPages)[keyof typeof policyPages]['fields'][number];
type DiagnosticField = 'diagnosticLevel' | 'diagnosticMaxSizeMiB' | 'diagnosticMaxAgeDays';
export type SystemSettings = Pick<CoastConfig, PolicyField | DiagnosticField | 'developerMode'>;
const systemFields = [
  ...Object.values(policyPages).flatMap(({ fields }) => fields as readonly string[]),
  'diagnosticLevel', 'diagnosticMaxSizeMiB', 'diagnosticMaxAgeDays', 'developerMode',
];

/** What the policy, logging and developer pages edit, for an interface that has no page load for them. */
export async function systemSettings(actor: SessionUser | null): Promise<SystemSettings> {
  requireSettingsAdmin(actor, 'server');
  return selectSettings(await getConfig(), systemFields) as SystemSettings;
}

/** Every configured service, switched off or not, and which optional ones can be added. */
export async function integrationSettings(actor: SessionUser | null) {
  const user = requireSettingsAdmin(actor, 'services');
  const [features, providers] = await Promise.all([
    getConfig().then(config => sharedProviderFeatures(config)),
    listProviders(user.id, true),
  ]);
  return {
    gaming: features.experimentalGaming,
    comics: features.experimentalComics,
    providers: providers.map(({ id, provider, name, baseUrl, lanUrl, managementKeyConfigured, subtitleAuthority,
      configured, enabled, allowPrivateNetwork, linkedMediaInstanceId }) => ({
      id, provider, name, baseUrl, lanUrl, managementKeyConfigured, subtitleAuthority,
      configured, enabled, allowPrivateNetwork, linkedMediaInstanceId,
    })),
  };
}
export type IntegrationSettings = Awaited<ReturnType<typeof integrationSettings>>;
