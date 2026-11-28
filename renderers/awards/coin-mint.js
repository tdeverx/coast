import {canvas} from './artwork.js';

const turn=2*Math.PI;
const inscriptionBullet='•';

const romanDigits=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
function roman(value){
  let result='';
  for(const [unit,symbol] of romanDigits){
    result+=symbol.repeat(Math.floor(value/unit));
    value%=unit;
  }
  return result;
}

function arcText(ctx,text,radius,direction,{repeat=false}={}){
  const letters=Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text.toUpperCase()),part=>part.segment);
  const nameLength=letters.length;
  if(repeat) letters.push(inscriptionBullet);
  ctx.textAlign='center';ctx.textBaseline='alphabetic';
  const glyphs=[];
  let length=0,left=Infinity,right=-Infinity,ascent=-Infinity,descent=-Infinity;
  for(const [index,letter] of letters.entries()){
    const ink=ctx.measureText(letter);
    const advance=ink.width+1.8;
    const x=length+advance/2;
    length+=advance;
    if(ink.actualBoundingBoxLeft+ink.actualBoundingBoxRight<=0) continue;
    glyphs.push({letter,x});
    if(index<nameLength){
      left=Math.min(left,x-ink.actualBoundingBoxLeft);
      right=Math.max(right,x+ink.actualBoundingBoxRight);
    }
    ascent=Math.max(ascent,ink.actualBoundingBoxAscent);
    descent=Math.max(descent,ink.actualBoundingBoxDescent);
  }
  if(!Number.isFinite(left)) return 0;
  // Advances set the tracking. Visible ink sets the centre of the inscription.
  const midpoint=(left+right)/2,baseline=(ascent-descent)/2;
  const copies=repeat?Math.max(2,Math.round(turn*radius/length)):1;
  const fit=repeat?turn*radius/(copies*length):Math.min(1,radius*2.65/(right-left));
  for(let copy=0;copy<copies;copy++){
    for(const {letter,x} of glyphs){
      const angle=direction*(-Math.PI/2+(copy*length+x-midpoint)*fit/radius);
      ctx.save();
      ctx.translate(radius*Math.cos(angle),radius*Math.sin(angle));
      ctx.rotate(angle+direction*Math.PI/2);ctx.scale(fit,1);
      ctx.fillText(letter,0,baseline);ctx.restore();
    }
  }
  return (right-left)*fit/radius;
}

function drawLaurel(ctx,radius,topSpan,bottomSpan){
  const gap=6/radius;
  const start=-Math.PI/2+topSpan/2+gap,end=Math.PI/2-bottomSpan/2-gap;
  const length=(end-start)*radius;
  const leafCount=Math.max(1,Math.round(length/18));
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);ctx.lineWidth=1.4;
    ctx.beginPath();ctx.arc(0,0,radius,start,end);ctx.stroke();
    for(let i=0;i<leafCount;i++){
      // Each leaf points towards the title. Keep its tip inside the stem's arc.
      const angle=end-(i+.5)*(length-12)/leafCount/radius;
      ctx.save();ctx.rotate(angle);ctx.translate(radius,0);
      const fromEnd=Math.min(i,leafCount-1-i);
      const scale=.55+.15*Math.min(3,fromEnd);
      ctx.scale(scale,scale);
      for(const lean of [-1,1]){
        ctx.save();ctx.rotate(lean*.43);ctx.beginPath();
        ctx.ellipse(0,-5,2.1,6.5,0,0,turn);ctx.fill();ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

function drawOuterRim(ctx){
  for(let i=0;i<120;i++){
    ctx.save();ctx.rotate(i*turn/120);
    if(i%30===0){
      ctx.beginPath();ctx.moveTo(-1.3,-239);ctx.lineTo(1.3,-239);
      ctx.lineTo(1.3,-234);ctx.lineTo(0,-231);ctx.lineTo(-1.3,-234);
      ctx.closePath();ctx.fill();
    }else{
      ctx.fillRect(-.8,-239,1.6,i%5?4:7);
    }
    ctx.restore();
  }
}

function readCoverage(ctx,size){
  const rgba=ctx.getImageData(0,0,size,size).data;
  const values=new Uint8Array(size*size);
  for(let i=0;i<values.length;i++) values[i]=rgba[4*i+3];
  return values;
}

export function mintMarks(size,{name,date,achievement},side){
  const ctx=canvas(size).getContext('2d',{willReadFrequently:true});
  ctx.translate(size/2,size/2);ctx.scale(size/512,size/512);
  ctx.fillStyle=ctx.strokeStyle='white';
  const collector=name.trim() || 'Coast collector';
  ctx.font='600 15px Georgia, serif';
  // Midway between the recess and raised ring.
  const radius=212.5;
  if(side==='front'){
    arcText(ctx,collector,radius,1,{repeat:true});
  }else{
    const day=date && date.split('-').reverse().map(part=>roman(Number(part))).join(inscriptionBullet);
    const titleSpan=arcText(ctx,achievement.trim(),radius,1);
    const dateSpan=arcText(ctx,day,radius,-1);
    if(titleSpan && dateSpan) drawLaurel(ctx,radius,titleSpan,dateSpan);
  }
  // The inner branches share the inscription finish. The outer border uses the rim finish.
  const lettering=readCoverage(ctx,size);
  drawOuterRim(ctx);
  return {lettering,marks:readCoverage(ctx,size)};
}

// The medallion reserves the metal outside the artwork recess for permanent minting.
export function copyMintBorder(target,source){
  if(target===source) return;
  const ctx=target.getContext('2d'),size=target.width;
  ctx.save();ctx.beginPath();
  ctx.rect(0,0,size,size);ctx.moveTo(size*(.5+.393),size/2);ctx.arc(size/2,size/2,size*.393,0,turn);
  ctx.clip('evenodd');ctx.drawImage(source,0,0,size,size);ctx.restore();
}
