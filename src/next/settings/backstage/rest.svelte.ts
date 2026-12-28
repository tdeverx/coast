// The larger half of what Backstage knows: the people, what the server is connected to, who gets in and who watches. Only asked for by the pages that show it.
import { Joining } from '../../people/joined.svelte';
import { nameOf } from '../../people/access';
import { People } from '../../people/roster.svelte';
import { connected } from '../services';
import { Connections } from './connections.svelte';
import { Watching } from './watching.svelte';
import { Webhooks } from './webhooks.svelte';

export class Rest {
  readonly people = new People();
  readonly connections = new Connections();
  readonly webhooks = new Webhooks();
  readonly joining = new Joining();
  readonly watching = new Watching();
  /** What stands over a page that is about one of them. */
  titleOf = (address: string): string | undefined => {
    const [area, kind = '', id = '', , profile] = address.split('/');
    if (area === 'people' && kind === 'person') { const who = this.people.one(id); return profile ? this.people.home(id).one(profile)?.name ?? 'Profile' : who ? nameOf(who) : 'Someone'; }
    if (area === 'people' && kind === 'group') return id === 'new' ? 'New group' : this.people.group(id)?.name ?? 'Group';
    if (area === 'people') return 'Invite';
    if (area !== 'services') return undefined;
    if (kind.startsWith('webhook')) return this.webhooks.one(kind.slice('webhook-'.length))?.name ?? 'A new webhook';
    return this.connections.one(kind)?.name ?? connected.find((service) => service.id === kind)?.name;
  };
}
