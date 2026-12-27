import { managedLibrary } from '#lib/server/auth/managed-library.server.js';
import { reconnectAssignedJellyfin } from '#lib/providers/jellyfin/provisioning.server.js';
import { requestedPageInterval } from '#lib/server/queries/pagination.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { error, fail } from '@sveltejs/kit';
import * as v from 'valibot';
import { libraryOptionsSchema } from '#lib/server/queries/library.js';
import { libraryContent, libraryImportStatus } from '#lib/server/queries/library-content.js';
import { isMainPageRequest, streamMainPage } from '#lib/server/queries/main-page-request.js';
import { collectionData, collectionOptionsSchema, collectionParameters } from '#lib/collection/query.server.js';
import { missingDemand } from '#lib/collection/demand.server.js';
import { profileUser } from '#lib/server/queries/profile-user.js';
import type { Actions, PageServerLoad } from './$types';
import {resolveAction,actionUrl} from '#lib/actions.js';
import { libraryBrowseDefaults, libraryTypeOptions, libraryEntityOptions, type LibraryContent } from '#lib/library.js';
import { requireEnabledCategory } from '#lib/server/experimental.js';
import { AppError } from '#lib/server/security/errors.js';

const loadLibrary = async (event: Parameters<PageServerLoad>[0]) => {
  let { url } = event;
  const { locals, depends, request } = event;
  depends('coast:tracking');
  if (!locals.user) error(401, 'Sign in to browse your library.');
  const userId = locals.user.id;
  const config=await getFeatureConfig(locals.user.id);
  url=actionUrl(url,locals.user.settings?.action,config);
  const parameters=url.searchParams;
  const fallback=libraryTypeOptions(config)[0];
  const view=resolveAction(parameters,locals.user.settings?.action,config);
  const entity=libraryEntityOptions(view,config);
  const defaultKind=entity[0]?.value??'all';
  if (!['overview', 'watch', 'listen', 'play', 'read'].includes(view)) error(400, 'Choose a valid library view.');
  const username = parameters.get('username') || undefined;
  const profile = username ? await profileUser(username) : null;
  const defaults = libraryBrowseDefaults(parameters, !!profile);
  const collection = defaults.collection&&!['artist','playlist'].includes(parameters.get('kind')??''), scope = defaults.scope;
  const category = view === 'listen' ? 'music' : view === 'play' ? 'game' : view === 'read' ? 'reading' : 'screen';
  if(fallback)requireEnabledCategory(config, category);
  const container=parameters.get('kind')==='series'||parameters.get('kind')==='playlist';
  const parsed = v.safeParse(collectionOptionsSchema, { ...collectionParameters(url), ...(parameters.get('kind') === 'artist'||container ? { kind: 'all' } : {}), category, level: 'root' });
  if (!parsed.success) error(400, 'Choose valid Collection filters and a positive page number.');
  const tracking = parameters.get('tracking') ?? (parsed.output.activity === 'active' ? view === 'play' ? 'in-progress' : view === 'read' ? 'reading' : 'progress' : parsed.output.activity === 'completed' && ['watch','overview'].includes(view) ? 'watched' : parsed.output.activity);
  const requestedKind=parameters.get('kind');
  const kind = !requestedKind||requestedKind==='all'?defaultKind:requestedKind;
  if(!entity.some(option=>option.value===kind))error(400,'Choose a media type for this action.');
  const genre = parameters.get('genre') ?? '';
  if (!collection && view === 'watch') {
    const libraryFilters = v.safeParse(libraryOptionsSchema, { page: parsed.output.page, sort:parsed.output.sort,segment:parsed.output.segment,tracking, scope, kind, genre });
    if (!libraryFilters.success) error(400, 'Choose valid library filters and a positive page number.');
  }
  if (!['all', 'available'].includes(scope)) error(400, 'Choose a valid availability scope.');
  const collectionFilters = v.parse(collectionOptionsSchema, { ...parsed.output, kind:container||kind==='artist'?'all':kind, ...(view === 'read' ? { activity: tracking } : {}), availability: parameters.has('scope') ? scope === 'available' ? 'available' : 'all' : parsed.output.availability });
  const browseUrl = new URL(url);
  browseUrl.searchParams.set('surface', view);
  browseUrl.searchParams.set('selection', view === 'listen' ? kind : tracking);
  browseUrl.searchParams.set('scope', scope);
  browseUrl.searchParams.set('kind',kind);
  browseUrl.searchParams.set('collection',String(collection));
  async function readCatalogue() {
    const content: LibraryContent | null = !fallback ? null : !container&&kind!=='artist'&&(collection || view==='listen'&&collectionFilters.segment!=='all')
      ? await collectionData(userId, collectionFilters, username, requestedPageInterval(collectionFilters.page,parameters.get('firstPage')),request.signal)
      : await libraryContent(userId, browseUrl,request.signal);
    const importStatus = !profile && !collection && content?.total === 0 && !content.failure
      && view !== 'play' && kind !== 'playlist' && !genre && tracking === 'all' && collectionFilters.segment === 'all'
      ? await libraryImportStatus(userId) : null;
    return { content, importStatus };
  }
  const read = readCatalogue();
  const deferredLibrary = fallback && isMainPageRequest(event) ? streamMainPage(read, request.signal) : null;
  const catalogue = deferredLibrary ? { content:null, importStatus:null } : await read;
  return {
    view, collection, username: profile?.username ?? null, owner: !profile || profile.id === locals.user.id,
    filters: { ...collectionFilters, genre, tracking, scope, kind },
    ...catalogue, deferredLibrary,
    missing: view !== 'read' && collection && !profile && parameters.get('missing') === 'true'
      ? missingDemand(locals.user.id, new URL(`http://coast/missing?category=${category}&page=${parameters.get('missingPage') ?? 1}`)) : null,
  };
};

export const load = (async (event) => {
  try {
    if(event.locals.user?.access?.libraryOnly)return {
      scoped:await managedLibrary(event.locals.user.id,event.url.searchParams),view:'watch' as const,collection:false,username:null,owner:true,
      filters:{...v.parse(collectionOptionsSchema,{}),genre:'',tracking:'all',scope:'available',kind:'all'},
      content:null,importStatus:null,deferredLibrary:null,missing:null,
    };
    return {...await loadLibrary(event),scoped:null};
  }
  catch (cause) {
    if (cause instanceof AppError) error(cause.status, cause.message);
    if (v.isValiError(cause)) error(400, 'Choose valid Library filters.');
    throw cause;
  }
}) satisfies PageServerLoad;


export const actions: Actions = {
  reconnect: async ({locals,request}) => {
    if(!locals.user?.access?.libraryOnly)return fail(403,{error:'This action is available for assigned Jellyfin accounts.'});
    try {
      await reconnectAssignedJellyfin(locals.user.id,{libraryOnly:true,password:(await request.formData()).get('password')});
      return {reconnected:true};
    } catch(cause) {
      return fail(cause instanceof AppError ? cause.status : 400,{error:cause instanceof AppError ? cause.message : 'Could not sign in to your assigned Jellyfin account.'});
    }
  },
};
