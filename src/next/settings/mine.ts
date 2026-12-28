// How each of your own settings reads from what Coast keeps for an account, and what it saves. The names and the choices are in
// `yours.ts`. Coast keeps some of them in another shape than they are shown in, and all of that is here, so the classic
// interface and this one read and save the same values.
import { collectionPreferences, type CollectionRule } from '#lib/collection/preferences.js';
import { aboutEmail, chosenEmails, type EmailChoices, type EmailKind } from '#lib/emails/model.js';
import { featurePreferenceEnabled, type Feature } from '#lib/features.js';
import { themeIds } from '#lib/seasonal/catalog.js';
import { defaultSeasonalPreferences, matchingPreset, mixForPreset, type SeasonalMix } from '#lib/seasonal/preferences.js';
import type { PresetId } from '#lib/seasonal/catalog.js';
import type { UserSettings } from '#lib/server/db/schema.js';
import { settingsDefaults, type SettingsPreferencePolicy } from '#lib/settings/view-data.js';
import { socialCategories, type Audience } from '#lib/social/model.js';
import { howOf, noticeKinds, setOf, sets, switched, type Fewer, type How, type NoticeKind, type NoticeSet, type NoticeSettings } from '#lib/notifications/calm.js';
import { wordsFor } from '../notes/fewer';
import { keepsPictures } from '../kept';
import type { GreyArea } from '#lib/media/grey-areas.js';
import type { Choice, Setting, Value } from './kinds';

/** What a setting is read from. */
export type Account = {
  settings: UserSettings;
  /** What the server allows and starts from. */
  policy: SettingsPreferencePolicy;
  /** What is kept on this device and not with the account. */
  device: Record<string, string>;
  /** A profile in someone's home, without an account of its own. */
  managed: boolean;
  /** Whoever helps to run the server gets a few things more. */
  admin?: boolean;
};
/** What goes to `POST settings`, or stays on the device. */
export type Saved = { patch?: Record<string, unknown>; device?: Record<string, string>; /** What the account can do changed with it. */ features?: boolean };

const paletteOf: Record<string, string> = { material: 'materialPalette', second: 'secondPalette', finish: 'finishPalette', header: 'headerPalette' };
/** A managed profile keeps these two, though they are its own. */
const kept = new Set(['wishes', 'odd-page']);
const feature = (key: string) => (key.startsWith('features.') ? (key.slice(9) as Feature) : undefined);
const seasons = ({ settings }: Account) => settings.seasonalEffects ?? defaultSeasonalPreferences();
const social = ({ settings }: Account) => ({ audience: settings.social?.audience ?? 'friends' as Audience, sections: { ...settings.social?.sections }, categories: { ...settings.social?.categories } });
const defaults = (account: Account) => settingsDefaults(account.settings, account.policy) as Record<string, unknown>;
const themes = ({ options }: Extract<Setting, { kind: 'several' }>) => options.map(({ value }) => value);

const nameFewer = ({ kind, id }: Fewer) => `${kind} ${id}`;
/** What happens to some kinds. The classic interface has a switch for a few of them, so those go along. */
function heard(how: Partial<Record<NoticeKind, How>>) {
  const switches = Object.entries(how).flatMap(([kind, value]) => { const name = switched[kind as NoticeKind]; return name ? [[name, value !== 'off']] : []; });
  return { notices: { how }, ...(switches.length ? { socialNotifications: Object.fromEntries(switches) } : {}) };
}

/** Whether one of the emails is about something this account has. */
const mails = (kind: EmailKind, { policy, settings, admin }: Account) => { const { needs, admin: only } = aboutEmail(kind); return (!only || !!admin) && (!needs || (policy.featurePermissions[needs] === true && featurePreferenceEnabled(needs, settings.features))); };

