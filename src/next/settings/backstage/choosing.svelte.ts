// Every world there is, and which of them are shown. One switch counts at once and is saved by itself.
import { api } from '#lib/ui/client.js';
import type { WorldChoice } from '#lib/worlds/model.js';
import { told } from '../../notes/told';

export class Worlds {
  stage = $state<'loading' | 'ready' | 'failed'>('loading');
  #kept = $state.raw<WorldChoice[]>([]);
  /** What was pressed and is still on its way. */
  #waits = $state.raw<Record<string, boolean>>({});
  readonly all = $derived(this.#kept.map((one) => ({ ...one, on: this.#waits[one.id] ?? one.on })));
  /** Coast is not through with them, so there is more to come. */
  readonly reading = $derived(!this.#kept.length || this.#kept.some(({ waits }) => waits > 0));

  load = async () => {
    if (this.stage === 'failed') this.stage = 'loading';
    try { this.#kept = (await api<{ worlds: WorldChoice[] }>('admin/worlds', undefined, 'GET')).worlds; this.stage = 'ready'; } catch { if (this.stage === 'loading') this.stage = 'failed'; }
  };
  set = async (id: string, on: boolean) => {
    this.#waits = { ...this.#waits, [id]: on };
    try {
      await api(`admin/worlds/${encodeURIComponent(id)}`, { on }, 'PATCH');
      if (this.#waits[id] === on) this.#kept = this.#kept.map((one) => (one.id === id ? { ...one, on } : one));
    } catch (cause) { told.failed(this.#kept.find((one) => one.id === id)?.name ?? 'This world', cause, () => this.set(id, on)); }
    // Pressed again meanwhile, the later one counts.
    finally { if (this.#waits[id] === on) { const { [id]: _, ...rest } = this.#waits; this.#waits = rest; } }
  };
}
