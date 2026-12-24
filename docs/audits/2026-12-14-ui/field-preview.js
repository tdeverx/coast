globalThis.coastFieldPreview = (() => {
// Inventory data only. FieldControl remains the native renderer.
const fieldKinds = {
  text:{title:'Text',label:'Username',icon:'user',value:'morgan',autocomplete:'username',help:'Use 3 to 32 characters.'},
  email:{title:'Email',label:'Email address',icon:'atSign',value:'morgan@example.org',autocomplete:'email',help:'Use an address you can access.',error:'Enter a valid email address.'},
  password:{title:'Password',label:'Password',icon:'key',value:'',autocomplete:'current-password',help:'Use at least eight characters.'},
  url:{title:'URL',label:'Server URL',icon:'link',value:'https://media.example.org',autocomplete:'url',help:'Include https:// or http://.'},
  search:{title:'Search',label:'Search artwork',icon:'search',value:'',autocomplete:'off',help:'Search by title.'},
  number:{title:'Number',label:'Remote bitrate',icon:'sliders',value:'25',min:0,max:1000,step:0.1,help:'Enter a bitrate in Mbps.'},
  date:{title:'Date',label:'Watched on',icon:'calendar',value:'2026-12-18',min:'2000-01-01',max:'2036-12-31',help:'Choose a calendar date.'},
  time:{title:'Time',label:'Backup time',icon:'clock',value:'03:30',step:60,help:'Choose a time in the configured time zone.'},
  toggle:{title:'Toggle',label:'Autoplay',icon:'play',value:'',help:'Start the next episode automatically.'},
  picker:{title:'Picker',label:'Playback quality',icon:'list',value:'auto',
    choices:[{value:'auto',label:'Automatic'},{value:'high',label:'High'},{value:'low',label:'Low'}],help:'Choose how videos should play.'},
  file:{title:'File',label:'Profile image',icon:'image',value:'',accept:'image/*',help:'Choose an image file.'},
  actions:{title:'Action group',label:'Actions',value:''},
  range:{title:'Range',label:'Vertical position',icon:'sliders',value:'50',min:0,max:100,step:1,help:'Choose a position from 0 to 100.'}
};
const supportsReadonly = kind => !['file','range','picker','toggle','actions'].includes(kind);
const fieldTextModes=['text','email','password','url','search','number'];
const fieldStates = ['Rest','Hover','Focused','Disabled','Read-only','Busy'];

return {fieldKinds,fieldTextModes,fieldStates,supportsReadonly};
})();
