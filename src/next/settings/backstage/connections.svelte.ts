// The services the server is connected to, as Coast keeps them. A change counts at once, and is taken back when Coast or the service says no.
import type { SourceImpact } from '#lib/collection/source-changes.server.js';
import type { IntegrationSettings } from '#lib/settings/system.server.js';
import { api, change } from '#lib/ui/client.js';
import { told } from '../../notes/told';
import type { Setting, Value } from '../kinds';
import { connected, type Service } from '../services';
import type { Sets } from '../sets';
import { bodyOf, options, providerOf, read, write, type Changes, type Draft, type Instance } from './instance';

type Wait = { id: string; changes: Changes };
const mixed = (one: Instance, { written: _, forget: __, ...changes }: Changes): Instance => ({ ...one, ...changes });

export class Connections {
  stage = $state<'loading' | 'ready' | 'failed'>('loading');
  #said = $state.raw<IntegrationSettings>();
  #waits = $state.raw<Wait[]>([]);
  #last: Promise<unknown> = Promise.resolve();
  readonly all = $derived((this.#said?.providers ?? []).map((one) => this.#waits.filter(({ id }) => id === one.id).reduce((now, { changes }) => mixed(now, changes), one)));

  /** `quiet`: what is shown stays until the new answer is there. */
  async load(quiet = false) {
    if (!quiet) this.stage = 'loading';
    try { this.#said = await api<IntegrationSettings>('settings/integrations', undefined, 'GET'); this.stage = 'ready'; }
    catch (cause) { if (!quiet) this.stage = 'failed'; else throw cause; }
  }
  one = (id: string | undefined) => this.all.find((one) => one.id === id);
  of = (service: Service) => this.all.filter(({ provider }) => provider === providerOf(service));
  service = (one: Instance) => connected.find((service) => providerOf(service) === one.provider);
  /** Games and comics are only there to connect while the server has them. */
  may = (service: Service) => (['igdb', 'steam'].includes(service.id) ? !!this.#said?.gaming : service.id === 'comicvine' ? !!this.#said?.comics : true);

  /** Hands back which one it now is. */
  async connect(draft: Draft, changes: Changes) {
    const { id } = await change<{ id: string }>('providers', bodyOf(draft, changes));
    await this.load(true);
    return id;
  }
  /** Saves it after what came before it, and throws when it can't be. */
  save(id: string, changes: Changes = {}): Promise<void> {
    const wait: Wait = { id, changes };
    this.#waits = [...this.#waits, wait];
    const saving = this.#last.then(async () => {
      try {
        const one = this.#said?.providers.find((one) => one.id === id);
        if (!one) throw new Error('This service is no longer connected.');
        await change('providers', bodyOf(one, changes));
        this.#said = { ...this.#said!, providers: this.#said!.providers.map((other) => (other.id === id ? mixed(other, changes) : other)) };
        await this.load(true).catch(() => {});
      } finally { this.#waits = this.#waits.filter((one) => one !== wait); }
    });
    this.#last = saving.catch(() => {});
    return saving;
  }
  /** What else changes when it stops, which only Jellyfin has. The answer goes along with stopping it. */
  impact = async ({ id, provider }: Instance) => (provider === 'jellyfin' ? api<SourceImpact>(`providers/${id}/instance-source-preview`, undefined, 'GET') : undefined);
  async run({ id }: Instance, on: boolean, impact?: SourceImpact) { await change(`providers/${id}/${on ? 'enable' : 'disable'}`, { previewId: impact?.id }); await this.load(true); }
  async disconnect({ id }: Instance, impact?: SourceImpact) { await change(`providers/${id}`, { previewId: impact?.id }, 'DELETE'); await this.load(true); }
}

/** The settings of one service, or of one that is still being filled in: then `keep` only remembers them. */
export class ServiceSets implements Sets {
  constructor(private one: () => Draft, private all: () => Instance[], private keep: (changes: Changes) => Promise<void> | void) {}
  value = (setting: Setting) => read(setting, this.one());
  off = () => false;
  /** Which server it goes along with has no start to go back to. */
  changed = (setting: Setting) => setting.start !== '' && this.value(setting) !== setting.start;
  back = (setting: Setting) => this.set(setting, setting.start);
  of = (settings: Setting[]) => settings;
  options = (setting: Setting) => options(setting, this.all());
  set = (setting: Setting, value: Value) => { const save = () => this.keep(write(setting, value)); void Promise.resolve(save()).catch((cause) => told.failed(setting.label, cause, save)); };
}
