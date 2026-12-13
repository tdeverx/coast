import {expect,test} from 'bun:test';
import {publicInsights} from '../src/lib/sharing/details.server';

test('public review and credit data never forwards account fields, internal links or unrelated facts',()=>{
 const raw={
  source:'TMDB' as const,page:1,pages:2,url:'private',account:'private',
  facts:[{label:'Status',value:'Released'},{label:'Next episode',value:'private'}],
  reviews:[{text:'Review',author:'private',id:'private',url:'private',rating:7,spoiler:true,account:'private'}],
  crew:[{name:'Director',id:313,portrait:'https://private.invalid/key',character:'Director',email:'private'}]
 };
 const result=publicInsights(raw);
 expect(result?.reviews).toEqual([{id:'1-0',text:'Review',author:'TMDB reviewer',url:'',rating:7,spoiler:true,date:undefined}]);
 expect(result?.crew).toEqual([{name:'Director',id:0,character:'Director',portrait:undefined}]);
 expect(result?.facts).toEqual([{label:'Status',value:'Released'}]);
 expect(JSON.stringify(result)).not.toContain('private');
 expect(publicInsights(null)).toBeNull();
});
