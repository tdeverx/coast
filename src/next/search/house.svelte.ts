// What of the house the search finds: its doors, and what has a name of its own there. Names are only asked for once someone types, and once for as long as the search is open.
import { api } from '#lib/ui/client.js';
import { iconOf as signOf } from '../automations/words';
import type { Hub } from '../hub/hub.svelte';
import { listsOf } from '../lists/all.svelte';
import { nameOf } from '../people/access';
import { runningOf } from '../settings/backstage/running.svelte';
import { entries, type Login } from '../settings/yours/service';
import { accounts, named, pages, served, sides, type Does, type Door, type Has } from './doors';

export class House {
  #accounts = $state.raw<string[]>([]);
  #asked = false;
  /** `reaches`: whether whoever looks gets to an address in Backstage. */
  constructor(readonly hub: Hub, readonly has: () => Has, readonly does: Does, readonly reaches: (address: string) => boolean) {}
  #lists = $derived.by(() => { const who = this.hub.user()?.id; return who ? listsOf(who) : undefined; });

  /** The clubs someone is in, for their pages. */
  clubs = () => this.hub.clubs.all?.clubs ?? [];

  /** The search opened: what has a name can be asked for again. */
  fresh = () => { this.#asked = false; };
  /** Someone types. What did not come just isn't found. */
  ask = () => {
    if (this.#asked) return;
    this.#asked = true;
    if (this.has().lists) void this.#lists?.load();
    if (this.has().friends && !this.hub.clubs.all) void this.hub.clubs.read();
    // A profile in someone's home has no accounts elsewhere.
    if (this.has().managed) return;
    void api<Login[]>('providers', undefined, 'GET').then((all) => { this.#accounts = entries(all).map(({ id }) => id); }, () => {});
    if (!this.has().admin) return;
    const running = runningOf(this.hub), of = (area: string) => this.reaches(area);
    if (of('automations')) running.look(running.kept);
    if (of('people') || of('services')) void import('../settings/backstage/rest.svelte').then(({ Rest }) => {
      const { people, connections, webhooks } = (running.rest ??= new Rest());
      if (of('people')) running.look(people);
      if (of('services')) { running.look(connections); running.look(webhooks); }
    }, () => {});
  };

  /** A service in Backstage goes by which one of them is connected. */
  serviceOf = (id: string) => runningOf(this.hub).rest?.connections.all.find((one) => runningOf(this.hub).rest!.connections.service(one)?.id === id)?.id ?? id;
  /** In your settings, in Backstage, and what leads anywhere else. */
  readonly doors = $derived.by((): { yours: Door[]; server: Door[]; rest: Door[] } => {
    const has = this.has(), { kept, rest } = runningOf(this.hub);
    return {
      yours: [...pages(has, this.does), ...accounts(this.#accounts)],
      server: has.admin ? [...served(this.does), ...named({
        people: (rest?.people.everyone ?? []).map((one) => ({ id: one.id, name: nameOf(one) })), automations: kept.all.map((one) => ({ id: one.id, name: one.name, icon: signOf(one) })),
        services: (rest?.connections.all ?? []).flatMap((one) => { const service = rest!.connections.service(one); return service ? [{ id: one.id, name: one.name, icon: service.icon, note: one.name === service.name ? undefined : service.name }] : []; }),
        webhooks: (rest?.webhooks.all ?? []).map(({ id, name }) => ({ id, name })),
      })].filter(({ path }) => !path || this.reaches(path.join('/'))) : has.locked ? served(this.does).slice(0, 1) : [],
      rest: [...sides(has, this.does), ...(this.#lists?.all ?? []).map(({ id, name, many }): Door => ({ id: `list-${id}`, name, note: many === 1 ? '1 title' : `${many} titles`, icon: 'list', also: 'list playlist', to: `/lists?view=${id}` }))],
    };
  });
}
