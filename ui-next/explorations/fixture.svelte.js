// Route context for client components mounted outside SvelteKit.
let url=$state(new URL(location.href));
export const page={get url(){return url},params:{},state:{},route:{id:'/ui-preview'},data:{
  user:{id:'preview',username:'Morgan',settings:{},access:{}},capabilities:{screen:true,requests:true,planning:true},experiments:{},analyticsEnabled:false
}};
export const navigating={to:null,from:null};
export function beforeNavigate(){}
export function afterNavigate(){}
export async function goto(target){url=new URL(target,location.href)}
export async function invalidate(){}
export async function refreshAll(){}
export async function preloadData(){}
export function enhance(){ return {destroy(){}}; }
export function deserialize(){}
export async function applyAction(){}
