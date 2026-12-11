import {expect,test} from 'bun:test';
import {enabledSegment} from '../src/lib/ui/controls/segments';
test('all segment owners leave a disabled selection for the first enabled option',()=>{
 const options=[{value:'videos',label:'Videos',disabled:true},{value:'images',label:'Images'}];
 expect(enabledSegment(options,'videos')).toBe('images');
 expect(enabledSegment(options,'images')).toBe('images');
 expect(enabledSegment(options.map(option=>({...option,disabled:true})),'videos')).toBe('videos');
 expect(enabledSegment([],'videos')).toBe('videos');
 expect(enabledSegment(options,'removed')).toBe('removed');
});
test('unresolved segments do not override the initial preferred selection',()=>{
 expect(enabledSegment([{value:'videos',label:'Videos'},{value:'images',label:'Images'}],'videos')).toBe('videos');
});
