import * as THREE from 'three';
import {sheet,ink,type,photo,logo,rounded,makeSheet,paperGrain,printCardFace} from './print-studio.js';

export const milestones={
  opening:{name:'Opening Night',criterion:'Watch a title on its release day.'},
  double:{name:'Double Feature',criterion:'Watch two films in one day.'},
  streak:{name:'Seven-Day Streak',criterion:'Watch something seven days in a row.'},
  season:{name:'Season Complete',criterion:'Finish every episode of a season.'}
};
const layer=(finish='matte',relief='flat',depth=.5)=>({finish,relief,depth});
const cardSides={
  front:{stock:layer('foil'),feature:layer('glossy','raised',.1),trim:layer(),lettering:layer()},
  back:{stock:layer('satin'),feature:layer('foil'),trim:layer('foil'),lettering:layer('foil')}
};
const cream='#f7ecd2',navy='#172936',accent='#a2cbf0';
const w=720,h=1008;

function label(g,text,x,y,size,color,align='left',limit=620){
  g.save();g.textAlign=align;
  type(g,text,x,y,'600 '+size+'px sans-serif',color,limit);g.restore();
}
function viewfinder(stamp,color){
  stamp.strokeStyle=color;stamp.lineWidth=4;stamp.beginPath();
  for(const x of [25,w-25])for(const y of [28,h-28]){
    stamp.moveTo(x,y+(y<h/2?57:-57));stamp.lineTo(x,y);stamp.lineTo(x+(x<w/2?69:-69),y);
  }
  stamp.stroke();
  for(let tick=-3;tick<=3;tick++){
    const len=tick===0?23:tick%2===0?12:6;
    for(const x of [14,w-14-len])ink(stamp,color,x,h/2+tick*15-1,len,2);
    for(const y of [14,h-14-len])ink(stamp,color,w/2+tick*15-1,y,2,len);
  }
}

const holeHeight=19,filmMargin=28;
const filmSpan=h-2*filmMargin-holeHeight;
const filmIntervals=Math.ceil(filmSpan/34),filmPitch=filmSpan/filmIntervals;
function perforationCentre(row){return filmMargin+holeHeight/2+row*filmPitch;}
function filmEdges(stamp,color){
  const holeWidth=12;
  stamp.fillStyle=color;
  for(const x of [17,w-17-holeWidth]){
    for(let i=0;i<=filmIntervals;i++){
      stamp.beginPath();stamp.roundRect(x,perforationCentre(i)-holeHeight/2,holeWidth,holeHeight,3);stamp.fill();
    }
  }
}

// Use a second line for long entries before fitting individual lines to the frame.
function archiveLines(g,text,width){
  if(g.measureText(text).width<=width)return [text];
  const words=text.split(/\s+/);
  let best=[text],narrowest=Infinity;
  for(let i=1;i<words.length;i++){
    const pair=[words.slice(0,i).join(' '),words.slice(i).join(' ')];
    const widest=Math.max(...pair.map(line=>g.measureText(line).width));
    if(widest<narrowest){best=pair;narrowest=widest;}
  }
  return best;
}

function frontArchive(g,title,award,caption){
  const inset=58,right=w-inset,width=right-inset;
  g.save();g.fillStyle=cream;
  type(g,'TITLE',inset,79,'18px monospace',cream);
  g.textAlign='right';
  type(g,caption,right,79,'bold 20px monospace',cream,width/2);
  g.textAlign='left';

  g.font='bold 36px monospace';
  archiveLines(g,title,width).forEach((line,i)=>g.fillText(line,inset,127+i*42,width));

  g.font='22px monospace';
  const lines=archiveLines(g,award.criterion,width);
  const firstLine=h-72-(lines.length-1)*30;
  lines.forEach((line,i)=>g.fillText(line,inset,firstLine+i*30,width));
  type(g,award.name.toUpperCase(),inset,firstLine-39,'bold 41px monospace',cream,width);
  g.restore();
}

