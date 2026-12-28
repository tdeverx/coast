// The server's settings, as Coast keeps them. Each one counts at once and is saved by itself, one after the other. What did not work is taken back, and nothing else with it.
import { invalidate } from '$app/navigation';
import { api, change } from '#lib/ui/client.js';
import type { BackupStatus } from '#lib/backups/model.js';
import { told } from '../../notes/told';
import type { Setting, Value } from '../kinds';
import { server } from '../list';
import { needs, same, type Sets } from '../sets';
import { held, kept, merged, options, read, start, write, type Config, type Saved } from './policy';

const every = server.flatMap(({ groups }) => groups).flatMap(({ settings }) => settings);
/** Worked out from what is there when it is saved, so it never takes something back that was set just before. */
type Change = (config: Config) => Saved;

export class Server implements Sets {
  stage = $state<'loading' | 'ready' | 'failed'>('loading');
  /** What Coast said last. */
  #config = $state.raw<Config>();
  /** What was set and is still on its way. */
  #waits = $state.raw<Change[]>([]);
  #last: Promise<unknown> = Promise.resolve();
  readonly config = $derived(this.#config && this.#waits.reduce((config, make) => merged(config, make(config)), this.#config));

  /** How often something was saved, so an answer from before that isn't taken. */
  #saves = 0;
  /** `quiet`: what is shown stays until the new answer is there. */
  async load(quiet = false) {
    if (!quiet) this.stage = 'loading';
    const saves = this.#saves;
    try {
      const [system, analytics, backups] = await Promise.all([api<Config['system']>(kept.system.path, undefined, 'GET'), api<Config['analytics']>(kept.analytics.path, undefined, 'GET'), api<BackupStatus>(kept.backups.path, undefined, 'GET')]);
      if (this.#config && saves !== this.#saves) return;
      this.#config = { system, analytics, backups };
      this.stage = 'ready';
    } catch { if (!quiet) this.stage = 'failed'; }
  }

  value = (setting: Setting) => (this.config ? read(setting, this.config) : start(setting));
  off = (setting: Setting) => !this.config || held(setting, this.config) || needs(this, every, setting);
  changed = (setting: Setting) => !same(this.value(setting), start(setting));
  back = (setting: Setting) => this.set(setting, start(setting));
  of = (settings: Setting[]) => settings;
  options = (setting: Setting) => this.config && options(setting, this.config);
  set = (setting: Setting, value: Value) => { void this.#save((config) => write(setting, value, config)).catch((cause) => told.failed(setting.label, cause, () => this.#save((config) => write(setting, value, config)))); };

  /** Saves it after what came before it, and throws when Coast says no. */
  #save(make: Change): Promise<void> {
    this.#saves += 1;
    this.#waits = [...this.#waits, make];
    const saving = this.#last.then(async () => {
      try {
        const saved = make(this.#config!), { path, method } = kept[saved.to];
        // The rest of Coast starts from some of these, so it is read again, as after a change in the classic interface.
        const answer = await (saved.to === 'system' ? change : api)<Config[Saved['to']]>(path, saved.patch, method);
        this.#config = { ...this.#config!, [saved.to]: answer };
        if (saved.to === 'analytics') { try { localStorage.setItem('coast-analytics-policy-update', String(Date.now())); } catch { /* Other windows then hear of it later. */ } void invalidate('coast:session'); }
      } finally { this.#saves += 1; this.#waits = this.#waits.filter((one) => one !== make); }
    });
    this.#last = saving.catch(() => {});
    return saving;
  }

  // Backups, beside how many are kept.
  get backups() { return this.config?.backups; }
  readonly backingUp = $derived(this.backups?.state === 'queued' || this.backups?.state === 'running');
  #took(backups: BackupStatus) { if (this.#config) this.#config = { ...this.#config, backups }; }
  /** How the backup is coming along. */
  look = async () => { try { this.#took(await api<BackupStatus>(kept.backups.path, undefined, 'GET')); } catch { /* It is asked again in a moment. */ } };
  backUp = async () => { try { this.#took(await api<BackupStatus>(kept.backups.path, {})); } catch (cause) { told.failed('Your backup', cause); } };
  /** The public half new backups are locked with. */
  certify = (recipient: string) => this.#save(({ backups }) => ({ to: 'backups', patch: { ...backups.policy, recipient } }));
}