export function read(setting: Setting, account: Account): Value {
  const { settings, policy } = account, [key] = setting.keeps, only = feature(key);
  if (setting.id === 'media') return setting.keeps.map((one) => feature(one)!).filter((one) => policy.featurePermissions[one] && featurePreferenceEnabled(one, settings.features));
  if (only) return featurePreferenceEnabled(only, settings.features);
  switch (setting.id) {
    case 'subtitles': return settings.subtitlePrompt ? 'ask' : settings.subtitlesAlways ?? policy.subtitlesAlways ? 'always' : 'auto';
    case 'subtitle-languages': return settings.subtitleLanguages ?? policy.subtitleLanguages;
    case 'audience': return social(account).audience;
    case 'keep-chat': return settings.social?.keepPartyMessages !== false;
    case 'seen-media': return socialCategories.filter((one) => account.policy.featurePermissions[one] && (settings.social?.categories?.[one] ?? 'public') !== 'private');
    case 'hear': return setOf(settings) ?? 'custom';
    case 'hear-invites': return settings.social?.notifications?.['synced-invite'] !== false;
    case 'fewer': return (settings.notices?.fewer ?? []).map(nameFewer);
    case 'emails': return chosenEmails(settings).filter((kind) => mails(kind, account));
    case 'newsletter': return settings.emails?.news ?? 'off';
    case 'notes-stay': return settings.notificationLevel === 'normal' || settings.notificationLevel === 'persistent' ? settings.notificationLevel : 'server';
    case 'weather': return seasons(account).mode !== 'off';
    case 'mix': return seasons(account).mode === 'custom';
    case 'mix-preset': return matchingPreset(seasons(account).mix) ?? '';
    // Kept as `blur` since None became the start for everyone. What was picked before, under `progressive`, no longer counts.
    case 'progressive': return account.device.blur ?? 'none';
    case 'kept-pictures': return Number(account.device.keptPictures ?? (setting as { start: number }).start);
    case 'numbers': return account.device.numbers === 'on';
    case 'rail': return settings.miniSidebar !== false;
  }
  if (key.startsWith('notices.how.')) return howOf(settings, key.slice(12) as NoticeKind);
  if (setting.id.startsWith('grey-')) return !settings.monochromeExcept?.includes(setting.id.slice(5) as GreyArea);
  if (setting.id.startsWith('sees-')) return settings.social?.sections?.[key.split('.')[2] as 'details'] ?? 'same';
  if (setting.id.startsWith('themes-') && setting.kind === 'several') { const gone = new Set<string>(seasons(account).disabledThemes); return themes(setting).filter((one) => !gone.has(one)); }
  if (key.startsWith('collection.')) return Object.entries(collectionPreferences(settings.collection)[key.slice(11) as 'screen']).filter(([, on]) => on).map(([rule]) => rule);
  if (key.startsWith('seasonalEffects.mix.')) return seasons(account).mix[key.slice(20) as keyof SeasonalMix];
  return (settings[key as keyof UserSettings] ?? defaults(account)[key] ?? setting.start) as Value;
}

export function write(setting: Setting, value: Value, account: Account): Saved {
  const { settings, policy } = account, [key] = setting.keeps, only = feature(key);
  const season = (part: object) => ({ patch: { seasonalEffects: { ...seasons(account), ...part } } });
  const mix = (part: Partial<SeasonalMix>) => season({ mix: { ...seasons(account).mix, ...part } });
  // Coast takes who sees what as a whole: a part that is left out goes back to how it starts.
  const sees = (part: object) => ({ patch: { social: { ...social(account), ...part } } });
  if (setting.id === 'media') { const on = new Set(value as string[]); return { features: true, patch: { features: Object.fromEntries(setting.keeps.map((one) => feature(one)!).filter((one) => policy.featurePermissions[one] && featurePreferenceEnabled(one, settings.features) !== on.has(one)).map((one) => [one, on.has(one)])) } }; }
  if (only) return { features: true, patch: { features: { [only]: value } } };
  switch (setting.id) {
    case 'subtitles': return { patch: { subtitlePrompt: value === 'ask', ...(value === 'ask' ? {} : { subtitlesAlways: value === 'always' }) } };
    case 'audience': return sees({ audience: value });
    case 'keep-chat': return sees({ keepPartyMessages: value });
    case 'seen-media': { const on = new Set(value as string[]), now = social(account).categories; 
      // A medium they may not use is not theirs to say anything about here, so it keeps what it had.
      return sees({ categories: Object.fromEntries(socialCategories.flatMap((one) => (!account.policy.featurePermissions[one] ? (now[one] ? [[one, now[one]]] : []) : [[one, on.has(one) ? (now[one] === 'private' || !now[one] ? 'public' : now[one]) : 'private']]))) }); }
    case 'hear': return value === 'custom' ? {} : { patch: heard(Object.fromEntries(noticeKinds.map((kind) => [kind, (sets[value as NoticeSet] as (kind: NoticeKind) => How)(kind)]))) };
    case 'hear-invites': return { patch: { socialNotifications: { 'synced-invite': value } } };
    case 'fewer': { const on = new Set(value as string[]); return { patch: { notices: { fewer: (settings.notices?.fewer ?? []).filter((one) => on.has(nameFewer(one))) } } }; }
    // One that isn't shown right now keeps what it had.
    case 'emails': return { patch: { emails: { kinds: [...chosenEmails(settings).filter((kind) => !mails(kind, account)), ...value as string[]] } } };
    case 'newsletter': return { patch: { emails: { news: value } } };
    case 'notes-stay': return { patch: { notificationLevel: value === 'server' ? null : value } };
    case 'weather': return season({ mode: value ? (seasons(account).mode === 'off' ? 'automatic' : seasons(account).mode) : 'off' });
    case 'mix': return season({ mode: value ? 'custom' : 'automatic' });
    case 'mix-preset': return season({ mix: mixForPreset(value as PresetId, seasons(account).mix) });
    case 'progressive': return { device: { blur: value as string } };
    case 'kept-pictures': return { device: { keptPictures: String(value) } };
    case 'numbers': return { device: { numbers: value ? 'on' : 'off' } };
  }
  if (key.startsWith('notices.how.')) return { patch: heard({ [key.slice(12)]: value as How }) };
  if (setting.id.startsWith('grey-')) { const area = setting.id.slice(5) as GreyArea, others = (settings.monochromeExcept ?? []).filter((one) => one !== area); return { patch: { monochromeExcept: value ? others : [...others, area] } }; }
  if (setting.id.startsWith('sees-')) return sees({ sections: { ...social(account).sections, [key.split('.')[2]]: value === 'same' ? undefined : value } });
  if (setting.id.startsWith('themes-') && setting.kind === 'several') { const on = new Set(value as string[]), mine = new Set(themes(setting)), gone = new Set<string>(seasons(account).disabledThemes); return season({ disabledThemes: themeIds.filter((one) => (mine.has(one) ? !on.has(one) : gone.has(one))) }); }
  if (key.startsWith('collection.')) { const all = collectionPreferences(settings.collection), on = new Set(value as string[]), kind = key.slice(11) as 'screen'; return { patch: { collection: { ...all, [kind]: Object.fromEntries(Object.keys(all[kind]).map((rule) => [rule, on.has(rule as CollectionRule)])) } } }; }
  if (key.startsWith('seasonalEffects.mix.')) { const field = key.slice(20); return mix({ [field]: value, ...(paletteOf[field] ? { [paletteOf[field]]: 'auto' } : {}) }); }
  return { patch: { [key]: value } };
}

