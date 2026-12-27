import {expect,test} from 'bun:test';
import {alignStep,compatibleSource,timelinePosition,canControl,defaultPartySettings} from '../src/lib/playback/synced/model';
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
});
