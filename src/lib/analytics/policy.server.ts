import { getSql } from '#lib/server/db/index.js';
import { AppError } from '#lib/server/security/errors.js';

export type AnalyticsPolicy = { enabled: boolean; retentionDays: number; since: string | null; activeSince: string | null };

/** The public disclosure identifies the current notice without loading collection history. */
export async function analyticsDisclosure() {
  const [row] = await getSql()<{ enabled: boolean; retentionDays: number; periodId: string | null }[]>`
    select coalesce((s.value->>'enabled')::boolean,false) as enabled,
      coalesce((s.value->>'retentionDays')::int,90) as "retentionDays", p.id as "periodId"
    from (values('analytics')) k(key) left join system_settings s using(key)
    left join analytics_periods p on p.ended_at is null`;
  return row;
}

export async function analyticsPolicy(): Promise<AnalyticsPolicy> {
  const [row] = await getSql()<AnalyticsPolicy[]>`
    select coalesce((s.value->>'enabled')::boolean,false) as enabled,
      coalesce((s.value->>'retentionDays')::int,90) as "retentionDays",
      (select min(started_at)::text from analytics_periods) as since,
      (select started_at::text from analytics_periods where ended_at is null) as "activeSince"
    from (values('analytics')) k(key) left join system_settings s using(key)`;
  return row;
}

export async function changeAnalyticsPolicy(input: Record<string,unknown>): Promise<AnalyticsPolicy> {
  if (!Object.keys(input).length || Object.keys(input).some(k=>!['enabled','retentionDays'].includes(k))
    || ('enabled' in input && typeof input.enabled !== 'boolean')
    || ('retentionDays' in input && (!Number.isInteger(input.retentionDays) || Number(input.retentionDays)<1 || Number(input.retentionDays)>3650))) {
    throw new AppError(400,'Provide a collection setting or a retention interval from 1 to 3650 days.');
  }
  await getSql().begin(async tx=>{
    const [current] = await tx`select value from system_settings where key='analytics' for update`;
    const value = {...current.value,...input};
    if (value.enabled && !current.value.enabled) {
      await tx`insert into analytics_periods default values`;
      // Establish a baseline before concurrent updates can be mistaken for first fulfillment.
      await tx`select coast_observe_request(r) from media_requests r for share of r`;
    } else if (!value.enabled && current.value.enabled) {
      await tx`update analytics_periods set ended_at=clock_timestamp() where ended_at is null`;
    }
    await tx`update system_settings set value=${value}::jsonb,updated_at=now() where key='analytics'`;
  });
  return analyticsPolicy();
}
