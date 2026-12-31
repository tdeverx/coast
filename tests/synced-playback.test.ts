import {expect,test} from 'bun:test';
import {alignStep,followRate,jumpTarget,landingTime,compatibleSource,timelinePosition,canControl,defaultPartySettings} from '../src/lib/playback/synced/model';
import {experimentalPathFeature} from '../src/lib/server/experimental';
test('timeline freezes for host pause and group buffering, and clamps to duration',()=>{
 const base={positionSeconds:30,paused:false,bufferingPaused:false,updatedAt:new Date(10000).toISOString(),durationSeconds:100};
 expect(timelinePosition(base,20000)).toBe(40);
 expect(timelinePosition({...base,paused:true},20000)).toBe(30);
 expect(timelinePosition({...base,bufferingPaused:true},20000)).toBe(30);
 expect(timelinePosition(base,200000)).toBe(100);
 expect(timelinePosition(base,0)).toBe(30);
});
test('editions, leaf identity, medium and duration must match',()=>{
 const room={mediaId:'one',mediaType:'video',edition:'extended',durationSeconds:120};
 expect(compatibleSource(room,{...room})).toBe(true);
 for(const other of [{mediaId:'two'},{edition:''},{mediaType:'audio'},{durationSeconds:124},{durationSeconds:0}])expect(compatibleSource(room,{...room,...other})).toBe(false);
});
test('synced pages and API are gated, onboarding stays available without experiments',()=>{
 for(const path of ['/synced/id','/api/v1/synced','/api/v1/synced/id/heartbeat'])expect(experimentalPathFeature(path)).toBe('parties');
 for(const path of ['/register','/onboarding','/api/v1/admin/invites'])expect(experimentalPathFeature(path)).toBeNull();
});
test('shared controls require joined membership and explicit permission',()=>{
 const room:any={hostId:'host',settings:defaultPartySettings,participants:[{userId:'guest',joined:true},{userId:'pending',joined:false}]};
 expect(canControl(room,'host')).toBe(true);expect(canControl(room,'guest')).toBe(false);
 expect(canControl({...room,settings:{...defaultPartySettings,playback:'everyone'}},'guest')).toBe(true);
 expect(canControl({...room,settings:{...defaultPartySettings,playback:'everyone'}},'pending')).toBe(false);
 expect(canControl({...room,settings:{...defaultPartySettings,playback:'selected',controllers:['guest']}},'guest')).toBe(true);
 expect(canControl({...room,settings:{...defaultPartySettings,playback:'selected',controllers:['pending']}},'pending')).toBe(false);
});

test('a device whose jumps take seconds lands at the party and does not jump again and again',()=>{
 // An iPhone: three seconds from each jump until the picture moves.
 const follow=(landing:number)=>{
  let at=0,party=20,jumps=0,moving=0,learned=0,jumped=-Infinity,arrived=0;
  for(let now=0;now<60;now+=0.5,party+=0.5){
   const step=now<moving?'wait':alignStep({currentSeconds:at,seeking:false,landingSeconds:learned,sinceJumpMs:(now-jumped)*1000},{positionSeconds:party});
   if(step==='seek'){at=jumpTarget({positionSeconds:party},learned);jumps++;jumped=now;moving=now+landing;learned=landingTime(landing*1000,0);}
   else if(now>=moving&&step!=='hold')at+=0.5*followRate(party-at,step==='chase');
   if(Math.abs(party-at)<=1.5&&now>=moving)arrived++;else arrived=0;
  }
  return {jumps,arrived:arrived/2};
 };
 expect(follow(3).jumps).toBe(1);
 expect(follow(3).arrived).toBeGreaterThan(40);
 expect(follow(8).jumps).toBe(2);
 expect(follow(8).arrived).toBeGreaterThan(35);
 expect(follow(0.2).jumps).toBe(1);
 const slow={currentSeconds:100,seeking:false,landingSeconds:3,sinceJumpMs:5_000};
 expect(alignStep(slow,{positionSeconds:103})).toBe('chase');
 expect(alignStep(slow,{positionSeconds:97})).toBe('hold');
 expect(alignStep(slow,{positionSeconds:110})).toBe('seek');
 // Where the party stands still, or somebody chose a place, it goes exactly there.
 expect(alignStep(slow,{positionSeconds:103,paused:true})).toBe('seek');
 expect(jumpTarget({positionSeconds:103,paused:true},3)).toBe(103);
 expect(jumpTarget({positionSeconds:103,force:true},3)).toBe(103);
 // Lining up to half a second would cost it another three.
 expect(alignStep({...slow,landingSeconds:0.2},{positionSeconds:101,paused:true,close:true})).toBe('seek');
 expect(alignStep(slow,{positionSeconds:101,paused:true,close:true})).toBe('stay');
});

test('a player follows the party by jumping, but never sets a jump while another is under way',()=>{
 // Close enough: it only speeds up or slows down.
 expect(alignStep({currentSeconds:100,seeking:false},{positionSeconds:101.5})).toBe('stay');
 expect(alignStep({currentSeconds:100,seeking:true},{positionSeconds:99})).toBe('stay');
 // Too far, or a place somebody chose: it jumps.
 expect(alignStep({currentSeconds:100,seeking:false},{positionSeconds:102})).toBe('seek');
 expect(alignStep({currentSeconds:100,seeking:false},{positionSeconds:100.2,force:true})).toBe('seek');
 // In the middle of a jump it waits for that one to land, whatever the party asks.
 expect(alignStep({currentSeconds:2261.886,seeking:true},{positionSeconds:2263.866})).toBe('wait');
 expect(alignStep({currentSeconds:100,seeking:true},{positionSeconds:100.2,force:true})).toBe('wait');
 // Where Coast loads the pieces itself, a chosen place is taken on the way. The party's own progress is not worth starting over.
 expect(alignStep({currentSeconds:100,seeking:true,redirects:true},{positionSeconds:400,force:true})).toBe('seek');
 expect(alignStep({currentSeconds:100,seeking:true,redirects:true},{positionSeconds:103})).toBe('wait');
});
