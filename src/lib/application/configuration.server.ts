import { featureValues, hasWithdrawnFeatures, type FeatureValues } from '#lib/features.js';
import { queueFeatureTransition } from './feature-transition.server';
import * as v from 'valibot';
import { applyFeatureWithdrawal, requireAdmin, type SessionUser } from '#lib/server/auth/index.js';
import { getConfig, configSchema, replaceRequestConfig, applyDiagnosticConfig, type CoastConfig } from '#lib/server/config.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { getSql } from '#lib/server/db/index.js';

export async function updateConfig(
  actor: SessionUser | null,
  input: unknown
): Promise<CoastConfig> {
  requireAdmin(actor, 'server');
  const patch = v.parse(v.omit(v.partial(configSchema), ['adminAreas','adminFeatures','adminsMakeAdmins']), input);
  return changeConfig(actor, () => patch);
}

/** Read/modify/write under the common configuration lock. */
export async function changeConfig(actor: SessionUser | null, patchFor: (previous: CoastConfig, db: ReturnType<typeof getSql>) => Partial<CoastConfig> | Promise<Partial<CoastConfig>>): Promise<CoastConfig> {
  const admin = requireAdmin(actor);
  const next = await getSql().begin(async (sql) => {
    await sql`SELECT pg_advisory_xact_lock(hashtextextended('coast:configuration', 0))`;
    const previous = await getConfig(sql);
    const patch = v.parse(v.partial(configSchema), await patchFor(previous, sql));
    const next = v.parse(configSchema, { ...previous, ...patch, features: {...previous.features, ...patch.features} });
    const admins = new Map<string, FeatureValues>();
    if (patch.adminFeatures) {
      const accounts = await sql<{id:string}[]>`select id from users where role='admin' and not owner and not disabled
        and access_defaults->>'libraryOnly' is distinct from 'true' order by id for update`;
      for (const {id} of accounts) admins.set(id, (await getFeatureConfig(id, sql)).features);
    }
    await sql`INSERT INTO system_settings (key, value) VALUES ('coast', ${next}::jsonb)
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
    if (previous.diagnosticLevel !== next.diagnosticLevel)
      await sql`INSERT INTO diagnostic_setting_audit (actor_id, previous_level, next_level)
        VALUES (${admin.id}, ${previous.diagnosticLevel}, ${next.diagnosticLevel})`;
    if(hasWithdrawnFeatures(featureValues(previous),featureValues(next)))await queueFeatureTransition(sql,admin.id,next);
    for (const [id, before] of admins) await applyFeatureWithdrawal(sql, admin.id, id, before);
    return next;
  });
  applyDiagnosticConfig(next);
  replaceRequestConfig(next);
  return next;
}
