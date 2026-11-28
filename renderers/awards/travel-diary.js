

const regions=new Intl.DisplayNames(['en'],{type:'region'});
export const regionName=code=>code?regions.of(code):'Country unavailable';


export function openDiary() {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('coast-award-lab-travel',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('titles',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}

export function thumbnail(art,maxSize) {
  const frame=art.frame,w=frame.width*art.widthFraction,h=frame.height*art.heightFraction;
  const scale=Math.min(1,maxSize/Math.max(w,h));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
  canvas.getContext('2d').drawImage(frame,(frame.width-w)/2,(frame.height-h)/2,w,h,0,0,canvas.width,canvas.height);
  return canvas;
}

export function recordWatch(db,entry,date) {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('titles','readwrite'),store=tx.objectStore('titles'),read=store.get(entry.id);
    read.onsuccess=()=>{
      const saved=read.result || entry;
      if(!saved.dates.includes(date)) {
        saved.dates.push(date);saved.dates.sort();store.put(saved);
      }
    };
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
}


export async function entries(db) {
  return new Promise((resolve,reject)=>{
    const request=db.transaction('titles').objectStore('titles').getAll();
    request.onsuccess=()=>resolve(request.result.sort((a,b)=>a.added-b.added || a.id.localeCompare(b.id)));
    request.onerror=()=>reject(request.error);
  });
}
