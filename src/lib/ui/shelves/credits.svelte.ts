import type { ReadonlyURL } from '$app/state';

  import { page as route } from '$app/state';
  import { onDestroy, untrack } from 'svelte';
  import { useClient } from '#lib/ui/client-context.js';
  import { createResource, uniqueItems } from '#lib/ui/resource.svelte.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { MediaView } from '#lib/ui/types.js';
  import type { creditRoles } from '#lib/media/credits.js';
  import type { ShelfSource, ShelfControl } from './types';

export type CreditsOptions = {
    layout?: 'row' | 'grid';
    url?:ReadonlyURL;
    personId: number;
    title: string;
    scope?: 'all' | 'library' | 'known';
  };
export function createCreditsSource(getOptions: () => CreditsOptions): ShelfSource {
  const { api } = useClient();

  let {
    personId,
    title,
    scope = 'all',
    layout = 'row',
  } = $derived(getOptions());

  type Content = {
    items: ((MediaView|import('#lib/ui/types.js').MediaCardPresentation) & { creditRoles?: ReturnType<typeof creditRoles> })[];
    page: number;
    pages: number;
    total: number;
    departments?: string[];
  };
  const resource = createResource<Content>({ items: [], page: 1, pages: 1, total: 0 });
  const result = $derived(resource.data);
  const busy = $derived(resource.busy);
  const ready = $derived(resource.ready);
  const error = $derived(resource.error);
  const rolesById = $derived(new Map(result.items.map((item) => [item.id, item.creditRoles])));
  let type = $state(
      untrack(() => (layout === 'grid' ? ((getOptions().url??route.url).searchParams.get('type') ?? 'all') : 'all'))
    ),
    department = $state(
      untrack(() =>
        layout === 'grid' ? ((getOptions().url??route.url).searchParams.get('department') ?? 'all') : 'all'
      )
    ),
    available = $state(
      untrack(
        () =>
          scope === 'library' ||
          (layout === 'grid' && (getOptions().url??route.url).searchParams.get('available') === 'true')
      )
    );
  const cache = new Map<string, Content>();
  async function request(page = 1, restore = false, append = false) {
    const key = `${personId}:${scope}:${type}:${department}:${available}:${page}`;
    const firstKey = `${personId}:${scope}:${type}:${department}:${available}:1`;
    const path = `people/${personId}/credits?${new URLSearchParams({ scope, type, department, available: String(available), page: String(page) })}`;
    const cached = restore ? cache.get(key) : undefined;
    const response = await resource.load(signal => cached ? Promise.resolve(cached)
      : api<Content>(path, undefined, 'GET', { signal }), {
      merge: (previous, next) => !cached && page > 1 && (layout === 'row'||append)
        ? { ...next, items: uniqueItems([...previous.items, ...next.items], item => item.id) }
        : next,
    });
    if (response) {
      cache.set(layout === 'row' ? firstKey : key, response);
      if (cache.size > 8) cache.delete(cache.keys().next().value!);
    }
  }
  function load(page = 1, append = false) { return request(page,false,append); }
  const ownerKey = $derived(JSON.stringify([route.data.user?.id ?? '', personId, scope]));
  const refreshKey = $derived(contentRevisionKey(route.data, ['tracking', 'social']));
  let previousOwner = untrack(() => ownerKey);
  let previousRefresh = untrack(() => refreshKey);
  $effect(() => {
    const owner = ownerKey, key = refreshKey;
    untrack(() => {
      const ownerChanged = owner !== previousOwner;
      const changed = ownerChanged || key !== previousRefresh;
      previousOwner = owner;
      previousRefresh = key;
      if (!changed) return;
      const activated = resource.activated;
      cache.clear();
      resource.cancel();
      if (ownerChanged && activated) resource.replace({ items: [], page: 1, pages: 1, total: 0 });
      if (activated) void load(layout === 'grid' ? result.page : 1);
    });
  });
  onDestroy(resource.dispose);


  return {
    get shape() { return 'poster' as const; },
    get filterReset() { return { disabled: type === 'all' && department === 'all' && available === (scope === 'library'),
      run: () => { type = 'all'; department = 'all'; available = scope === 'library'; return request(1, true); } }; },
    get pagination() { return { kind: 'pages' as const, page: result.page, pages: result.pages, append: layout === 'row' && scope !== 'known', controls: layout === 'grid' ? 'header' as const : 'none' as const }; },
    get title() { return title; }, get items() { return result.items; }, get busy() { return busy; }, get ready() { return ready; },
    get error() { return error; }, get activated() { return resource.activated; },
    get href() { return layout === 'row' ? `/people/${personId}?${new URLSearchParams({section:scope,type,department,available:String(available)})}` : undefined; },

    get rows() { return scope === 'all' ? 2 : 1; },
    get resetKey() { return `${type}:${department}`; },
    get filters(): ShelfControl[] { return [
      {type:'segments',label:'Media type',value:type,options:[{value:'all',label:'All'},...route.data.capabilities?.screen!==false?[{value:'movie',label:'Movies'},{value:'show',label:'Shows'}]:[],...route.data.experimentalGaming?[{value:'game',label:'Games'}]:[]],change:value=>{type=value;void request(1,true);}},
      {type:'select' as const,label:'Role',value:department,options:[{value:'all',label:'All'},...(result.departments??['Acting','Crew']).map(label=>({value:label,label}))],change:(value:string)=>{department=value;void request(1, true);}},
      ...(scope!=='library' ? [{type:'availability' as const,label:'Available only',value:available?'available':'all',change:(value:string)=>{available=value==='available';void request(1, true);}}] : []),
    ]; },
    get controls(): ShelfControl[] { return []; },
    details(item) { const roles=rolesById.get(item.id); return roles && roles.remaining>0 ? {summary:'View all roles',body:roles.full} : undefined; },
    get empty() { return !ready ? 'Loading credits…' : scope==='library' ? 'No available titles in your library.' : 'No credits match these filters.'; }, load,
  };
}
