// The webhooks of the server, as Coast keeps them. What was changed only counts once Coast took it.
import { api } from '#lib/ui/client.js';
import type { NewsKind, Webhook } from '#lib/webhooks/model.js';
import { told } from '../../notes/told';
import { bodyOf, type Hook } from './webhooks';

type Changes = Partial<Pick<Webhook, 'name' | 'on' | 'home' | 'kinds'>> & { address?: string; secret?: string };
export class Webhooks {
  stage = $state<'loading' | 'ready' | 'failed'>('loading');
  #kept = $state.raw<Webhook[]>([]);
  /** What was pressed and is still on its way, by webhook and kind of news. */
  #waits = $state.raw<Record<string, boolean>>({});
  #last: Promise<unknown> = Promise.resolve();
  readonly all = $derived(this.#kept);

  /** `quiet`: what is shown stays until the new answer is there. */
  load = async (quiet = false) => {
    if (!quiet) this.stage = 'loading';
    try { this.#kept = (await api<{ webhooks: Webhook[] }>('admin/webhooks', undefined, 'GET')).webhooks; this.stage = 'ready'; } catch { if (!quiet) this.stage = 'failed'; }
  };
  one = (id: string) => this.#kept.find((one) => one.id === id);
  #take = (now: Webhook) => { this.#kept = this.#kept.some(({ id }) => id === now.id) ? this.#kept.map((one) => (one.id === now.id ? now : one)) : [...this.#kept, now]; return now; };
  add = async (hook: Hook) => this.#take(await api<Webhook>('admin/webhooks', bodyOf(hook)));
  change = async (id: string, changes: Changes) => this.#take(await api<Webhook>(`admin/webhooks/${id}`, changes, 'PATCH'));
  test = async (id: string) => this.#take(await api<Webhook>(`admin/webhooks/${id}/test`, {}));
  remove = async (id: string) => { await api(`admin/webhooks/${id}`, undefined, 'DELETE'); this.#kept = this.#kept.filter((one) => one.id !== id); };

  hears = (one: Webhook, kind: NewsKind) => this.#waits[`${one.id} ${kind}`] ?? one.kinds.includes(kind);
  /** One after the other, so two switches at once don't undo each other. */
  hear = (id: string, kind: NewsKind, on: boolean, label: string) => {
    const key = `${id} ${kind}`;
    this.#waits = { ...this.#waits, [key]: on };
    this.#last = this.#last.then(async () => {
      try { const kinds = this.one(id)?.kinds.filter((other) => other !== kind) ?? []; await this.change(id, { kinds: on ? [...kinds, kind] : kinds }); }
      catch (cause) { told.failed(label, cause, () => this.hear(id, kind, on, label)); }
      finally { if (this.#waits[key] === on) { const { [key]: _, ...rest } = this.#waits; this.#waits = rest; } }
    });
  };
}
