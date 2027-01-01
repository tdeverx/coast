import { jellyfinBook, jellyfinBooks, jellyfinBookPage } from './reading.server';
import {companionPageSchema} from './companion';
import {vrchatDeviceProfile,type VrchatVideoCodec} from '#lib/sharing/vrchat-profile.js';
import { artworkKeys, artworkTypes, type ArtworkType } from '#lib/artwork.js';
import { version } from '#lib/version.js';
import {activeSessionsSchema,streamPresentation} from './streams';
import {ownTags} from '#lib/social/own-tags.js';
import * as v from 'valibot';
import { jellyfinAudiobookFile, jellyfinAudiobookPage } from './audiobooks.server';
import { browseMusic, musicLyrics, musicObservation, musicItems, type MusicBrowseOptions, type MusicScanOptions } from './music.server';
import { jellyfinItemKey, validateJellyfinItems, validateJellyfinPage } from './paging';
import { jellyfinAddedDate } from './added-date.server';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { AppError } from '#lib/server/security/errors.js';
import { namesCredits } from '#lib/playback/credits.js';
import { requiresQualityEncoding, type PlaybackQuality } from '#lib/playback/quality.js';
import { ProviderActionError } from '../contracts';
import type {
  AvailableItem,
  BrowserCapabilities,
  LibraryPage,
  PlaybackSource,
  ProviderTransport,
} from '../contracts';
const str = v.nullish(v.string()),
  num = v.nullish(v.number()),
  bool = v.optional(v.boolean(), false);
