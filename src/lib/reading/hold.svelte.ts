// Holds the book that is open: its engine for as long as it is seen, its place, and the party that reads along. Both interfaces draw it their own way round this.
import {watchReading} from '#lib/analytics/reader-client.js';
import { reader, closeReading, recordReading, publishReading, setReadingNavigator, setReadingExit, touchReadingSession, sharedReaderRendered } from './client.svelte';
import { page } from '$app/state';
import { untrack } from 'svelte';
import type { ReadingLocation } from './model';
import { sameReadingLocation } from './model';
import { syncedPlayer, canControlPlayback } from '#lib/playback/synced/client.svelte.js';
import { message, isFeatureDisabled, ApiError } from '#lib/ui/client.js';
import type { ReaderEngine, ReaderOptions } from './reader/engine';
import type { ReaderProgress } from './reader/load';

export type Holding = {
 /** The element it is drawn in, once there is one. */
 host(): HTMLElement | undefined;
 /** How it stands on the screen. Read once, when it is opened. */
 looks?(host: HTMLElement): Partial<Pick<ReaderOptions,'room'|'single'|'look'|'from'>>;
 /** Where it goes when it is put away. */
 to?(): DOMRect | undefined;
 now?: ReaderOptions['now'];
 /** Someone presses beside it, or it ended elsewhere. */
 dismiss(): void;
 told(text: string): void;
};
/** Make it while a component is being made. */
export function holdReading(held: Holding) {
 let engine=$state.raw<ReaderEngine>(),busy=$state(false),loading=$state(false),again=$state(0);
 let loadProgress=$state.raw<ReaderProgress>({phase:'prepare'});
 const following=$derived(syncedPlayer.room?.mediaType==='reading'&&!!reader.session&&!reader.session.shared&&syncedPlayer.room.mediaId===reader.session.workId&&syncedPlayer.room.edition===reader.session.edition&&syncedPlayer.room.readingFormat===reader.session.format);
 const controlled=$derived(!following||canControlPlayback());
 let external=false,readerOwner=0;
 $effect(()=>{
  void again;
  const session=reader.session,file=reader.file,surface=held.host();if(!session||!surface||!reader.visible)return;
  const initialLocation=untrack(()=>reader.location??session.location);
  const sanitizeOddPages=untrack(()=>page.data.user?.settings?.sanitizeOddReadingPages!==false);
  const controller=new AbortController(),owner=++readerOwner;let current:ReaderEngine|undefined,navigation=0;loadProgress={phase:'prepare'};loading=true;reader.rendering=true;
  let activity:ReturnType<typeof watchReading>|undefined;
  let exiting=false;
  setReadingExit(()=>{exiting=true;navigation++;return current?.leave?.(held.to)??Promise.resolve();});
  let heartbeatPending=false;
  const heartbeat=setInterval(()=>{
   if(document.hidden||!reader.visible||controller.signal.aborted||heartbeatPending)return;
   heartbeatPending=true;
   void touchReadingSession(session,controller.signal)
    .catch(cause=>{
     if(controller.signal.aborted||reader.session?.id!==session.id)return;
     if(isFeatureDisabled(cause)||cause instanceof ApiError&&(cause.status===410||session.shared&&[401,403,404,409].includes(cause.status))){
      if(session.shared)held.told(message(cause));
      void closeReading(true,false).catch(()=>{});
     }
    })
    .finally(()=>{heartbeatPending=false;});
  },60000);
  const ownsNavigation=(revision:number)=>!exiting&&!controller.signal.aborted&&revision===navigation&&reader.session?.id===session.id;
  const looks=untrack(()=>held.looks?.(surface));
  void import('./reader/engine').then(module=>module.createReader({...looks,host:surface,source:file??session.url!,manifest:file?undefined:session.manifest,format:session.format,kind:session.kind,location:initialLocation,signal:controller.signal,sanitizeOddPages,now:held.now,progress:value=>{if(!controller.signal.aborted&&reader.session?.id===session.id)loadProgress=value;},dismiss:()=>{if(!controller.signal.aborted)held.dismiss();},controlled:()=>controlled,failed:cause=>{if(!controller.signal.aborted&&reader.session?.id===session.id)reader.error=message(cause);},changed:location=>{
    if(controller.signal.aborted)return;
    const room=syncedPlayer.room;
    // Links in a book are navigation too: viewers follow the room's location.
    if(!external&&!controlled&&room?.reading&&current&&!sameReadingLocation(room.reading,location)){
     const revision=++navigation;external=true;
     void current.go(room.reading).catch(cause=>{if(ownsNavigation(revision))reader.error=message(cause);}).finally(()=>{if(ownsNavigation(revision))external=false;});return;
    }
    const previous=reader.location;reader.location=location;
    if(!sameReadingLocation(previous,location))activity?.changed();
    if(external||sameReadingLocation(previous,location))return;
    void recordReading(location);
    if(!session.shared&&syncedPlayer.room?.mediaType==='reading'&&syncedPlayer.room.mediaId===session.workId&&syncedPlayer.room.edition===session.edition&&canControlPlayback()&&!syncedPlayer.changing)publishReading(syncedPlayer.room.id,location);
   }})).then(async result=>{
    if(controller.signal.aborted){result.destroy();return;}engine=current=result;
    if (untrack(()=>page.data?.analyticsEnabled)) {
      if (session.shared) sharedReaderRendered(session);
      else activity=watchReading(session,surface,()=>reader.location);
    }
    const navigate=async(location:ReadingLocation)=>{
     if(exiting)return;
     const revision=++navigation;external=true;
     try{await result.go(location);if(!ownsNavigation(revision))return;reader.location=location;void recordReading(location);}
     catch(cause){if(ownsNavigation(revision))throw cause;}
     finally{if(ownsNavigation(revision))external=false;}
    };
    setReadingNavigator(navigate);
    const latest=reader.location;
    if(latest&&!sameReadingLocation(initialLocation,latest))await navigate(latest);
   }).catch(cause=>{if(!controller.signal.aborted)reader.error=message(cause);}).finally(()=>{if(!controller.signal.aborted){loading=false;reader.rendering=false;}});
  return ()=>{activity?.destroy();clearInterval(heartbeat);controller.abort();navigation++;if(readerOwner===owner){readerOwner++;busy=false;setReadingExit(null);}external=false;current?.destroy();setReadingNavigator(null);engine=undefined;loading=false;reader.rendering=false;};
 });
 async function turn(direction:'previous'|'next'){
  if(!controlled||!engine||busy&&!engine.canTurn?.(direction))return;
  const current=engine,owner=readerOwner,sessionId=reader.session?.id;busy=true;
  const ownsTurn=()=>readerOwner===owner&&engine===current&&reader.session?.id===sessionId&&reader.visible;
  try{await current[direction]();}catch(cause){if(ownsTurn())reader.error=message(cause);}finally{if(ownsTurn())busy=false;}
 }
 return {
  turn,
  /** Makes it anew where it is, for another size of screen. */
  renew(){again++;},
  get engine(){return engine;},
  get busy(){return busy;},
  get loading(){return loading;},
  get progress(){return loadProgress;},
  /** This person turns the pages. In a party someone else may. */
  get controlled(){return controlled;},
  get following(){return following;},
 };
}
