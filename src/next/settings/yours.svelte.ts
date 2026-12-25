// Your own settings, as the account keeps them. Each one counts at once and is saved by itself, one after the other, so the last one set is the one that stays.
import { invalidate } from '$app/navigation';
import type { UserSettings } from '#lib/server/db/schema.js';
import type { SettingsPreferencePolicy } from '#lib/settings/view-data.js';
import { api } from '#lib/ui/client.js';
import { told } from '../notes/told';
import type { Setting, Value } from './kinds';
import { all, groups } from './list';
import { held, merged, options, read, start, there, write, type Account } from './mine';
import { needs, same, type Sets } from './sets';

const mine = all.filter(({ path }) => path[0] === 'you');
const deviceKey = 'coast:settings';
const onDevice = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(deviceKey) ?? '{}'); } catch { return {}; } };

export class Yours implements Sets {
  #settings = $state.raw<UserSettings>({});
  #device = $state.raw<Record<string, string>>(onDevice());
  #last: Promise<unknown> = Promise.resolve();
  #waits = 0;
  /** What the account said while something was still on its way. */
  #newer: UserSettings | undefined;
  constructor(private policy: () => SettingsPreferencePolicy | undefined, private managed: () => boolean,
    /** What was saved, for whoever else keeps a part of it. */
    private saved?: (patch: Record<string, unknown>) => void) {}

  get account(): Account { return { settings: this.#settings, policy: this.policy() ?? { allowNotificationSilencing: false, subtitleLanguages: [], subtitlesAlways: false, featurePermissions: {} }, device: this.#device, managed: this.managed() }; }
  /** What the account says, when it is read again. What is still being saved is not taken back by it. */
  take(settings: UserSettings | undefined) { if (this.#waits) this.#newer = settings ?? {}; else this.#settings = settings ?? {}; }

  value = (setting: Setting) => read(setting, this.account);
  off = (setting: Setting) => held(setting, this.account) || needs(this, mine, setting);
  changed = (setting: Setting) => !same(this.value(setting), start(setting, this.account));
  back = (setting: Setting) => this.set(setting, start(setting, this.account));
  of = (settings: Setting[]) => settings.filter((setting) => there(setting, this.account));
  options = (setting: Setting) => options(setting, this.account);
  /** The groups in the sidebar that have something in them for whoever is in use. */
  get near() { return groups.map((group) => ({ ...group, settings: this.of(group.settings) })).filter(({ settings }) => settings.length); }

  set = (setting: Setting, value: Value) => {
    const { patch, device, features } = write(setting, value, this.account);
    if (device) { this.#device = { ...this.#device, ...device }; try { localStorage.setItem(deviceKey, JSON.stringify(this.#device)); } catch { /* A browser that keeps nothing starts over each time. */ } }
    if (!patch || !Object.keys(patch).length || (patch.features && !Object.keys(patch.features).length)) return;
    const before = this.#settings;
    this.#settings = merged(before, patch);
    this.#waits += 1;
    this.#last = this.#last.then(() => api('settings', patch)).then(() => { this.saved?.(patch); if (features) void invalidate('coast:session'); }, (cause) => {
      // Only what this one set goes back: what was set after it stays.
      this.#settings = { ...this.#settings, ...Object.fromEntries(Object.keys(patch).map((key) => [key === 'socialNotifications' ? 'social' : key, before[(key === 'socialNotifications' ? 'social' : key) as keyof UserSettings]])) };
      told.failed(setting.label, cause, () => this.again(setting, value));
    }).finally(() => { this.#waits -= 1; if (!this.#waits && this.#newer) { this.#settings = this.#newer; this.#newer = undefined; } });
  };
  /** Once more, and it throws while it still does not work. */
  private again(setting: Setting, value: Value) { const { patch } = write(setting, value, this.account); return api('settings', patch).then(() => { if (patch) { this.#settings = merged(this.#settings, patch); this.saved?.(patch); } }); }
}
