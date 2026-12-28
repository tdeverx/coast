import { INVITE_DOOR } from '../interface.js';
import * as v from 'valibot';
import { audiences } from '#lib/social/model.js';
import { recoveryLetters } from './sign-in.js';
import { jellyfinConfigurationSchema, jellyfinHasFamilyLimits, jellyfinSettingsSchema, jellyfinUserId } from './jellyfin-preset';

export { jellyfinSettingsSchema, jellyfinUserId, provisioningAccessWindows, scheduleDays, type JellyfinSettings } from './jellyfin-preset';

export const uuid = v.pipe(v.string(), v.uuid());
/** The code on the ticket in an email, short enough to type: eight letters, with a space or a dash in the middle or not. Anything else stays as it was. */
export const ticketCode = (typed: string) => { const plain = typed.trim().toUpperCase().replace(/[\s-]/g, ''); return new RegExp(`^[${recoveryLetters}]{8}$`).test(plain) ? plain : undefined; };
/** An invite's own long code, or the short one from its ticket. */
export const inviteCode = v.pipe(v.string(), v.trim(), v.maxLength(64), v.transform((typed) => ticketCode(typed) ?? typed), v.regex(/^(?:[A-Za-z0-9_-]{43}|[A-Z0-9]{8})$/, 'Enter a valid invite code.'));
export const inviteLimit = 30;
export const inviteBatchLimit = 20;
export const inviteLabel = v.pipe(v.string(), v.trim(), v.maxLength(120));
const accessSchema = v.strictObject({
  libraryOnly: v.optional(v.boolean()),
  sharing: v.optional(v.literal(false)),
  social: v.optional(v.literal(false)),
  requests: v.optional(v.literal(false)),
  parties: v.optional(v.literal(false)),
});
export const memberTimeZoneSchema = v.optional(v.pipe(v.string(),v.trim(),v.maxLength(80),v.check(name=>{
    try {new Intl.DateTimeFormat('en',{timeZone:name});return !/^[+-]/.test(name);}
    catch {return false;}
  },'Use a time zone such as Europe/London.')));
export const memberPreferencesSchema = v.strictObject({
    theme: v.optional(v.picklist(['dark', 'light', 'system'])),
    originalTitles: v.optional(v.boolean()),
    notificationLevel: v.optional(v.picklist(['silent', 'normal', 'persistent'])),
    subtitlesAlways: v.optional(v.boolean()),
    subtitlePrompt: v.optional(v.boolean()),
    subtitleLanguages: v.optional(v.pipe(v.array(v.pipe(v.string(),v.trim(),v.minLength(1),v.maxLength(16))),v.maxLength(10))),
    social: v.optional(v.strictObject({ audience: v.optional(v.picklist(audiences)) })),
  });
export type MemberPreferences = v.InferOutput<typeof memberPreferencesSchema>;

export type InviteServer = { id: string; name: string; authorityId: string | null };

export const inviteDraftSchema = v.pipe(v.strictObject({
  account: v.optional(v.picklist(['coast', 'managed', 'choice']), 'coast'),
  serverId: v.optional(uuid),
  connectionId: v.optional(uuid),
  folders: v.optional(v.pipe(v.array(jellyfinUserId), v.maxLength(100)), []),
  jellyfin: v.optional(jellyfinSettingsSchema, {}),
  jellyfinConfiguration: v.optional(jellyfinConfigurationSchema),
  jellyfinTimeZone: memberTimeZoneSchema,
  access: v.optional(accessSchema, {}),
  sharingGrant: v.optional(v.literal(true)),
  preferences: v.optional(memberPreferencesSchema, {}),
  membershipDays: v.optional(v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(3650))), null),
}), v.check(input => {
  const restricted = input.access.libraryOnly || jellyfinHasFamilyLimits(input.jellyfin);
  if (restricted && (input.account !== 'managed' || input.jellyfin.EnableAllFolders
    || input.jellyfin.EnableContentDeletion || input.jellyfin.EnableContentDeletionFromFolders?.length)) return false;
  return input.account === 'coast' || input.folders.length > 0 || input.jellyfin.EnableAllFolders === true;
}, 'Choose libraries for this account. Restricted accounts need specific libraries and cannot delete media.'),
v.check(input => !input.sharingGrant || !(input.access.sharing===false || input.access.libraryOnly || jellyfinHasFamilyLimits(input.jellyfin)),
  'Playback sharing requires a profile that allows sharing.'),
v.check(input => !(input.jellyfin.AccessSchedules?.length && !input.jellyfinTimeZone), 'Enter the Jellyfin server time zone for access windows.'),
v.transform(input => {
  if (jellyfinHasFamilyLimits(input.jellyfin)) input.access.libraryOnly = true;
  if (input.preferences.notificationLevel === 'silent') {
    delete input.preferences.notificationLevel;
  }
  return input;
}));
export const inviteDefaultsSchema = v.pipe(inviteDraftSchema,
  v.check(input => input.account === 'coast' || !!input.connectionId, 'This account needs a configured Jellyfin server.'));
export type InviteDefaults = v.InferOutput<typeof inviteDefaultsSchema>;
export type CoastAccess = v.InferOutput<typeof accessSchema>;
export const emptyInviteDefaults = v.parse(inviteDefaultsSchema, {});
/** `fresh` when it is made in the new interface: then the one who opens it gets the new way in. */
export const invitePath = (code: string, fresh = false) => (fresh ? INVITE_DOOR : '/invite') + '#invite=' + encodeURIComponent(code);
