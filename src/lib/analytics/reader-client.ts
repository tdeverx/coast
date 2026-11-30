import { collectionActive, observe, whenCollectionChanges } from './client';
import type { ReadingLocation, ReadingSessionView } from '#lib/reading/model.js';

/** Count foreground dwell on a rendered location, bounded to two minutes since the last interaction. */
export function watchReading(session:ReadingSessionView, host:HTMLElement, location:()=>ReadingLocation|null) {
  let started=0,lastInteraction=performance.now(), current=location();
  function report() {
    const now=performance.now(), seconds=started ? Math.floor(Math.max(0,Math.min(now,lastInteraction+120_000)-started)/1000) : 0;
    if (seconds>0 && current) observe({type:'read_activity',workId:session.workId,viewingId:session.id,activeSeconds:Math.min(120,seconds),
      ...(current.format==='epub'?{readingFraction:current.fraction}:{readingPage:current.page})});
    started=!document.hidden && collectionActive() ? now : 0;
  }
  function interact() {if(performance.now()-lastInteraction>=120_000)report();lastInteraction=performance.now();}
  function visibility() {report(); if(!document.hidden)interact();}
  function changed() {report();current=location();interact();}
  function key(event:KeyboardEvent) {if(host.contains(event.target as Node) || host.closest('dialog')?.contains(event.target as Node))interact();}
  host.addEventListener('pointerdown',interact);host.addEventListener('wheel',interact,{passive:true});
  document.addEventListener('keydown',key);document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',report);
  const stop=whenCollectionChanges(()=>{started=!document.hidden&&collectionActive()?performance.now():0;lastInteraction=performance.now();});
  const timer=setInterval(report,60_000);report();
  return {changed,destroy(){
    report();stop();clearInterval(timer);
    host.removeEventListener('pointerdown',interact);host.removeEventListener('wheel',interact);
    document.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',report);
  }};
}
