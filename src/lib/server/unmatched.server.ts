// What came in from Jellyfin or Trakt that Coast could not tell which title it is, the newest first. Only read: it is put right where it came from.
import * as v from 'valibot';
import { requireAdmin, type SessionUser } from './auth';
import { getSql } from './db';

const size = 50;
export type Unmatched = { from: 'jellyfin' | 'trakt'; server: string; instanceId: string; externalId: string; kind: string; title: string; showTitle: string | null; season: number | null; episode: number | null; reason: string };
export async function unmatched(actor: SessionUser | null, url: URL): Promise<{ items: Unmatched[]; total: number; more: boolean }> {
  requireAdmin(actor, 'services', 'view');
  const page = v.parse(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(10_000)), Number(url.searchParams.get('page') ?? 1)), db = getSql();
  const [items, [count]] = await Promise.all([
    db<Unmatched[]>`select one.from, i.name as server, one.instance_id as "instanceId", one.external_id as "externalId", one.kind, one.title, one.show_title as "showTitle", one.season_number as season, one.episode_number as episode, one.reason
      from (select 'jellyfin' as from, instance_id, external_id, kind, title, show_title, season_number, episode_number, reason, updated_at from jellyfin_catalogue_issues
        union all select 'trakt', instance_id, external_id, kind, title, show_title, season_number, episode_number, reason, updated_at from trakt_catalogue_issues) one
      join provider_instances i on i.id = one.instance_id order by one.updated_at desc, one.from, one.instance_id, one.kind, one.external_id limit ${size + 1} offset ${(page - 1) * size}`,
    db<{ total: number }[]>`select ((select count(*) from jellyfin_catalogue_issues) + (select count(*) from trakt_catalogue_issues))::int as total`,
  ]);
  return { items: items.slice(0, size), total: count!.total, more: items.length > size };
}
