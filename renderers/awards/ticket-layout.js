import * as THREE from 'three';
import {ink, type, rounded} from './print-studio.js';

export function spliceOffset(y,h){
  return 52-104*y/h;
}

export function cutTicketDetails(outline,shape,design,w,h,stub){
  const slot=(x,y,width,height,r)=>outline.holes.push(rounded(new THREE.Path(),x,y,width,height,r));
  if(design.tearY){
    for(let x=42;x+16<w-42;x+=32)slot(x,h-design.tearY-2,16,4,2);
  }else{
    for(let y=40;y+16<=h-40;y+=32){
      const offset=shape==='splice'?spliceOffset(h-y-8,h):0;
      slot(stub+offset-2,y,4,16,2);
    }
  }
  if(shape==='badge')slot(w/2-52,h-75,104,20,10);
  if(shape==='slate'){
    const pivot=new THREE.Path();
    pivot.absarc(46,h-67,10,0,Math.PI*2,true);outline.holes.push(pivot);
  }
  if(shape==='splice'){
    for(const y of [15,h-41]){
      for(let x=28;x+32<w-24;x+=61){
        if(Math.abs(x+16-stub-spliceOffset(h-y-13,h))>26)slot(x,y,32,26,5);
      }
    }
  }
}

export function opticalStrip(g,title,x,y,width,height,color){
  const end=x+width;
  for(let i=0;x<end;i++){
    const bar=2+((title.charCodeAt(i%title.length)||0)+i)%5*2;
    ink(g,color,x,y,Math.min(bar,end-x),height);
    x+=bar+4+i%3;
  }
}

// Keep marks inside the artwork window, clear of the film rails and tear line.
export function pictureTrim(g,layout,[x,y,w,h],color){
  if(layout==='box')return;
  g.save();g.strokeStyle=color;g.fillStyle=color;g.lineWidth=3;
  const inset=18,l=x+inset,t=y+inset,r=x+w-inset,b=y+h-inset;
  if(layout==='marquee'){
    g.strokeRect(l,t,r-l,b-t);
    g.strokeRect(l+9,t+9,r-l-18,b-t-18);
    const count=Math.max(4,Math.round((r-l-58)/34));
    for(let i=0;i<=count;i++)for(const cy of [t+5,b-5]){
      g.beginPath();g.arc(l+29+i*(r-l-58)/count,cy,2.7,0,2*Math.PI);g.fill();
    }
  }else{
    for(const [cx,dx] of [[l,1],[r,-1]])for(const [cy,dy] of [[t,1],[b,-1]]){
      g.beginPath();g.moveTo(cx,cy+dy*35);g.lineTo(cx,cy);g.lineTo(cx+dx*53,cy);g.stroke();
    }
    for(let i=-3;i<=3;i++){
      const size=i===0?17:8;
      ink(g,color,(l+r)/2+i*12,t,2,size);
      ink(g,color,(l+r)/2+i*12,b-size,2,size);
    }
  }
  g.restore();
}

export function printLowerTicket(face,reverse,frontTrim,backTrim,{shape,w,h,design,title,caption,achievement,dateStamp,text}){
  const [x,y,iw,ih]=design.window;
  const tear=design.tearY, band=h-tear;
  for(const [g,trim] of [[face,frontTrim],[reverse,backTrim]]){
    g.save();g.textAlign='center';
    if(shape==='slate'){
      trim.save();trim.beginPath();trim.rect(77,34,w-144,48);trim.clip();
      for(let i=55;i<w;i+=104){
        trim.beginPath();trim.moveTo(i,82);trim.lineTo(i+36,34);trim.lineTo(i+85,34);trim.lineTo(i+49,82);
        trim.closePath();trim.fillStyle=text;trim.fill();
      }
      trim.restore();
    }
    type(g,'C O A S T   /   C I N E M A',w/2,y-23,'bold 23px sans-serif',text,w-180);
    g.restore();
  }
  frontTrim.strokeStyle=text;frontTrim.lineWidth=2;frontTrim.strokeRect(x-5,y-5,iw+10,ih+10);
  type(face,title,x,y+ih+43,'italic 32px Georgia',text,iw);
  const margin=42, right=w*.55;
  type(face,'ADMIT ONE',margin,tear+band*.23,'bold 22px monospace',text,right-margin-12);
  type(face,caption,margin,tear+band*.52,'italic 48px Georgia',text,right-margin-18);
  type(face,achievement,margin,tear+band*.72,'bold 22px sans-serif',text,right-margin-18);
  type(face,dateStamp,margin,tear+band*.86,'19px monospace',text);
  opticalStrip(frontTrim,title,right,tear+band*.34,w-right-margin,band*.27,text);
  type(face,'COAST  /  SCREENING',right,tear+band*.84,'19px monospace',text,w-right-margin);
  type(reverse,'ADMIT ONE',margin,tear+band*.25,'bold 22px monospace',text);
  type(reverse,dateStamp,w*.54,tear+band*.62,'24px monospace',text,w*.46-margin);
}