/** How it starts for this account: what it reads as while nothing was ever set. */
export const start = (setting: Setting, account: Account): Value => read(setting, { ...account, settings: setting.keeps.some((key) => key.startsWith('collection.')) ? {} : { collection: account.settings.collection }, device: {} });

/** Whether this account has the setting at all. */
export function there(setting: Setting, { policy, managed, settings }: Account) {
  if (setting.id === 'kept-pictures' && !keepsPictures()) return false;
  if (managed && setting.own && !kept.has(setting.id)) return false;
  // Nobody is heard less of, so there is nobody to take off.
  if (setting.id === 'fewer' && !settings.notices?.fewer?.length) return false;
  // Seen by nobody, there is nothing left to say part by part.
  if (setting.id.startsWith('sees-') && settings.social?.audience === 'private') return false;
  const granted = setting.keeps.map(feature).filter((one) => one !== undefined);
  return !granted.length || granted.some((one) => policy.featurePermissions[one]);
}
/** It may not be changed on this server. */
export const held = (setting: Setting, { policy }: Account) => setting.id === 'notes-stay' && !policy.allowNotificationSilencing;

const regions: Choice[] = Object.entries({ GB: 'United Kingdom', US: 'United States', CA: 'Canada', AU: 'Australia', DE: 'Germany', FR: 'France', JP: 'Japan', IN: 'India' }).map(([value, label]) => ({ value, label }));
/** The choices that depend on the account: what it may use, and what it already chose that is not on the list. */
export function options(setting: Setting, account: Account): Choice[] | undefined {
  if (!('options' in setting)) return;
  const now = read(setting, account), chosen = [now].flat().map(String).filter(Boolean);
  if (setting.id === 'hear') return now === 'custom' ? [...setting.options, { value: 'custom', label: 'Your own' }] : undefined;
  if (setting.id === 'fewer') return account.settings.notices?.fewer?.map((one) => ({ value: nameFewer(one), label: one.name, line: wordsFor(one).about }));
  if (setting.id === 'media' || setting.id === 'seen-media') return setting.options.filter(({ value }) => account.policy.featurePermissions[value as Feature]);
  if (setting.id === 'emails') return setting.options.filter(({ value }) => mails(value as EmailKind, account));
  if (setting.id === 'region') return [...regions, ...chosen.filter((one) => !regions.some(({ value }) => value === one)).map((value) => ({ value, label: value }))];
  if (setting.id === 'subtitle-languages' || setting.id === 'winner') { const more = chosen.filter((one) => !setting.options.some(({ value }) => value === one)); return more.length ? [...setting.options, ...more.map((value) => ({ value, label: setting.id === 'winner' ? 'An account that is gone' : value }))] : undefined; }
}

/** The way Coast itself takes a change in: what it can do and who sees what are added to, the rest is replaced. */
export function merged(settings: UserSettings, patch: Record<string, unknown>): UserSettings {
  const { features, social, socialNotifications, notices, emails, ...rest } = patch as { features?: object; social?: object; socialNotifications?: object; notices?: NoticeSettings; emails?: EmailChoices };
  return { ...settings, ...rest,
    ...(notices ? { notices: { ...settings.notices, ...notices, ...(notices.how ? { how: { ...settings.notices?.how, ...notices.how } } : {}) } } : {}),
    ...(emails ? { emails: { ...settings.emails, ...emails } } : {}),
    ...(features ? { features: { ...settings.features, ...features } } : {}),
    ...(social || socialNotifications ? { social: { ...settings.social, ...social, notifications: { ...settings.social?.notifications, ...socialNotifications } } } : {}) } as UserSettings;
}
