// One browser-local entry per calendar day keeps repeat watches and concurrent tabs idempotent.
export const weekPrefix='coast-award-lab.watch-day.';
const shortDate=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short'});
const rangeFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'});
const weekday=new Intl.DateTimeFormat('en-GB',{weekday:'short'});

export function dayKey(date) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}

export function watchWeek(day,read) {
  const [y,m,d]=day.split('-').map(Number);
  const date=new Date(y,m-1,d,12);
  if(dayKey(date)!==day) return null;
  date.setDate(date.getDate()-(date.getDay()+6)%7);
  const start=new Date(date);
  const days=Array.from({length:7},()=>{
    const key=dayKey(date);
    const entry={key,weekday:weekday.format(date),date:shortDate.format(date),title:read(key)};
    date.setDate(date.getDate()+1);
    return entry;
  });
  date.setDate(date.getDate()-1);
  return {days,range:rangeFormat.formatRange(start,date),count:days.filter(entry=>entry.title).length};
}
