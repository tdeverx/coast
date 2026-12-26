// Your friends, to pick from. A page at a time, as Coast hands them out.
import type { FriendEntry } from '#lib/social/model.js';
import { api } from '#lib/ui/client.js';
import { createResource, uniqueItems } from '#lib/ui/resource.svelte.js';

const page = 60;
type Known = { all: { id: string; name: string; art?: string }[]; more: boolean; at: number };

export class Friends {
  #read = createResource<Known>({ all: [], more: false, at: 0 });
  get all() { return this.#read.data.all; }
  get more() { return this.#read.data.more; }
  get busy() { return this.#read.busy; }
  get failed() { return this.#read.error; }
  /** Read at least once. */
  get ready() { return this.#read.ready; }
  /** The first of them, and each time after that the next. */
  next = async () => {
    if (this.busy) return;
    const { all, at } = this.#read.data;
    await this.#read.load(async (signal) => {
      const rows = await api<FriendEntry[]>(`social/friends?state=accepted&page=${at + 1}`, undefined, 'GET', { signal });
      const came = rows.slice(0, page).map(({ userId: id, username: name, avatar }) => ({ id, name, art: avatar ?? undefined }));
      return { all: uniqueItems([...all, ...came], ({ id }) => id), more: rows.length > page, at: at + 1 };
    });
  };
  stop = () => this.#read.dispose();
}
