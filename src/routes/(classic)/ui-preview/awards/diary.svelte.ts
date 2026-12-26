import { entries, openDiary, recordWatch, thumbnail, regionName } from '../../../../../renderers/awards/index.js';
import { dayKey, weekPrefix, watchWeek } from '../../../../../renderers/awards/index.js';

import type { StoredWatch } from '../../../../../renderers/awards/index.js';
import type {Sample} from './artwork';
export function awardDiary() {
  const initialDay=dayKey(new Date());
  let day=$state(initialDay), today=$state(initialDay), revision=$state(0), page=$state('');
  let db:IDBDatabase|undefined,opening:Promise<void>|undefined,closed=false;
  let records=$state.raw<StoredWatch[]>([]), images=$state.raw(new Map<string,HTMLImageElement>()), busy=$state(false), error=$state('');
  const week=$derived.by(()=>{revision;return watchWeek(validDate()?day:today,key=>localStorage.getItem(weekPrefix+key));});
  function validDate(){return /^\d{4}-\d{2}-\d{2}$/.test(day) && day<=today && Boolean(watchWeek(day,()=>null));}
  async function read(){
    const rows=await entries(db!);
    const next=new Map(images);
    await Promise.all(rows.flatMap(row=>(['logo','scene'] as const).map(async kind=>{
      const key=row.id+kind;
      if(!row[kind] || next.has(key))return;
      const img=new Image(); img.src=row[kind]!;await img.decode();next.set(key,img);
    })));
    if(!closed){images=next;records=rows;}
  }
  async function open(){
    if(!opening)opening=(async()=>{
      const connection=await openDiary();
      if(closed){connection.close();return;}
      db=connection; await read();
    })().catch(()=>{opening=undefined;error='Could not open the preview diary.';});
    return opening;
  }
  const pages=(sample:Sample|undefined,passport:boolean)=>{
    const codes=new Set(records.map(r=>r.country)); if(sample?.country)codes.add(sample.country);
    return [...codes].sort((a,b)=>regionName(a).localeCompare(regionName(b))).flatMap(code=>{
      const rows=records.filter(r=>r.country===code), n=passport?Math.max(1,Math.ceil(rows.length/2)):1;
      return Array.from({length:n},(_,index)=>({id:code+':'+index,label:regionName(code)+(n>1?' · '+(index+1)+'/'+n:''),index,code,rows}));
    });
  };
  function travel(sample:Sample|undefined,passport:boolean){
    const options=pages(sample,passport);
    const chosen=options.find(o=>o.id===page) || options.find(o=>o.code===sample?.country) || options[0];
    const rows=chosen?.rows ?? [], index=chosen?.index ?? 0, code=chosen?.code ?? '';
    return {code,country:regionName(code),page:index+1,total:rows.length,
      entries:(passport?rows.slice(index*2,index*2+2):rows.slice(0,4)).map(row=>({...row,imprint:images.get(row.id+'logo')})),
      scene:rows.length?images.get(rows[0].id+'scene'):null,previewScene:!rows.length&&code===sample?.country?sample?.scene:null};
  }
  function logged(sample:Sample|undefined){return records.find(r=>r.id===sample?.title.id)?.dates.includes(day);}
  async function log(form:string,sample:Sample|undefined){
    if(!validDate() || !sample || busy)return;
    if(form==='weekly'){const key=weekPrefix+day;if(!localStorage.getItem(key))localStorage.setItem(key,sample.title.title);revision++;return;}
    if(!sample.country || logged(sample))return;
    busy=true;error='';
    try{
      await open();if(!db || closed)return;
      const entry=records.find(r=>r.id===sample.title.id) || {id:sample.title.id,title:sample.title.title,country:sample.country,dates:[],added:Date.now(),
        logo:thumbnail(sample.logo,360).toDataURL(),scene:thumbnail(sample.scene,900).toDataURL('image/jpeg',.83)};
      await recordWatch(db,entry,day);await read();
      const i=records.filter(r=>r.country===entry.country).findIndex(r=>r.id===entry.id);
      page=entry.country+':'+(form==='passport'?Math.floor(i/2):0);
    }catch{error='Could not save this watch in the preview diary.';}finally{busy=false;}
  }
  function refresh(){const now=dayKey(new Date());if(day===today)day=now;today=now;revision++;}
  return {open, log, logged, travel, pages, validDate,refresh,close(){closed=true;db?.close();},
    get week(){return week;},get error(){return error;},get busy(){return busy;},get today(){return today;},
    get day(){return day;},set day(v:string){day=v;},get page(){return page;},set page(v:string){page=v;}};
}
