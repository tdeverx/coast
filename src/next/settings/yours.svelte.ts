// Your own settings, as the account keeps them. Each one counts at once and is saved by itself, one after the other, so the last one set is the one that stays.
import { invalidate } from '$app/navigation';
import type { UserSettings } from '#lib/server/db/schema.js';
import type { SettingsPreferencePolicy } from '#lib/settings/view-data.js';
import { api } from '#lib/ui/client.js';
import type { From } from '../notes/fewer';
import { told } from '../notes/told';
import type { Setting, Value } from './kinds';
import { all } from './list';
import { held, merged, options, read, start, there, write, type Account } from './mine';
import { needs, same, type Sets } from './sets';

const mine = all.filter(({ path }) => path[0] === 'you');
const byId = new Map(mine.map((setting) => [setting.id, setting]));
const deviceKey = 'coast:settings';
const onDevice = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(deviceKey) ?? '{}'); } catch { return {}; } };

export class Yours implements Sets {
  /** What the account said the last time it was read. */
  #read = $state.raw<UserSettings>({});
  /** What was set here since, by the name Coast keeps it under. It stays over what the account says until the account says the same, so a reading that was on its way while something was saved takes nothing back. */
  #over = $state.raw<Partial<UserSettings>>({});
  #settings = $derived<UserSettings>({ ...this.#read, ...this.#over });
  #device = $state.raw<Record<string, string>>(onDevice());
  #last: Promise<unknown> = Promise.resolve();
  constructor(private policy: () => SettingsPreferencePolicy | undefined, private managed: () => boolean,
    /** What was saved, for whoever else keeps a part of it. */
    private saved?: (patch: Record<string, unknown>) => void, private admin: () => boolean = () => false) {}

  get account(): Account { return { settings: this.#settings, policy: this.policy() ?? { allowNotificationSilencing: false, subtitleLanguages: [], subtitlesAlways: false, featurePermissions: {} }, device: this.#device, managed: this.managed(), admin: this.admin() }; }
  /** What the account says, when it is read again. */
  take(settings: UserSettings | undefined) {
    this.#read = settings ?? {};
    const still = Object.entries(this.#over).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(this.#read[key as keyof UserSettings]));
    if (still.length !== Object.keys(this.#over).length) this.#over = Object.fromEntries(still);
  }
  /** Lays a change over what the account says, the way Coast itself would take it in. */
  #lay(patch: Record<string, unknown>) { const next = merged(this.#settings, patch); this.#over = { ...this.#over, ...Object.fromEntries(Object.keys(patch).map(nameOf).map((key) => [key, next[key]])) }; }

  value = (setting: Setting) => read(setting, this.account);
  off = (setting: Setting) => held(setting, this.account) || needs(this, mine, setting);
  changed = (setting: Setting) => !same(this.value(setting), start(setting, this.account));
  back = (setting: Setting) => this.set(setting, start(setting, this.account));
  of = (settings: Setting[]) => settings.filter((setting) => there(setting, this.account));
  options = (setting: Setting) => options(setting, this.account);
  /** What one is set to, by its name in the list. */
  now = (id: string) => this.value(byId.get(id)!);

  set = (setting: Setting, value: Value) => {
    // A line that only comes back to life says what it already is.
    if (same(value, this.value(setting))) return;
    const { patch, device, features } = write(setting, value, this.account);
    if (device) { this.#device = { ...this.#device, ...device }; try { localStorage.setItem(deviceKey, JSON.stringify(this.#device)); } catch { /* A browser that keeps nothing starts over each time. */ } }
    if (!patch || !Object.keys(patch).length || (patch.features && !Object.keys(patch.features).length)) return;
    const before = Object.fromEntries(Object.keys(patch).map(nameOf).map((key) => [key, this.#settings[key]]));
    this.#lay(patch);
    this.#last = this.#last.then(() => api('settings', patch)).then(() => { this.saved?.(patch); if (features) void invalidate('coast:session'); }, (cause) => {
      // Only what this one set goes back.
      this.#over = { ...this.#over, ...before };
      told.failed(setting.label, cause, () => this.again(setting, value));
    });
  };
  /** Less of what someone sends, or of a whole kind, or as much as before. It throws when that could not be saved. */
  fewer = async ({ kind, id, name = '' }: From, less: boolean) => {
    const others = (this.#settings.notices?.fewer ?? []).filter((one) => one.kind !== kind || one.id !== id);
    const patch = { notices: id ? { fewer: less ? [...others, { kind, id, name }] : others } : { how: { [kind]: less ? 'keep' : 'say' } } };
    await api('settings', patch);
    this.#lay(patch); this.saved?.(patch);
  };
  /** Once more, and it throws while it still does not work. */
  private again(setting: Setting, value: Value) { const { patch } = write(setting, value, this.account); return api('settings', patch).then(() => { if (patch) { this.#lay(patch); this.saved?.(patch); } }); }
}
/** Under which name Coast keeps what a change sets. */
const nameOf = (key: string) => (key === 'socialNotifications' ? 'social' : key) as keyof UserSettings;
