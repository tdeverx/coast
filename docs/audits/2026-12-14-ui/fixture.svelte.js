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
// Simulate only the route transitions. No credentials or form values are read.
export function enhance(node){
  function submit(event){
    event.preventDefault();
    const action=node.getAttribute('action');
    if(action==='?/trakt')goto('/onboarding?step=services&linked');
    if(action==='?/disconnect')goto('/onboarding?step=services');
    if(action==='?/picture')goto('/onboarding?step=imports');
    if(action==='?/account')goto('/setup?step=catalogue');
    if(action==='?/tmdb')goto('/setup?step=start');
  }
  node.addEventListener('submit',submit);
  return {destroy(){node.removeEventListener('submit',submit)}};
}
export function deserialize(){}
export async function applyAction(){}
