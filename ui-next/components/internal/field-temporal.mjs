const days=(year,month)=>[31,year%4===0&&(year%100!==0||year%400===0)?29:28,31,30,31,30,31,31,30,31,30,31][month-1]??0;
function validCalendar(value, monthOnly) {
  const parts=(monthOnly?/^(\d{4})-(\d{2})$/:/^(\d{4})-(\d{2})-(\d{2})$/).exec(value);
  if(!parts)return false;
  const year=Number(parts[1]),month=Number(parts[2]),day=Number(parts[3]??1);
  return year>0&&month>=1&&month<=12&&day>=1&&day<=days(year,month);
}
function clock(value) {
  const parts=/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,3}))?)?$/.exec(value);
  return parts?+parts[1]*3600 + +parts[2]*60 + +(parts[3]??0) + Number('0.'+(parts[4]??'0')):null;
}
const monthNames='January February March April May June July August September October November December'.split(' ');
const monthIndex=text=>monthNames.findIndex(name=>[name.toLowerCase(),name.slice(0,3).toLowerCase(),...(name==='September'?['sept']:[])].includes(text.toLowerCase()))+1;
const pad=value=>String(value).padStart(2,'0');
export const formats={date:'DD Month YYYY',month:'Month YYYY',time:'HH:mm'};
export function combineTemporal(date,time){
  return date && time ? date+'T'+time : '';
}
export function splitTemporal(value){
  return (value??'').split('T');
}
export const isTemporal=kind=>Object.hasOwn(formats,kind);
export function displayTemporal(kind,value){
  if(!value||kind==='time'||!validCalendar(value,kind==='month'))return value;
  const [year,month,day]=value.split('-');
  return (day?Number(day)+' ':'')+monthNames[Number(month)-1]+' '+year;
}
export function readTemporal(kind,text) {
  let value=text.trim();
  const dateWords=/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/i.exec(value);
  const monthWords=/^([a-z]+)\s+(\d{4})$/i.exec(value);
  if(kind==='date'&&dateWords)value=dateWords[3]+'-'+pad(monthIndex(dateWords[2]))+'-'+pad(dateWords[1]);
  if(kind==='month'&&monthWords)value=monthWords[2]+'-'+pad(monthIndex(monthWords[1]));
  if(!value)return {value:'',number:null};
  if(kind==='month'&&validCalendar(value,true))return {value,number:(+value.slice(0,4)-1970)*12 + +value.slice(5,7)-1};
  if(kind==='date'&&validCalendar(value,false))return {value,number:Date.parse(value+'T00:00:00Z')/86400000};
  if(kind==='time'){
    const number=clock(value);
    return number===null?null:{value,number};
  }
  return null;
}
export function temporalError(kind,parsed,{min,max,step}={}) {
  if(!parsed)return 'Enter '+formats[kind]+'.';
  if(parsed.number===null)return '';
  const start=min?readTemporal(kind,min)?.number??null:null,end=max?readTemporal(kind,max)?.number??null:null;
  if(start!==null&&parsed.number<start)return 'Enter '+displayTemporal(kind,min)+' or later.';
  if(end!==null&&parsed.number>end)return 'Enter '+displayTemporal(kind,max)+' or earlier.';
  if(step!=='any'){
    const fallback=kind==='time'?60:1;
    const stride=Number(step)>0?Number(step):fallback;
    const units=(parsed.number-(start??0))/stride;
    if(Math.abs(units-Math.round(units))>0.000001)return 'Enter a value on the allowed interval.';
  }
  return '';
}

export function temporalSegments(kind,text){
  const value=text.trim();
  const padStart=text.indexOf(value);
  const parts=[...value.matchAll(/[a-z]+|\d+/gi)];
  const names=kind==='time'?['hour','minute','second']:kind==='month'?
    (/^\d{4}-/.test(value)?['year','month']:['month','year']):
    (/^\d{4}-/.test(value)?['year','month','day']:['day','month','year']);
  return parts.flatMap((part,index)=>names[index]?[{
    name:names[index],start:padStart+part.index,end:padStart+part.index+part[0].length
  }]:[]);
}
export function stepTemporal(kind,value,segment,direction,bounds={}){
  if(!readTemporal(kind,value)?.value)return null;
  let next;
  if(kind==='time'){
    const [hour,minute,seconds]=value.split(':');
    const unit=segment==='hour'?3600:segment==='minute'?60:1;
    const stride=Number(bounds.step)>0?Number(bounds.step):60;
    const width=segment==='hour'?24:60;
    const current=segment==='hour'?+hour:segment==='minute'?+minute:+(seconds??0);
    const increment=unit>=stride?1:Math.max(1,Math.ceil(stride/unit));
    const target=(current+direction*increment+width)%width;
    if(segment==='second' && seconds===undefined)return null;
    const suffix=seconds===undefined?'':':'+(segment==='second'?pad(target):seconds);
    next=(segment==='hour'?pad(target):hour)+':'+(segment==='minute'?pad(target):minute)+suffix;
  }else{
    let [year,month,day=1]=value.split('-').map(Number);
    if(segment==='year')year+=direction;
    else if(segment==='month'){
      month+=direction;
      if(month===0){month=12;year--;}
      if(month===13){month=1;year++;}
    }else{
      const current=new Date(value+'T00:00:00Z');
      current.setUTCDate(current.getUTCDate()+direction);
      year=current.getUTCFullYear();month=current.getUTCMonth()+1;day=current.getUTCDate();
    }
    if(year<1||year>9999)return null;
    const stamp=String(year).padStart(4,'0')+'-'+pad(month);
    next=kind==='month'?stamp:stamp+'-'+pad(Math.min(day,days(year,month)));
  }
  return temporalError(kind,readTemporal(kind,next),bounds)?null:next;
}
