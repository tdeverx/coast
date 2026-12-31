// The shows TMDB splits up, as Coast keeps them. What was changed only counts once Coast took it, and changing one can move others.
import type { LooseSeason, SplitChoice, SplitSeason, SplitShow } from '#lib/server/split-shows.server.js';
import { api } from '#lib/ui/client.js';

export type Change = { season?: number; partSeason?: number; shown?: SplitShow['shown'] };
export class Splits {
  stage = $state<'loading' | 'ready' | 'failed'>('loading');
  #links = $state.raw<SplitShow[]>([]);
  loose = $state.raw<LooseSeason[]>([]);
  readonly linked = $derived(this.#links.filter(({ state }) => state === 'linked'));
  readonly likely = $derived(this.#links.filter(({ state }) => state === 'suggested'));

  /** `quiet`: what is shown stays until the new answer is there. */
  load = async (quiet = false) => {
    if (!quiet) this.stage = 'loading';
    try { const now = await api<{ links: SplitShow[]; loose: LooseSeason[] }>('admin/split-shows', undefined, 'GET'); this.#links = now.links; this.loose = now.loose; this.stage = 'ready'; } catch { if (!quiet) this.stage = 'failed'; }
  };
  one = (id: string) => this.#links.find((one) => one.id === id);
  add = async (link: { rootId: string; season?: number; partId: string; partSeason?: number; shown?: SplitShow['shown'] }) => { await api('admin/split-shows', link); await this.load(true); };
  change = async (id: string, change: Change) => { await api(`admin/split-shows/${id}`, change, 'PATCH'); await this.load(true); };
  remove = async (id: string) => { await api(`admin/split-shows/${id}`, undefined, 'DELETE'); await this.load(true); };
  find = async (words: string) => (await api<{ items: SplitChoice[] }>(`admin/split-shows/search?q=${encodeURIComponent(words)}`, undefined, 'GET')).items;
  seasons = async (show: string) => (await api<{ seasons: SplitSeason[] }>(`admin/split-shows/seasons?show=${show}`, undefined, 'GET')).seasons;
}