// Sample only the visible logo ink. Dark wordmarks need a light stock underneath.
function collectionInk(art){
  const sample=sheet(48,48);
  logo(sample,art,0,0,48,48);
  const pixels=sample.getImageData(0,0,48,48).data;
  let light=0,weight=0,richest=0;
  let accent;
  for(let i=0;i<pixels.length;i+=4){
    const alpha=pixels[i+3]/255;
    light+=(.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2])*alpha;
    weight+=alpha;
    const [r,g,b]=pixels.subarray(i,i+3);
    const chroma=alpha*(Math.max(r,g,b)-Math.min(r,g,b));
    if(chroma>richest){
      richest=chroma;accent='rgb('+r+','+g+','+b+')';
    }
  }
  return {lightStock:weight>0 && light/weight<122,accent:richest>64?accent:null};
}

function collectionBack(wordmark,medium,year,stats){
  const back=sheet(w,h),lettering=sheet(w,h),stamp=sheet(w,h);
  const {lightStock,accent}=collectionInk(wordmark);
  const stock=lightStock?'#f4eddf':'#101921';
  const detail=lightStock?'#352c25':'#f2e7d1';
  ink(back,stock,0,0,w,h);
  back.save();back.globalAlpha=.18;paperGrain(back,0,0,w,h);back.restore();

  filmEdges(stamp,accent||detail);
  const collection=medium==='Series'?'TELEVISION COLLECTION':'FILM COLLECTION';
  const caption=[stats?.genre,year].filter(Boolean).join('   /   ').toUpperCase();
  // Align the outer captions with the second perforation at each end.
  lettering.save();lettering.textBaseline='middle';
  const headerY=perforationCentre(1),signatureY=h-headerY;
  const captionY=caption?signatureY-filmPitch:signatureY;
  label(lettering,collection,w/2,headerY,21,detail,'center');
  if(caption)label(lettering,caption,w/2,captionY,20,detail,'center',w-140);
  label(lettering,'C O A S T',w/2,signatureY,19,detail,'center');
  lettering.restore();

  const logoPlate=sheet(w,h);
  const centreY=(headerY+captionY)/2;
  logo(logoPlate,wordmark,w*.12,centreY-h*.22,w*.76,h*.44);
  back.drawImage(logoPlate.canvas,0,0);
  back.drawImage(stamp.canvas,0,0);back.drawImage(lettering.canvas,0,0);
  return printCardFace(back,{settings:cardSides.back,lettering,stamp,logoPlate});
}

function scenePrint(scene,box,stamp,lettering){
  const base=sheet(w,h);
  ink(base,navy,0,0,w,h);
  photo(base,scene,...box);
  const shade=base.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,'#041019cb');shade.addColorStop(.38,'#07131810');
  shade.addColorStop(.76,'#071318dc');shade.addColorStop(1,'#061019f5');
  ink(base,shade,...box);paperGrain(base,...box);
  base.drawImage(stamp.canvas,0,0);base.drawImage(lettering.canvas,0,0);
  return base;
}

export function achievementCard({front,scene,sceneItem,alternate,cardFinish,year,medium,milestone,stats,redraw}){
  const lettering=sheet(w,h),stamp=sheet(w,h);
  const box=[0,0,w,h],award=milestones[milestone];
  viewfinder(stamp,accent);
  const frontMedium=sceneItem.id.startsWith('tv/')?'Series':'Film';
  const caption=[frontMedium,sceneItem.year].filter(Boolean).join('  /  ').toUpperCase();
  frontArchive(lettering,sceneItem.title,award,caption);
  const settings=cardFinish && cardFinish!=='original'
    ?Object.fromEntries(Object.entries(cardSides.front).map(([key,value])=>[key,{...value,finish:cardFinish}]))
    :cardSides.front;
  const second=alternate && {scene:alternate,print:scenePrint(alternate,box,stamp,lettering)};
  const face=printCardFace(scenePrint(scene,box,stamp,lettering),{settings,lettering,stamp,box,scene,second,redraw});
  const back=collectionBack(front,medium,year,stats);
  return makeSheet(rounded(new THREE.Shape(),0,0,w,h,32),w,h,9,1.40,face,back,0x948772);
}
