import type { ReadingLocation, ReadingFormat } from '#lib/reading/model.js';
export type PartySettings = {
  playback: 'host' | 'everyone' | 'selected'; controllers: string[];
  invitations: 'host' | 'everyone'; acceptInvites: boolean;
  readyCheck: boolean; hostDisconnect: 'wait' | 'continue' | 'transfer';
  queue: 'host' | 'everyone';
  /** The host can turn chat off; a party that never chose has it on. */
  chat?: boolean;
};
export const defaultPartySettings: PartySettings = {playback:'host',controllers:[],invitations:'host',acceptInvites:true,readyCheck:false,hostDisconnect:'transfer',queue:'host'};
export function canControl(room: Pick<RoomState,'hostId'|'settings'|'participants'>, userId:string) {
  return room.hostId===userId || room.participants.some(p=>p.userId===userId&&p.joined) && (room.settings.playback==='everyone'||room.settings.playback==='selected'&&room.settings.controllers.includes(userId));
}
export type RoomState = {
  id:string;createdAt:string;hostId:string;mediaId:string|null;mediaType:'audio'|'video'|'reading';reading?:ReadingLocation|null;readingFormat?:ReadingFormat|null;edition:string;durationSeconds:number;
  positionSeconds:number;paused:boolean;bufferingPaused:boolean;bufferingPolicy:'together'|'catch-up';
  queue:string[];queueIndex:number;queueItems:{id:string;title:string;availability:string}[];revision:number;updatedAt:string;serverTime:string;ended:boolean;
  settings:PartySettings;
  participants:{userId:string;username:string;avatar:string|null;joined:boolean;buffering:boolean;online:boolean;ready:boolean;unavailable:boolean;
    /** Coming to the party's place. Nobody waits for them until they are there. */
    coming?:boolean;
    /** The party stands still until this person is there again. */
    awaited?:boolean}[];
  /** This person's line stops the party again and again: ask for a lower bitrate. */
  lower?:boolean;
};
/** Closer than this counts as together. */
export const inSyncSeconds=1.5;
/** How close everyone comes before a party that waited goes on. */
export const linedUpSeconds=0.5;
/** Someone further behind than this comes to the party instead of taking it back. */
export const tooFarSeconds=30;
export function timelinePosition(room:Pick<RoomState,'positionSeconds'|'paused'|'bufferingPaused'|'updatedAt'|'durationSeconds'>,now:number) {
  return Math.min(room.durationSeconds,Math.max(0,room.positionSeconds+(!room.paused&&!room.bufferingPaused?Math.max(0,now-Date.parse(room.updatedAt))/1000:0)));
}
/** An iPhone takes seconds from a jump until the picture moves again, and jumping once more only puts it further behind. */
const slowLandingSeconds=1,longestLandingSeconds=8,chaseSeconds=6,jumpCountsMs=60_000;
type Follower={currentSeconds:number;seeking:boolean;
  /** Whether a jump under way can be sent somewhere else. */
  redirects?:boolean;
  /** How long this player's last jump took until its picture moved, and how long ago that jump was. */
  landingSeconds?:number;sinceJumpMs?:number};
type Followed={positionSeconds:number;force?:boolean;close?:boolean;paused?:boolean};
/**
 * What a player does to follow the party. A jump set while another is still under way can be lost by the browser's own
 * player, which then reads on from where it was and never arrives, so the party waits for it for ever. The player waits
 * for the jump it is in, and is asked again once it has landed. Where Coast loads the pieces itself (`redirects`), a place
 * somebody chose is taken at once. After a jump it plays a little faster for what is left
 * (`chase`), and where it landed too far ahead it holds until the party is there.
 */
export function alignStep(player:Follower,party:Followed):'seek'|'wait'|'stay'|'chase'|'hold' {
  const behind=party.positionSeconds-player.currentSeconds,landing=player.landingSeconds??0;
  if(!party.force&&Math.abs(behind)<=(party.close&&landing<slowLandingSeconds?linedUpSeconds:inSyncSeconds))return 'stay';
  if(player.seeking)return party.force&&player.redirects?'seek':'wait';
  if(party.force||party.paused||(player.sinceJumpMs??Infinity)>jumpCountsMs)return 'seek';
  if(behind<0&&-behind<=landing+inSyncSeconds)return 'hold';
  return behind>0&&behind<=chaseSeconds&&landing>=slowLandingSeconds?'chase':'seek';
}
/** Where a jump goes, so that the player stands at the party's place once its picture moves. */
export function jumpTarget(party:Followed,landingSeconds:number){return party.positionSeconds+(party.force||party.paused?0:landingSeconds);}
/** What a jump cost: the time until the picture moved, without what it has played since. */
export function landingTime(elapsedMs:number,playedSeconds:number){return Math.max(0,Math.min(longestLandingSeconds,elapsedMs/1000-playedSeconds));}
/** This close, a player that was catching up goes on at its normal speed. */
const caughtUpSeconds=0.1;
/**
 * Small differences are played away. Nobody hears it. A player that began to (`now` is its speed) goes on until it is there,
 * or it would change its speed again and again at the edge of what is left alone, and each change can be seen.
 */
export function followRate(behind:number,chasing=false,now=1){const far=Math.abs(behind),under=now!==1&&(now>1)===(behind>0);return far<=(under?caughtUpSeconds:0.25)?1:1+Math.sign(behind)*(chasing?0.12:far>0.5?0.06:0.03);}
export function compatibleSource(room:{mediaId:string;mediaType:string;edition:string;durationSeconds:number},playback:{mediaId:string;mediaType:string;edition:string|null;durationSeconds:number|null}) {
  return room.mediaId===playback.mediaId && room.mediaType===playback.mediaType && room.edition===(playback.edition||'') && room.durationSeconds>0 && !!playback.durationSeconds && Math.abs(room.durationSeconds-playback.durationSeconds)<=2;
}

/** What the open line of a party sends. `docs/synced-experiences.md` describes each event. */
export type PartyTimeline = Pick<RoomState, 'revision' | 'hostId' | 'mediaId' | 'positionSeconds' | 'paused' | 'bufferingPaused' | 'updatedAt' | 'serverTime'> & {
  /** Only in a reading party, whose timeline is a place in the book. */
  reading?: ReadingLocation | null;
  /** Somebody chose this position: go there, however small the jump. */
  seek: boolean;
  /** The first timeline of a new or restored line. */
  start: boolean;
};
export type PartyItem = {
  revision: number;
  item: Pick<RoomState, 'mediaType' | 'mediaId' | 'edition' | 'durationSeconds'> & { readingFormat: ReadingFormat | null };
};
export type PartyMessage = {
  /** Names the message everywhere, also one that is not stored. */
  id: string;
  /** Rises within a party, with gaps. Null when the sender keeps their messages out of storage. */
  number: number | null;
  kind: 'message' | 'reaction';
  /** Null once the sender's account is removed. */
  userId: string | null;
  username: string | null;
  /** The text, or the emoji of a reaction. */
  body: string;
  /** The id of the message this reacts to. */
  target: string | null;
  mediaId: string | null;
  /** The second in the film when it was sent; null when nothing with seconds was on. */
  second: number | null;
  createdAt: string;
};
export type PartyMessages = {
  messages: PartyMessage[];
  /** Ask again after this number. It counts hidden messages too, so nothing is asked for twice. */
  last: number;
  /** The cap was reached and newer messages remain. */
  more: boolean;
};
export type PartyLineClosed = 'ended' | 'left' | 'kicked' | 'access';