const streamSchema = v.object({
  Index: v.number(),
  Type: v.picklist(['Video', 'Audio', 'Subtitle', 'EmbeddedImage', 'Data', 'Lyric']),
  Codec: str,
  Channels: num,
  Language: str,
  DisplayTitle: str,
  Path: str,
  IsDefault: bool,
  IsOriginal: bool,
  IsForced: bool,
  IsExternal: bool,
  DeliveryUrl: str,
  DeliveryMethod: str,
  Width: num,
  Height: num,
  RealFrameRate: num,
  AverageFrameRate: num,
});
const sourceSchema = v.object({
  Id: v.string(),
  Name: str,
  Container: str,
  Bitrate: num,
  RunTimeTicks: num,
  SupportsDirectPlay: bool,
  SupportsDirectStream: bool,
  SupportsTranscoding: bool,
  TranscodingUrl: str,
  TranscodingContainer: str,
  DefaultAudioStreamIndex: num,
  MediaStreams: v.optional(v.array(streamSchema)),
});
const subtitleSourceSchema = v.object({
  Id: v.string(), Name: str,
  MediaStreams: v.optional(v.array(v.object({
    Type: v.string(), Index: v.number(), Codec: str, Language: str, DisplayTitle: str,
    Path: str, IsExternal: bool, IsForced: bool, IsHearingImpaired: bool,
  })), []),
});
const remoteSubtitleSchema = v.object({
  Id: v.pipe(v.string(), v.minLength(1), v.maxLength(250)), ProviderName: v.string(),
  Name: str, Format: str, IsHashMatch: v.nullish(v.boolean()), HearingImpaired: v.nullish(v.boolean()),
  Forced: v.nullish(v.boolean()), AiTranslated: v.nullish(v.boolean()), MachineTranslated: v.nullish(v.boolean()),
  DownloadCount: v.nullish(v.number()),
});
const userDataSchema = v.object({
  Played: v.optional(v.boolean()),
  Key:v.nullish(v.string()), ItemId:v.nullish(v.string()),
  IsFavorite: v.optional(v.boolean()),
  PlaybackPositionTicks: num,
  PlayCount: num,
  LastPlayedDate: str,
});
const itemSchema = v.object({
  Id: v.string(),
  Etag: str,
  Name: str,
  Type: v.picklist(['Movie', 'Series', 'Season', 'Episode']),
  UserData: v.nullish(userDataSchema),
  OriginalTitle: str,
  SortName: str,
  Status: str,
  CommunityRating: num,
  Taglines: v.fallback(v.optional(v.array(v.string())),undefined),
  Studios: v.fallback(v.optional(v.array(v.object({Id:str,Name:v.string()}))),undefined),
  People: v.fallback(v.optional(v.array(v.object({Id:str,Name:v.string(),Role:str,Type:str}))),undefined),
  Overview: str,
  ProductionYear: num,
  PremiereDate: str,
  AirTime: str,
  DateCreated: str,
  RunTimeTicks: num,
  RecursiveItemCount: num,
  IndexNumber: num,
  ParentIndexNumber: num,
  ParentId: str,
  SeriesId: str,
  SeriesName: str,
  ProviderIds: v.optional(v.record(v.string(), v.string()), {}),
  Genres: v.nullish(v.array(v.string())),
  OfficialRating: str,
  CustomRating: str,
  SourceType: str,
  LocationType: str,
  Tags: v.optional(v.array(v.string())),
  MediaSources: v.optional(v.array(sourceSchema)),
  ImageTags: v.optional(v.record(v.string(), v.string()), {}),
  BackdropImageTags: v.optional(v.array(v.string()), []),
  ScreenshotImageTags: v.nullish(v.array(v.string()), []),
  Chapters: v.nullish(v.array(v.object({ ImageTag: str })), []),
});
const identitySchema = v.object({
  Id: v.string(),
  ServerName: v.string(),
  Version: v.string(),
  ProductName: v.optional(v.string()),
});
// ProviderIds can also contain shared membership IDs such as TmdbCollection.
// Only identifiers of this title may participate in canonical identity matching.
const canonicalIdProviders = new Set(['tmdb', 'imdb', 'tvdb']);
export function jellyfinAuthorization(deviceId: string, token?: string) {
  return `MediaBrowser Client="Coast", Device="Coast Web", DeviceId="${deviceId.replace(/[^\w-]/g, '')}", Version="${version}"${token ? `, Token="${token.replace(/["\\\r\n]/g, '')}"` : ''}`;
}
function subtitleFingerprint(track: {Path?:string|null;IsExternal:boolean;Index:number;Codec?:string|null;Language?:string|null;DisplayTitle?:string|null}) {
  if(track.IsExternal&&!track.Path)return undefined;
  const identity=track.IsExternal?['file',track.Path]:['embedded',track.Index,track.Codec,track.Language,track.DisplayTitle];
  return new Bun.CryptoHasher('sha256').update(JSON.stringify(identity)).digest('hex');
}
function source(data: v.InferOutput<typeof sourceSchema>): PlaybackSource {
  return {
    id: data.Id,
    name: data.Name || data.Container || 'Original',
    container: data.Container || undefined,
    bitrate: data.Bitrate ?? undefined,
    durationSeconds: data.RunTimeTicks ? data.RunTimeTicks / 10000000 : undefined,
    directPlay: data.SupportsDirectPlay,
    directStream: data.SupportsDirectStream,
    transcoding: data.SupportsTranscoding,
    transcodingUrl: data.TranscodingUrl || undefined,
    transcodingContainer: data.TranscodingContainer || undefined,
    defaultAudioStreamIndex: data.DefaultAudioStreamIndex ?? undefined,
    streams: (data.MediaStreams ?? []).filter(
      (s) => s.Type === 'Video' || s.Type === 'Audio' || s.Type === 'Subtitle'
    ).map((s) => ({
      index: s.Index,
      type: s.Type as 'Video' | 'Audio' | 'Subtitle',
      codec: s.Codec || undefined,
      channels: s.Channels ?? undefined,
      language: s.Language || undefined,
      title: s.DisplayTitle || undefined,
      isDefault: s.IsDefault,
      isOriginal: s.IsOriginal,
      isForced: s.IsForced,
      isExternal: s.IsExternal,
      subtitleFingerprint:s.Type==='Subtitle'?subtitleFingerprint(s):undefined,
      deliveryUrl: s.DeliveryUrl || undefined,
      deliveryMethod: s.DeliveryMethod || undefined,
      width: s.Width ?? undefined,
      height: s.Height ?? undefined,
      frameRate: s.RealFrameRate ?? s.AverageFrameRate ?? undefined,
    })),
    // Availability persists this snapshot. Absolute subtitle paths stay on the adapter side.
    raw: data.MediaStreams?.some(stream=>stream.Path!=null)
      ? {...data,MediaStreams:data.MediaStreams.map(({Path:_path,...stream})=>stream)}
      : data,
  };
}
function mapUserData(data: v.InferOutput<typeof userDataSchema>): NonNullable<AvailableItem['userData']> {
  return {
    played: data.Played??false,
    favourite: data.IsFavorite,
    positionSeconds: Math.max(0, (data.PlaybackPositionTicks ?? 0) / 10000000),
    playCount: Math.max(0, Math.floor(data.PlayCount ?? 0)),
    lastPlayedAt: data.LastPlayedDate || undefined,
  };
}
function mapLibraryItem(i: v.InferOutput<typeof itemSchema>): AvailableItem {
  const kind = ({ Movie: 'movie', Series: 'show', Season: 'season', Episode: 'episode' } as const)[
    i.Type
  ];
  const title =
    i.Name?.trim() ||
    i.OriginalTitle?.trim() ||
    (kind === 'episode' ? `Episode ${i.IndexNumber ?? '?'}` : i.Id);
  return {
    id: i.Id,
    version: i.Etag || undefined,
    kind,
    emptyPlaybackSources: i.MediaSources?.length === 0 || undefined,
    addedAt: jellyfinAddedDate(i.DateCreated),
    access: {sourceType:i.SourceType, locationType:i.LocationType, tags:i.Tags, officialRating:i.OfficialRating, customRating:i.CustomRating},
    expectedMembers: (kind === 'show' || kind === 'season') ? i.RecursiveItemCount ?? undefined : undefined,
    parentId: i.ParentId || undefined,
    showId: i.SeriesId || undefined,
    showTitle: i.SeriesName || undefined,
    seasonNumber: (kind === 'season' ? i.IndexNumber : i.ParentIndexNumber) ?? undefined,
    episodeNumber: kind === 'episode' ? (i.IndexNumber ?? undefined) : undefined,
    userData: i.UserData ? mapUserData(i.UserData) : undefined,
    metadata: {
      provider: 'jellyfin',
      externalId: i.Id,
      kind,
      title,
      originalTitle: i.OriginalTitle || undefined,
      overview: i.Overview || undefined,
      releaseDate: i.PremiereDate?.slice(0, 10),
      airSchedule: kind==='show'&&i.AirTime ? {time:i.AirTime} : undefined,
      runtimeMinutes: i.RunTimeTicks ? Math.round(i.RunTimeTicks / 600000000) : undefined,
      genres: i.Genres ?? undefined,
      facts: {
        status:i.Status?.slice(0,100), sortTitle:i.SortName?.slice(0,250), tagline:i.Taglines?.[0]?.slice(0,500),
        audience:i.CommunityRating != null ? {score:i.CommunityRating,scale:10} : undefined,
        studios:i.Studios?.slice(0,24).map(studio=>({id:studio.Id??undefined,name:studio.Name.slice(0,250)})),
        credits:i.People?.slice(0,40).flatMap(person=>person.Id&&person.Type
          ? [{id:person.Id,name:person.Name.slice(0,250),role:(person.Role||person.Type).slice(0,150)}] : []),
      },
      certificate: i.OfficialRating || undefined,
      // An empty list clears what was there. Seasons and episodes only repeat their show's.
      tasteFeatures: i.Tags && (kind === 'movie' || kind === 'show') ? { tags: ownTags(i.Tags) } : undefined,
      externalIds: Object.fromEntries(
        Object.entries(i.ProviderIds)
          .filter(
            ([provider, value]) =>
              canonicalIdProviders.has(provider.toLowerCase()) && value.trim() !== ''
          )
          .map(([provider, value]) => [provider.toLowerCase(), value.trim()])
      ),
      seasonNumber: (kind === 'season' ? i.IndexNumber : i.ParentIndexNumber) ?? undefined,
      episodeNumber: kind === 'episode' ? (i.IndexNumber ?? undefined) : undefined,
    },
    sources: (i.MediaSources ?? []).map(source),
    artwork: Object.fromEntries(
      artworkKeys.flatMap((type) => {
        const index = type === 'chapter' ? i.Chapters.findIndex((chapter) => chapter.ImageTag) : 0;
        const tag =
          type === 'backdrop'
            ? i.BackdropImageTags[0]
            : type === 'screenshot'
              ? i.ScreenshotImageTags[0] || i.ImageTags.Screenshot
              : type === 'chapter'
                ? i.Chapters[index]?.ImageTag || i.ImageTags.Chapter
                : i.ImageTags[artworkTypes[type].jellyfin];
        return tag ? [[type, { tag, index: Math.max(0, index) }]] : [];
      })
    ),
  };
}
/** What every listing needs. `Etag` changes whenever Jellyfin saves the item, its files or its subtitles, never when somebody watches it. */
const briefFields = 'Etag,DateCreated,ProviderIds,RecursiveItemCount,Tags,CustomRating,ParentId';
const memberFields = `${briefFields},MediaSources`;
const libraryFields = `${briefFields},Overview,Genres,OriginalTitle,Chapters,AirTime,SortName,Taglines,Studios`;
export class JellyfinAdapter {
  private memberLimit = 500;
  async mediaSegments(itemId:string,signal?:AbortSignal) {
    const result = await this.call(`/MediaSegments/${encodeURIComponent(itemId)}`,{signal});
    const parsed=v.parse(v.object({Items:v.pipe(v.array(v.object({Type:v.string(),StartTicks:v.number(),EndTicks:v.number()})),v.maxLength(256))}),result);
    return parsed.Items.filter(segment=>Number.isFinite(segment.StartTicks)&&Number.isFinite(segment.EndTicks)
      &&segment.StartTicks>=0&&segment.EndTicks>segment.StartTicks)
      .map(segment=>({type:segment.Type,start:segment.StartTicks/10_000_000,end:segment.EndTicks/10_000_000}));
  }
  async playbackChapters(itemId:string,userId:string,signal?:AbortSignal){
    const item=v.parse(v.object({Id:v.string(),Chapters:v.optional(v.pipe(v.array(v.object({StartPositionTicks:v.number(),Name:v.nullish(v.string())})),v.maxLength(512)),[])}),
      await this.call(`/Users/${encodeURIComponent(userId)}/Items/${encodeURIComponent(itemId)}?Fields=Chapters`,{signal}));
    validateJellyfinItems([item],[itemId]);
    return item.Chapters.map(chapter=>({start:chapter.StartPositionTicks/10_000_000,...(namesCredits(chapter.Name)&&{credits:true as const})}));
  }
  /** Where each chapter begins, with its name and the picture the server took of it. `index` is its place among all of them, which the picture is asked for by. */
  async scenes(itemId:string,userId:string,signal?:AbortSignal){
    const chapter=v.object({StartPositionTicks:v.number(),Name:v.nullish(v.string()),ImageTag:v.nullish(v.string())});
    const item=v.parse(v.object({Id:v.string(),Chapters:v.optional(v.pipe(v.array(chapter),v.maxLength(512)),[])}),
      await this.call(`/Users/${encodeURIComponent(userId)}/Items/${encodeURIComponent(itemId)}?Fields=Chapters`,{signal}));
    validateJellyfinItems([item],[itemId]);
    return item.Chapters.map(({StartPositionTicks,Name,ImageTag},index)=>({start:StartPositionTicks/10_000_000,name:Name?.trim()||undefined,tag:ImageTag||undefined,index}));
  }
  /** Every picture the server keeps of an item, each under the place it is asked for by. Stills of chapters have a row of their own, see `scenes`. */
  async pictures(itemId:string,userId:string,signal?:AbortSignal):Promise<{type:ArtworkType;tag:string;index:number;width?:number|null;height?:number|null}[]>{
    // How large they are is only said elsewhere, and a server that doesn't say so still shows them.
    const sizes=this.call(`/Items/${encodeURIComponent(itemId)}/Images`,{signal})
      .then(raw=>v.parse(v.array(v.object({ImageTag:str,Width:num,Height:num})),raw)).catch(()=>[]);
    const item=v.parse(v.object({Id:v.string(),ImageTags:v.nullish(v.record(v.string(),v.string())),BackdropImageTags:v.nullish(v.array(v.string())),ScreenshotImageTags:v.nullish(v.array(v.string()))}),
      await this.call(`/Users/${encodeURIComponent(userId)}/Items/${encodeURIComponent(itemId)}`,{signal}));
    validateJellyfinItems([item],[itemId]);
    const sized=new Map((await sizes).map(({ImageTag,Width,Height})=>[ImageTag,{width:Width,height:Height}]));
    return artworkKeys.filter(type=>type!=='chapter').flatMap(type=>{
      const own=item.ImageTags?.[artworkTypes[type].jellyfin];
      const tags=type==='backdrop'?item.BackdropImageTags??[]:type==='screenshot'&&item.ScreenshotImageTags?.length?item.ScreenshotImageTags:own?[own]:[];
      return tags.map((tag,index)=>({type,tag,index,...sized.get(tag)}));
    });
  }
  /** Every picture the server's own sources have for an item, in every language. It asks them now, so this can take a while. */
  async offeredPictures(itemId:string,signal?:AbortSignal):Promise<{type:ArtworkType;url:string;small?:string;width?:number|null;height?:number|null}[]>{
    const text=v.nullish(v.string());
    const {Images}=v.parse(v.object({Images:v.nullish(v.array(v.object({Type:text,Url:text,ThumbnailUrl:text,Width:num,Height:num})))}),
      await this.call(`/Items/${encodeURIComponent(itemId)}/RemoteImages?includeAllLanguages=true`,{signal}));
    return (Images??[]).flatMap(({Type,Url,ThumbnailUrl,Width,Height})=>{
      const type=artworkKeys.find(key=>artworkTypes[key].jellyfin===Type);
      return type&&Url?[{type,url:Url,small:ThumbnailUrl||undefined,width:Width,height:Height}]:[];
    });
  }
  constructor(
    private request: ProviderTransport,
    private deviceId: string,
    private token?: string
  ) {}
  private call(path: string, init: RequestInit = {}) {
    return this.request(path, {
      ...init,
      headers: {
        Authorization: jellyfinAuthorization(this.deviceId, this.token),
        'Content-Type': 'application/json',
        ...init.headers,
      },
    });
  }
  async companionChanges(epoch?:string,cursor=0){
    const query=new URLSearchParams({cursor:String(cursor)});if(epoch)query.set('epoch',epoch);
    return v.parse(companionPageSchema,await this.call(`/Coast/Changes?${query}`));
  }
  async createUser(name:string,password:string){return v.parse(v.object({Id:v.string()}),await this.call('/Users/New',{method:'POST',body:JSON.stringify({Name:name,Password:password})}));}
  async userForProvisioning(id:string){const user=v.parse(v.object({Id:v.string(),Name:v.string(),Policy:v.record(v.string(),v.unknown()),Configuration:v.optional(v.record(v.string(),v.unknown()))}),await this.call(`/Users/${encodeURIComponent(id)}`));if(jellyfinItemKey(user.Id)!==jellyfinItemKey(id))throw new ProviderActionError('Jellyfin returned an unexpected user.','identity');return user;}
  async setProvisionPolicy(id:string,policy:Record<string,unknown>){await this.call(`/Users/${encodeURIComponent(id)}/Policy`,{method:'POST',body:JSON.stringify(policy)});}
  async setProvisionConfiguration(id:string,configuration:Record<string,unknown>){
    await this.call(`/Users/${encodeURIComponent(id)}/Configuration`,{method:'POST',body:JSON.stringify(configuration)});
  }
  async setProvisionPassword(id:string,password:string){await this.call(`/Users/Password?userId=${encodeURIComponent(id)}`,{method:'POST',body:JSON.stringify({NewPw:password,ResetPassword:false})});}
  async virtualFolders(){return v.parse(v.array(v.object({ItemId:v.string(),Name:v.optional(v.string()),CollectionType:v.nullish(v.string())})),await this.call('/Library/VirtualFolders'));}
  async verifyManagementKey() {
    await this.virtualFolders();
    try { await this.call('/Users/Me'); }
    catch(cause) {
      // Jellyfin returns 400 when the accepted credential has no signed-in user.
      if(cause instanceof ProviderHttpError&&cause.status===400)return;
      throw cause;
    }
    throw new AppError(400,'Use a Jellyfin Dashboard API key. This credential is linked to a personal Jellyfin account.');
  }
  async sessions(userId:string) {
    const sessions=v.parse(v.array(v.object({UserId:v.optional(v.string()),NowPlayingItem:v.optional(v.nullable(v.object({Id:v.string(),Type:v.optional(v.string())}))),PlayState:v.optional(v.nullable(v.object({IsPaused:v.optional(v.boolean(),false)})))})),await this.call('/Sessions?ActiveWithinSeconds=120'));
    // Administrator accounts may see everyone; never import another user's live session.
    return sessions.filter(session=>session.UserId===userId);
  }
  async activeStreams(){
    const sessions=v.parse(activeSessionsSchema,await this.call('/Sessions?ActiveWithinSeconds=120'));
    return sessions.flatMap(session=>{const stream=streamPresentation(session);return stream?[stream]:[];});
  }
  async identity(expectedId?: string, signal?: AbortSignal) {
    signal?.throwIfAborted();
    const info = v.parse(identitySchema, await this.call('/System/Info/Public', {signal}));
    if (info.ProductName !== 'Jellyfin Server')
      throw new ProviderActionError('The endpoint is not a Jellyfin server.', 'identity');
    if (expectedId && info.Id !== expectedId)
      throw new ProviderActionError(
        'Jellyfin server identity changed. Administrator review is required.',
        'identity'
      );
    return { id: info.Id, name: info.ServerName, version: info.Version };
  }
  async authenticate(username: string, password: string, expectedId?: string) {
    const identity = await this.identity(expectedId);
    const auth = v.parse(
      v.object({
        AccessToken: v.string(),
        ServerId: v.string(),
        User: v.object({ Id: v.string(), Name: v.string() }),
      }),
      await this.call('/Users/AuthenticateByName', {
        method: 'POST',
        body: JSON.stringify({ Username: username, Pw: password }),
      })
    );
    if (auth.ServerId !== identity.id)
      throw new ProviderActionError(
        'Jellyfin authentication returned an unexpected server identity.',
        'identity'
      );
    return {
      id: auth.User.Id,
      username: auth.User.Name,
      accessToken: auth.AccessToken,
      serverId: auth.ServerId,
    };
  }
  async library(userId: string, offset = 0, since?: string, scope: 'library' | 'user' | 'seed' = 'library', filter?: 'IsPlayed' | 'IsResumable' | 'IsFavorite', parentId?: string, brief = false): Promise<LibraryPage> {
    // A filtered bootstrap can hydrate an entire page of missing titles.
    // Keep it smaller than a full inventory. Detail requests still use 100 IDs.
    let limit = scope === 'seed' ? 10 : scope === 'user' ? Math.min(this.memberLimit, filter ? 250 : 500) : brief ? 500 : 100;
    const query = new URLSearchParams({
      userId,
      recursive: 'true',
      includeItemTypes: scope === 'seed' ? 'Movie,Episode' : 'Movie,Series,Season,Episode',
      // Source identities/editions are needed for per-user access. Individual
      // streams are obtained from playback info when playback is requested.
      fields: brief ? briefFields : scope !== 'library' ? memberFields : libraryFields,
      enableImages: String(scope === 'library' && !brief),
      enableUserData: String(scope !== 'library'),
      enableImageTypes: artworkKeys.map((type) => artworkTypes[type].jellyfin).join(','),
      startIndex: String(offset),
      limit: String(limit),
      sortBy: 'SortName',
      sortOrder: 'Ascending',
      enableTotalRecordCount: 'true',
      ...(scope==='library'&&since ? { minDateLastSaved:v.parse(v.pipe(v.string(),v.isoTimestamp()),since) } : {}),
      ...(filter ? {filters: filter} : {}),
      ...(parentId ? {parentId} : {}),
    });
    const response = await this.call(`/Items?${query}`).catch(error => {
      // Retry a slow or oversized member page once at the same offset.
      // Keep the lower limit for the rest of this scan. Denials, cancellation
      // and invalid payloads must still fail without another request.
      if (limit<=100 || !(error instanceof Error)) throw error;
      const oversized=['The service response is too large.', 'Service response exceeded its size limit.'].includes(error.message);
      if (!oversized && error.name!=='TimeoutError') throw error;
      limit = this.memberLimit = oversized || limit<=250 ? 100 : 250;
      query.set('limit',String(limit));
      return this.call(`/Items?${query}`);
    });
    const page = v.parse(
      v.object({
        Items: v.array(itemSchema),
        TotalRecordCount: v.number(),
        StartIndex: v.optional(v.number()),
      }),
      response
    );
    const items: AvailableItem[] = page.Items.map(mapLibraryItem);
    validateJellyfinPage(page, offset, limit, 'library');
    const next = offset + page.Items.length;
    return {
      items,
      total: page.TotalRecordCount,
      nextOffset: next < page.TotalRecordCount ? next : null,
    };
  }
  /** Token-owned policy: a caller-supplied ID never determines which account is proved. */
  async accessIdentity(userId: string, signal?: AbortSignal) {
    const user=v.parse(v.object({Id:v.string(),ServerId:v.string(),Policy:v.record(v.string(),v.unknown())}),await this.call('/Users/Me', {signal}));
    if(jellyfinItemKey(user.Id)!==jellyfinItemKey(userId))throw new ProviderActionError('Jellyfin returned an unexpected user identity.','identity');
    return user;
  }
  async downloadPolicy(userId: string, serverId: string | null, signal?: AbortSignal) {
    const user = await this.accessIdentity(userId, signal);
    if (!serverId || user.ServerId !== serverId)
      throw new ProviderActionError('Jellyfin server identity changed. Administrator review is required.', 'identity');
    return user.Policy;
  }
  async downloadAllowed(userId: string, serverId: string | null, signal?: AbortSignal) {
    const policy = await this.downloadPolicy(userId, serverId, signal);
    return policy.IsDisabled === false && policy.EnableContentDownloading === true;
  }
  /** Real visible CollectionFolder IDs, before optional custom view grouping. */
  async screenLibraries(userId: string) {
    return (await this.visibleLibraries(userId)).map(folder => folder.id).sort();
  }
  async visibleLibraries(userId: string) {
    const folders=v.parse(v.array(v.object({Id:v.string(),Name:v.optional(v.string())})),await this.call(`/UserViews/GroupingOptions?userId=${encodeURIComponent(userId)}`));
    const ids=folders.map(folder=>jellyfinItemKey(folder.Id));
    if(ids.some(id=>!/^[a-f0-9]{32}$/.test(id))||new Set(ids).size!==ids.length)throw new Error('Jellyfin returned invalid library identities.');
    return folders.map((folder,index) => ({id:ids[index],name:folder.Name || ids[index]}));
  }
  /** Everything on the account's own home, music and books too: `visibleLibraries` only knows movies, shows and mixed ones, as those are what Jellyfin groups. */
  async visibleViews(userId: string) {
    const {Items}=v.parse(v.object({Items:v.array(v.object({Id:v.string(),CollectionType:v.nullish(v.string())}))}),await this.call(`/UserViews?userId=${encodeURIComponent(userId)}&includeHidden=true&includeExternalContent=false`));
    return Items.map(view=>({id:jellyfinItemKey(view.Id),type:view.CollectionType?.toLowerCase() ?? ''}));
  }
  async userPolicy(userId: string) {
    const user = v.parse(
      v.object({
        Id: v.string(),
        Name: v.string(),
        Policy: v.object({ IsAdministrator: v.boolean(), IsDisabled: v.boolean() }),
      }),
      await this.call(`/Users/${encodeURIComponent(userId)}`)
    );
    if (jellyfinItemKey(user.Id) !== jellyfinItemKey(userId))
      throw new ProviderActionError('Jellyfin returned an unexpected user identity.', 'identity');
    return { administrator: user.Policy.IsAdministrator, disabled: user.Policy.IsDisabled };
  }
  async item(userId: string, id: string) {
    const item = v.parse(
        itemSchema,
        await this.call(`/Users/${encodeURIComponent(userId)}/Items/${encodeURIComponent(id)}?fields=DateCreated,ParentId`)
      );
    validateJellyfinItems([item], [id]);
    return mapLibraryItem({...item, Id:id});
  }
  /** Missing individual items do not imply a missing Items endpoint or account. */
  async itemIfAvailable(userId: string, id: string) {
    try { return await this.item(userId, id); }
    catch (error) {
      if (error instanceof ProviderHttpError && [404, 410].includes(error.status)) return null;
      throw error;
    }
  }
  async itemUserData(userId: string, itemId: string) {
    const value = v.parse(v.nullish(userDataSchema), await this.call(
      `/UserItems/${encodeURIComponent(itemId)}/UserData?${new URLSearchParams({userId})}`
    ));
    return value ? mapUserData(value) : undefined;
  }
  async canManageSubtitles(userId: string, signal?: AbortSignal) {
    const user = v.parse(v.object({ Id: v.string(), Policy: v.object({
      IsDisabled: bool, EnableSubtitleManagement: bool,
    }) }), await this.call(`/Users/${encodeURIComponent(userId)}`, { signal }));
    return jellyfinItemKey(user.Id) === jellyfinItemKey(userId) &&
      !user.Policy.IsDisabled && user.Policy.EnableSubtitleManagement;
  }
  async subtitleSources(userId: string|undefined, itemId: string, signal?: AbortSignal) {
    const result = v.parse(v.object({ MediaSources: v.optional(v.array(subtitleSourceSchema), []) }),
      await this.call(`/Items/${encodeURIComponent(itemId)}/PlaybackInfo${userId?'?'+new URLSearchParams({userId}):''}`, { signal }));
    return result.MediaSources.map(source => ({
      id: source.Id,
      label: source.Name || 'Original',
      tracks: source.MediaStreams.filter(stream => stream.Type === 'Subtitle').map(stream => ({
        type: 'Subtitle' as const, index: stream.Index, codec: stream.Codec ?? undefined,
        title: stream.DisplayTitle ?? undefined, language: stream.Language ?? undefined,
        external: stream.IsExternal, forced: stream.IsForced, sdh: stream.IsHearingImpaired, path: stream.Path,
        subtitleFingerprint:subtitleFingerprint(stream),
      })),
    }));
  }
  async remoteSubtitles(itemId: string, language: string, signal: AbortSignal) {
    const list = v.parse(v.array(v.unknown()), await this.call(
      `/Items/${encodeURIComponent(itemId)}/RemoteSearch/Subtitles/${encodeURIComponent(language)}`, { signal }));
    return list.flatMap(result => {
      const parsed = v.safeParse(remoteSubtitleSchema, result);
      return parsed.success && parsed.output.ProviderName.toLowerCase().replace(/\s+/g, '') === 'opensubtitles'
        ? [parsed.output] : [];
    });
  }
  async downloadSubtitle(itemId: string, resultId: string) {
    await this.call(`/Items/${encodeURIComponent(itemId)}/RemoteSearch/Subtitles/${encodeURIComponent(resultId)}`, { method: 'POST' });
  }
  async deleteExternalSubtitle(itemId:string,index:number) {
    await this.call(`/Videos/${encodeURIComponent(itemId)}/Subtitles/${index}`,{method:'DELETE'});
  }
  /** Hydrate only missing shared mappings under this account's access policy. */
  async items(userId: string, ids: string[], viewingKeys?:Map<string,string>): Promise<AvailableItem[]> {
    const requested = [...new Map(ids.map(id => [jellyfinItemKey(id), id])).values()];
    const result: AvailableItem[] = [];
    for (let offset = 0; offset < requested.length; offset += 100) {
      const batch = requested.slice(offset, offset + 100);
      const query = new URLSearchParams({userId, ids: batch.join(','), recursive: 'true',
        includeItemTypes: 'Movie,Series,Season,Episode',
        fields: 'Etag,DateCreated,ProviderIds,MediaSources,Overview,Genres,OriginalTitle,Chapters,RecursiveItemCount,ParentId',
        enableImages: 'true', enableUserData: 'true', enableTotalRecordCount: 'true',
        startIndex: '0', limit: String(batch.length)});
      const page = v.parse(v.object({Items: v.array(itemSchema), TotalRecordCount: v.number(), StartIndex: v.optional(v.number())}), await this.call(`/Items?${query}`));
      validateJellyfinPage(page, 0, batch.length, 'library');
      validateJellyfinItems(page.Items, batch);
      if (page.TotalRecordCount !== page.Items.length) throw new Error('Jellyfin returned an incomplete item lookup.');
      const identities = new Map(batch.map(id => [jellyfinItemKey(id), id]));
      if(viewingKeys)for(const item of page.Items){
        const data=item.UserData, key=jellyfinItemKey(item.Id);
        if(!data?.Key||data.ItemId&&jellyfinItemKey(data.ItemId)!==key||typeof data.Played!=='boolean'||
           !Number.isSafeInteger(data.PlayCount)||data.PlayCount!<0||!Number.isSafeInteger(data.PlaybackPositionTicks)||
           data.PlaybackPositionTicks!<0||data.LastPlayedDate!=null&&!Number.isFinite(Date.parse(data.LastPlayedDate)))continue;
        viewingKeys.set(identities.get(key)!,data.Key);
      }
      result.push(...page.Items.map(item => mapLibraryItem({...item, Id: identities.get(jellyfinItemKey(item.Id))!})));
    }
    return result;
  }
  /** The same as a full listing says, for the items a brief one showed to be new or changed. */
  async listed(userId: string, ids: string[], scope: 'library' | 'user') {
    const result: AvailableItem[] = [];
    for (let offset = 0; offset < ids.length; offset += 100) {
      const batch = ids.slice(offset, offset + 100);
      const query = new URLSearchParams({userId, ids: batch.join(','), recursive: 'true', includeItemTypes: 'Movie,Series,Season,Episode',
        fields: scope === 'library' ? libraryFields : memberFields,
        enableImages: String(scope === 'library'), enableUserData: String(scope === 'user'),
        enableImageTypes: artworkKeys.map((type) => artworkTypes[type].jellyfin).join(','),
        startIndex: '0', limit: String(batch.length), enableTotalRecordCount: 'true'});
      const page = v.parse(v.object({Items: v.array(itemSchema), TotalRecordCount: v.number(), StartIndex: v.optional(v.number())}), await this.call(`/Items?${query}`));
      validateJellyfinPage(page, 0, batch.length, 'library');
      validateJellyfinItems(page.Items, batch);
      result.push(...page.Items.map(mapLibraryItem));
    }
    return result;
  }
  async readingItem(userId: string, id: string, signal?:AbortSignal) { return jellyfinBook((path,init)=>this.call(path,init),userId,id,signal); }
  async audiobookPage(userId: string, offset = 0) { return jellyfinAudiobookPage((path, init) => this.call(path, init), userId, offset); }
  async audiobookFile(userId: string, id: string, signal?: AbortSignal) { return jellyfinAudiobookFile((path, init) => this.call(path, { ...init, signal }), userId, id); }
  async readingPage(userId:string,offset=0){return jellyfinBookPage((path,init)=>this.call(path,init),userId,'',offset);}
  async readingLibrary(userId: string, search: string, offset=0, signal?:AbortSignal) { return jellyfinBooks((path,init)=>this.call(path,{...init,signal}),userId,search,offset); }
  async musicLibrary(userId: string, options: MusicBrowseOptions = {}, scan?: MusicScanOptions,signal?:AbortSignal) {
    return browseMusic((path, init) => this.call(path, {...init,signal}), userId, options, scan);
  }
  async musicItems(userId: string, ids: string[]) {
    return musicItems((path, init) => this.call(path, init), userId, ids);
  }
  async musicItem(userId: string, id: string,signal?:AbortSignal) {
    return (await this.musicObservation(userId,id,signal)).item;
  }
  async musicObservation(userId: string, id: string,signal?:AbortSignal) {
    return musicObservation((path, init) => this.call(path, {...init,signal}), userId, id);
  }
  /** None where the song has none, or the server is from before it knew of any. */
  async musicLyrics(id: string, signal?: AbortSignal) {
    try { return await musicLyrics((path, init) => this.call(path, { ...init, signal }), id); } catch (error) { if (error instanceof ProviderHttpError && error.status === 404) return []; throw error; }
  }
  async setMusicFavourite(userId: string, id: string, value: boolean) {
    const item = await this.musicItem(userId, id);
    if (item.favourite === value) return;
    await this.call(
      `/UserFavoriteItems/${encodeURIComponent(id)}?userId=${encodeURIComponent(userId)}`,
      {
        method: value ? 'POST' : 'DELETE',
      }
    );
  }
  /** The companion's existing endpoint accepts any video item, despite its route name. */
  async mediaCrop(itemId:string,signal?:AbortSignal){
    signal?.throwIfAborted();
    try{
      const edge=v.pipe(v.number(),v.integer(),v.minValue(0),v.maxValue(32768));
      const result=v.parse(v.object({Crop:v.nullable(v.object({Width:edge,Height:edge,X:edge,Y:edge})),Error:v.nullish(v.string())}),
        await this.call('/Coast/TrailerCrop',{method:'POST',body:JSON.stringify({ItemId:itemId}),signal}));
      if(result.Error)throw new Error('The companion could not analyze the video crop.');
      return result.Crop;
    }catch(error){if(error instanceof ProviderHttpError&&error.status===404)return null;throw error;}
  }
  async localTrailers(userId: string, itemId: string,signal?:AbortSignal) {
    signal?.throwIfAborted();
    return v
      .parse(
        v.array(v.object({ Id: v.string(), Name: v.string() })),
        await this.call(
          `/Items/${encodeURIComponent(itemId)}/LocalTrailers?userId=${encodeURIComponent(userId)}`,{signal}
        )
      )
      .map((item) => ({ id: item.Id, name: item.Name }));
  }
  async playbackInfo(
    itemId: string,
    userId: string,
    capabilities: BrowserCapabilities,
    maxBitrate: number,
    options: { shared?: boolean; vrchatCodec?: VrchatVideoCodec; deviceId?: string; signal?: AbortSignal; probe?: boolean; quality?: PlaybackQuality; sourceId?: string } = {}
  ) {
    options.signal?.throwIfAborted();
    const { quality } = options;
    const directStream = !options.shared && !requiresQualityEncoding(quality);
    const direct = directStream && quality?.audioTrack === undefined;
    const profile = {
      Name: 'Coast browser',
      MaxStreamingBitrate: maxBitrate,
      MaxStaticBitrate: maxBitrate,
      DirectPlayProfiles: options.shared ? [] : [
        {
          Container: capabilities.containers.join(','),
          AudioCodec: capabilities.audioCodecs.join(','),
          Type: 'Audio',
        },
        {
          Container: capabilities.containers.join(','),
          VideoCodec: capabilities.videoCodecs.join(','),
          AudioCodec: capabilities.audioCodecs.join(','),
          Type: 'Video',
        },
      ],
      TranscodingProfiles: [
        {
          Container: 'ts',
          Type: 'Audio',
          AudioCodec: 'aac',
          Protocol: 'hls',
          Context: 'Streaming',
          MaxAudioChannels: '2',
          MinSegments: 1,
        },
        {
          Container: quality?.videoCodec === 'hevc' ? 'mp4' : 'ts',
          Type: 'Video',
          VideoCodec: quality?.videoCodec ?? 'h264',
          AudioCodec: quality?.audioCodec ?? 'aac',
          Protocol: 'hls',
          Context: 'Streaming',
          MaxAudioChannels: String(quality?.audioChannels ?? 2),
          MinSegments: 1,
          BreakOnNonKeyFrames: !options.shared,
        },
      ],
      SubtitleProfiles: [
        { Format: 'vtt', Method: 'External' },
        { Format: 'srt', Method: 'External' },
        { Format: 'ass', Method: 'Encode' },
        { Format: 'pgssub', Method: 'Encode' },
      ],
    };
    const info = v.parse(
      v.object({
        MediaSources: v.optional(v.array(sourceSchema), []),
        PlaySessionId: str,
        ErrorCode: str,
      }),
      await this.call(`/Items/${encodeURIComponent(itemId)}/PlaybackInfo`, {
        signal: options.signal,
        method: 'POST',
        body: JSON.stringify({
          UserId: userId,
          MaxStreamingBitrate: maxBitrate,
          DeviceProfile: options.vrchatCodec ? {...vrchatDeviceProfile(options.vrchatCodec),MaxStreamingBitrate:maxBitrate,MaxStaticBitrate:maxBitrate} : profile,
          EnableDirectPlay: direct,
          EnableDirectStream: directStream,
          EnableTranscoding: quality?.mode !== 'direct',
          ...(options.sourceId ? { MediaSourceId: options.sourceId } : {}),
          ...(quality?.audioTrack !== undefined ? { AudioStreamIndex: quality.audioTrack } : {}),
          ...(quality?.audioChannels ? { MaxAudioChannels: quality.audioChannels } : {}),
          ...(options.probe ? {AutoOpenLiveStream: false} : {}),
          AllowVideoStreamCopy: !options.shared && !quality?.videoCodec && !quality?.maxHeight,
          AllowAudioStreamCopy: !options.shared && !quality?.audioCodec && !quality?.audioChannels,
          ...(options.deviceId ? {DeviceId:options.deviceId} : {}),
        }),
      })
    );
    if (info.ErrorCode === 'NoCompatibleStream')
      throw new AppError(404, 'Jellyfin has no playable stream for this title.', 'playback_source_unavailable');
    if (info.ErrorCode) throw new Error(`Jellyfin playback is unavailable (${info.ErrorCode}).`);
    return {
      sources: info.MediaSources.map(source),
      playSessionId: info.PlaySessionId || undefined,
    };
  }
  async stopEncoding(deviceId:string, playSessionId:string) {
    await this.call(`/Videos/ActiveEncodings?${new URLSearchParams({DeviceId:deviceId,PlaySessionId:playSessionId})}`, {method:'DELETE'});
  }
  /** Jellyfin ends a transcode nobody asked about for a minute, also while everyone has paused. */
  async keepEncoding(playSessionId:string) {
    await this.call(`/Sessions/Playing/Ping?${new URLSearchParams({playSessionId})}`, {method:'POST'});
  }
  async setUserState(
    userId: string,
    itemId: string,
    field: 'watched' | 'favourite',
    value: boolean
  ) {
    await this.call(
      `/${field === 'watched' ? 'UserPlayedItems' : 'UserFavoriteItems'}/${encodeURIComponent(itemId)}?userId=${encodeURIComponent(userId)}`,
      {
        method: value ? 'POST' : 'DELETE',
      }
    );
  }
  async setViewingSummary(
    userId: string,
    itemId: string,
    state: {
      watched: boolean;
      playCount: number;
      positionSeconds: number;
      lastWatchedAt: string | null;
    }
  ) {
    await this.call(
      `/UserItems/${encodeURIComponent(itemId)}/UserData?userId=${encodeURIComponent(userId)}`,
      {
        method: 'POST',
        body: JSON.stringify({
          Played: state.watched,
          PlayCount: state.playCount,
          PlaybackPositionTicks: Math.round((state.watched ? 0 : state.positionSeconds) * 10000000),
          LastPlayedDate: state.lastWatchedAt,
        }),
      }
    );
  }
  async setProgress(userId: string, itemId: string, positionSeconds: number) {
    await this.call(
      `/UserItems/${encodeURIComponent(itemId)}/UserData?userId=${encodeURIComponent(userId)}`,
      {
        method: 'POST',
        body: JSON.stringify({ PlaybackPositionTicks: Math.round(positionSeconds * 10000000) }),
      }
    );
  }
  async setListeningSummary(userId:string,itemId:string,playCount:number){
    await this.call(`/UserItems/${encodeURIComponent(itemId)}/UserData?userId=${encodeURIComponent(userId)}`,{
      method:'POST',body:JSON.stringify({Played:playCount>0,PlayCount:playCount}),
    });
  }
  async scrobble(
    event: 'start' | 'progress' | 'stop',
    input: {
      itemId: string;
      sourceId: string;
      playSessionId?: string;
      positionSeconds: number;
      paused?: boolean;
      method?: 'DirectPlay' | 'DirectStream' | 'Transcode';
    }
  ) {
    await this.call(
      `/Sessions/Playing${event === 'start' ? '' : event === 'stop' ? '/Stopped' : '/Progress'}`,
      {
        method: 'POST',
        body: JSON.stringify({
          ItemId: input.itemId,
          MediaSourceId: input.sourceId,
          PlaySessionId: input.playSessionId,
          PositionTicks: Math.round(input.positionSeconds * 10000000),
          IsPaused: input.paused ?? false,
          CanSeek: true,
          PlayMethod: input.method || 'DirectPlay',
          EventName: event === 'progress' ? 'timeupdate' : undefined,
        }),
      }
    );
  }
}
