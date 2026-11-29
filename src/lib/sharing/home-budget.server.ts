import { getSql } from '#lib/server/db/index.js';
import { homeBandwidth, playbackLimits } from './policy.js';

export async function homePlaybackBudget(ownerId: string, serverMbps: number, db = getSql()) {
  const [owner] = await db<{
    settings:{personalBitrateMbps?:number;sharedBitrateMbps?:number};
    links:boolean; profiles:number;
  }[]>`
    select u.settings, coast_feature_enabled(u.id,'sharing') as links,
      (select count(*)::integer from home_profiles h
        join users member on member.id=h.member_id and member.password_hash is null
        join onboarding_provisioning p on p.user_id=member.id and p.state='complete' and p.lifecycle in ('','active','apply-pending')
        where h.owner_id=u.id and coast_feature_enabled(member.id,'playback')) as profiles
    from users u where u.id=${ownerId} and not u.disabled
  `;
  if (!owner) return { profile:0, links:0 };
  return homeBandwidth(playbackLimits(serverMbps,owner.settings).shared,owner.profiles,owner.links);
}
