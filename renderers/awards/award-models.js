import { ticketShapes, traceTicket } from './ticket-shapes.js';
import { cutTicketDetails, opticalStrip, printLowerTicket, pictureTrim, spliceOffset } from './ticket-layout.js';
import { printAttendance, tearTicket } from './ticket-admission.js';
import { achievementCard } from './achievement-card.js';
import { sheet, ink, type, photo, logo, tex, print, rounded, makeSheet, paperGrain, printCardFace, linePrint, tintLogo, logoMask } from './print-studio.js';
import * as THREE from 'three';
import { ticketStocks, arcadeStocks } from './editions.js';

const dateStamp = new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric'}).format(new Date()).toUpperCase();

function stockPattern(g,edition,x,y,w,h) {
  if(edition==='newsprint' || edition==='rose') paperGrain(g,x,y,w,h,edition==='rose');
  if(edition!=='security') return;
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
  g.strokeStyle='#356f7e40';g.lineWidth=1.3;
  for(let row=-20;row<h+20;row+=9) {
    g.beginPath();
    for(let col=0;col<=w;col+=4) {
      const offset=Math.sin(col*.036+row*.025)*13+Math.sin(col*.012-row*.037)*8;
      g.lineTo(x+col,y+row+offset);
    }
    g.stroke();
  }
  g.restore();
}

function ticket({front,scene,title,edition,ticketShape,ticket:details,ticketStyles,admission,tearStart,redraw}) {
  const design=ticketShapes[ticketShape];
  const {width:w,height:h=640}=design;
  const stub=w-384,lower=Boolean(design.tearY),splice=ticketShape==='splice';
  const {paper:stock,ink:text,name,caption=name,achievement}=ticketStocks[edition];
  const dark=edition==='premiere';
  const face=sheet(w,h),reverse=sheet(w,h);
  const frontType=sheet(w,h),backType=sheet(w,h),frontTrim=sheet(w,h),backTrim=sheet(w,h);
  const picture=sheet(w,h),backStamp=sheet(w,h);
  const layout=ticketStyles.front.design;
  ink(face,stock,0,0,w,h);
  if(lower||splice)stockPattern(face,edition,0,0,w,h);
  else stockPattern(face,edition,stub,0,w-stub,h);
  const [ax,ay,aw,ah]=design.window||[0,0,stub+(splice?52:0),h];
  const artwork=sheet(aw,ah);
  photo(artwork,scene,0,0,aw,ah);
  if(edition==='newsprint')linePrint(artwork,0,0,aw,ah,[225,210,179],[49,43,37]);
  const shade=artwork.createLinearGradient(0,0,0,ah);
  shade.addColorStop(0,'#07131196');shade.addColorStop(.36,'#08121012');shade.addColorStop(1,'#061013d9');
  ink(artwork,shade,0,0,aw,ah);
  picture.save();
  if(splice){
    picture.beginPath();picture.moveTo(0,0);picture.lineTo(stub+spliceOffset(0,h),0);
    picture.lineTo(stub+spliceOffset(h,h),h);picture.lineTo(0,h);picture.closePath();picture.clip();
  }
  picture.drawImage(artwork.canvas,ax,ay);picture.restore();
  face.drawImage(picture.canvas,0,0);
  const foil=sheet(w,h);
  if(layout==='projection')logo(foil,front,ax+aw*.075,ay+ah*.37,aw*.57,ah*.40);
  else if(layout==='marquee')logo(foil,front,ax+aw*.15,ay+ah*.20,aw*.70,ah*.54);
  else if(lower)logo(foil,front,ax+aw*.09,ay+ah*.15,aw*.82,ah*.7);
  else logo(foil,front,94,120,stub-188,h-250);
  const foilCoverage=ticketStyles.front.settings.logo.finish==='foil'?sheet(w,h):null;
  tintLogo(foil,dark?[85,54,27]:[85,71,51],dark?[247,203,126]:[247,225,183],foilCoverage);
  face.save();face.shadowColor='#171109';face.shadowBlur=7;face.drawImage(foil.canvas,0,0);face.restore();
  pictureTrim(frontTrim,layout,lower?[ax,ay,aw,ah]:[12,splice?44:12,stub-(splice?76:24),h-(splice?88:24)],'#eddbaf');
  const stubShift=splice?46:0;
  if(!lower){
    const rail=splice?44:12;
    const headingY=layout==='box'?(splice?90:68):rail+64;
    const titleY=layout==='box'?h-(splice?64:53):h-rail-41;
    frontType.save();
    if(layout==='marquee')frontType.textAlign='center';
    const labelX=layout==='marquee'?(stub-stubShift)/2:54;
    type(frontType,'C O A S T   /   C I N E M A',labelX,headingY,'bold 28px sans-serif','#f3e4bd');
    type(frontType,title,labelX,titleY,layout==='projection'?'bold 32px monospace':'italic 40px Georgia','#f6e8ca',stub-140);
    frontType.restore();
    frontType.save();frontType.translate(stub+stubShift,0);frontType.scale((384-stubShift)/384,1);
    type(frontType,'A D M I T   O N E',42,74,'bold 25px sans-serif',text);
    type(frontType,caption,40,213,'italic 66px Georgia',text,312);
    type(frontType,achievement,42,322,'bold 34px sans-serif',text,312);
    type(frontType,dateStamp,42,365,'24px monospace',text);
    type(frontType,'COAST  /  SCREENING',42,565,'21px monospace',text);
    frontType.restore();
    frontTrim.save();frontTrim.translate(stub+stubShift,0);frontTrim.scale((384-stubShift)/384,1);
    ink(frontTrim,text,42,249,300,2);opticalStrip(frontTrim,title,42,449,294,70,text);frontTrim.restore();
  }
  ink(reverse,stock,0,0,w,h);
  stockPattern(reverse,edition,0,0,w,h);
  if(lower){
    printLowerTicket(frontType,backType,frontTrim,backTrim,{shape:ticketShape,w,h,design,title,caption,achievement,dateStamp,text});
  }
  const outline=new THREE.Shape();
  traceTicket(outline,ticketShape,w,h,stub);
  cutTicketDetails(outline,ticketShape,design,w,h,stub);
  printAttendance(backType,backTrim,backStamp,{design,title,details,admission,dateStamp,dark,color:text,layout:ticketStyles.back.design});
  face.drawImage(frontTrim.canvas,0,0);face.drawImage(frontType.canvas,0,0);
  reverse.drawImage(backTrim.canvas,0,0);reverse.drawImage(backType.canvas,0,0);
  reverse.save();if(!dark)reverse.globalCompositeOperation='multiply';
  reverse.drawImage(backStamp.canvas,0,0);reverse.restore();
  const frontMaterial=printCardFace(face,{settings:ticketStyles.front.settings,lettering:frontType,stamp:frontTrim,
    logoPlate:picture,logoInk:foil,foilCoverage,scene,box:[ax,ay,aw,ah],redraw});
  const backMaterial=printCardFace(reverse,{settings:ticketStyles.back.settings,lettering:backType,stamp:backTrim,logoPlate:backStamp});
  const model=makeSheet(outline,w,h,5,Math.min(2.23,2.12*w/h),frontMaterial,backMaterial,stock,ticketShape==='classic'?5:12);
  if(admission)model.userData.animateAdmission=tearTicket(model,design,ticketShape,tearStart);
  return model;
}

function weeklyCard({week,edition}) {
  const w=1176,h=732,margin=50;
  const {paper,ink:text}=ticketStocks[edition];
  const accent={matinee:'#2f5650',premiere:'#393347',newsprint:'#51493d',security:'#215368',rose:'#6c3447'}[edition];
  const face=sheet(w,h),back=sheet(w,h);
  const outline=rounded(new THREE.Shape(),0,0,w,h,41);
  for(const g of [face,back]) {
    ink(g,paper,0,0,w,h);paperGrain(g,0,0,w,h,edition==='rose');
    stockPattern(g,edition,0,0,w,h);
    g.lineWidth=2;g.strokeStyle=text;g.strokeRect(margin,489,w-2*margin,172);
  }
  ink(face,accent,0,0,w,405);
  paperGrain(face,0,0,w,405);
  type(face,'C O A S T   /   C I N E M A   C L U B',margin,82,'bold 27px sans-serif','#f7ebcd');
  type(face,'Watch week',margin-5,248,'italic 140px Georgia','#fff2d6',w-310);
  type(face,week.range,margin,333,'36px Georgia','#f7ebcd');
  face.textAlign='right';
  type(face,String(week.count),w-margin-70,255,'108px Georgia','#fff2d6');
  type(face,'/ 7',w-margin,255,'42px Georgia','#f7ebcd');
  face.textAlign='left';
  type(face,week.count===7?'WEEK COMPLETE':'DAILY ADMISSION',margin,460,'bold 23px monospace',text);
  back.fillStyle=accent;back.fillRect(0,0,w,116);
  type(back,'Viewing diary',margin,78,'italic 58px Georgia','#fff2d6');
  back.textAlign='right';type(back,week.range,w-margin,74,'27px Georgia','#f7ebcd');back.textAlign='left';
  week.days.forEach((day,i)=>{
    const col=i<4?0:1,row=i<4?i:i-4;
    const diaryX=margin+col*(w/2-10),diaryY=182+row*73;
    type(back,day.weekday.toUpperCase(),diaryX,diaryY,'bold 23px monospace',text);
    type(back,day.title || '—',diaryX+66,diaryY,'26px Georgia',text,w/2-margin-96);

    const x=margin+(i+.5)*(w-2*margin)/7,y=572,r=36;
    if(day.title) {
      const hole=new THREE.Path();hole.absarc(x,h-y,r,0,Math.PI*2,true);
      outline.holes.push(hole);
    }
    for(const [g,cx] of [[face,x],[back,w-x]]) {
      g.save();g.strokeStyle=text;g.lineWidth=2;g.textAlign='center';
      type(g,day.weekday.toUpperCase(),cx,522,'bold 20px monospace',text);
      g.beginPath();g.arc(cx,y,r+5,0,2*Math.PI);g.stroke();
      if(!day.title) {
        g.globalAlpha=.50;g.beginPath();g.setLineDash([3,6]);g.arc(cx,y,r-3,0,2*Math.PI);g.stroke();g.globalAlpha=1;
      }
      type(g,day.date,cx,640,'23px Georgia',text);g.restore();
    }
  });
  return makeSheet(outline,w,h,7,2.18,print(face),print(back),paper,16);
}

function perforatedStamp(w,h) {
  const outline=new THREE.Shape();
  outline.moveTo(0,0);
  function edge(x,y,dx,dy,length) {
    const count=Math.round(length/41),pitch=length/count,radius=pitch*.30;
    for(let i=0;i<count;i++) {
      const t=(i+.5)*pitch, cx=x+dx*t, cy=y+dy*t;
      outline.lineTo(cx-dx*radius,cy-dy*radius);
      for(let k=1;k<=8;k++) {
        const a=Math.PI*k/8;
        outline.lineTo(cx-dx*radius*Math.cos(a)-dy*radius*Math.sin(a),
                       cy-dy*radius*Math.cos(a)+dx*radius*Math.sin(a));
      }
    }
    outline.lineTo(x+dx*length,y+dy*length);
  }
  edge(0,0,1,0,w);edge(w,0,0,1,h);edge(w,h,-1,0,w);edge(0,h,0,-1,h);
  outline.closePath();return outline;
}

function stamp({front,scene,edition}) {
  const air=edition==='airmail', engraved=edition==='engraved';
  const w=air?1092:738,h=air?656:902, paper=engraved?'#e3d7b8':air?'#eee1c8':'#f2e8cf';
  const inkColor=engraved?'#284b41':air?'#253c54':'#342c33';
  const face=sheet(w,h),reverse=sheet(w,h);
  ink(face,paper,0,0,w,h);paperGrain(face,0,0,w,h);
  ink(reverse,'#e4d5b4',0,0,w,h);paperGrain(reverse,0,0,w,h,true);
  const margin=air?63:48, imageY=air?94:124, imageH=h-imageY-(air?99:146);
  photo(face,scene,margin,imageY,w-2*margin,imageH);
  if(engraved) {
    linePrint(face,margin,imageY,w-2*margin,imageH,[226,216,183],[32,73,63],true);
    for(const inset of [30,36,43]) {
      face.strokeStyle=inkColor;face.lineWidth=inset===36?3:1;
      face.strokeRect(inset,inset,w-inset*2,h-inset*2);
    }
  }
  if(air) {
    // Diagonal red and blue airmail bars alternate around a warm paper margin.
    face.save();face.beginPath();face.rect(30,30,w-60,h-60);face.rect(45,45,w-90,h-90);face.clip('evenodd');
    for(let x=-h,i=0;x<w;i++,x+=48) {
      face.beginPath();face.moveTo(x,0);face.lineTo(x+23,0);face.lineTo(x+h+23,h);face.lineTo(x+h,h);
      face.closePath();face.fillStyle=i%2?'#b0534b':'#325d79';face.fill();
    }
    face.restore();
  }
  const shade=face.createLinearGradient(0,imageY+.45*imageH,0,imageY+imageH);
  shade.addColorStop(0,'transparent');shade.addColorStop(1,'#142127d8');
  ink(face,shade,margin,imageY,w-2*margin,imageH);
  const nameplate=sheet(w,h);
  logo(nameplate,front,margin+28,imageY+imageH*.56,w-2*margin-56,imageH*.36);
  if(engraved) tintLogo(nameplate,[29,63,54],[229,220,187]);
  face.save();face.shadowBlur=5;face.shadowColor='#182528';
  face.drawImage(nameplate.canvas,0,0);face.restore();
  type(face,air?'C O A S T   A I R   M A I L':'C O A S T   P O S T',margin,imageY-22,'bold 33px Georgia',inkColor,w-margin*2);
  type(face,engraved?'CINEMA SERIES':air?'PAR AVION':'COMMEMORATIVE ISSUE',margin,h-(air?63:74),'bold 25px monospace',inkColor);
  const value=sheet(w,h);
  value.textAlign='right';
  type(value,engraved?'1st':air?'32':'75',w-margin,h-(air?58:58),'bold '+(air?48:78)+'px Georgia',engraved || air?inkColor:'#c9aa6f');
  if(!engraved && !air) {
    value.lineWidth=5;value.strokeStyle='#d4b57b';value.strokeRect(margin-6,imageY-6,w-2*margin+12,imageH+12);
    value.lineWidth=2;value.strokeRect(33,33,w-66,h-66);
  }
  face.drawImage(value.canvas,0,0);
  if(air) {
    face.save();face.translate(w-135,imageY+78);face.rotate(-.17);
    face.strokeStyle='#172639b0';face.lineWidth=3;face.fillStyle='#172639b0';
    for(const radius of [54,48]) {face.beginPath();face.arc(0,0,radius,0,2*Math.PI);face.stroke();}
    face.textAlign='center';type(face,'COAST',0,-4,'bold 17px monospace','#172639b0');
    type(face,'AIR POST',0,17,'14px monospace','#172639b0');
    for(let y=-20;y<=20;y+=12) {
      face.beginPath();face.moveTo(49,y);face.bezierCurveTo(79,y-15,98,y+14,132,y);face.stroke();
    }
    face.restore();
  }
  const options=engraved || air?{roughness:.92}:{metalness:1,metalnessMap:tex(logoMask(value),false),roughness:.31};
  return makeSheet(perforatedStamp(w,h),w,h,3,air?2.12:1.55,print(face,options),print(reverse),paper);
}

const travelDate=new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric'});
function dateOfVisit(key) {return travelDate.format(new Date(key+'T12:00:00')).toUpperCase();}

function fitImage(g,image,x,y,w,h,cover=false) {
  if(!image)return;
  const scale=(cover?Math.max:Math.min)(w/image.width,h/image.height);
  const dw=image.width*scale,dh=image.height*scale;
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
  g.drawImage(image,x+(w-dw)/2,y+(h-dh)/2,dw,dh);g.restore();
}

function globe(g,x,y,r,color) {
  g.save();g.translate(x,y);g.strokeStyle=color;g.lineWidth=1.8;
  for(const a of [.36,.72,1]) {
    g.beginPath();g.ellipse(0,0,r*a,r,0,0,Math.PI*2);g.stroke();
  }
  for(const height of [-.55,0,.55]) {
    const half=r*Math.sqrt(1-height*height);
    g.beginPath();g.moveTo(-half,height*r);g.quadraticCurveTo(0,height*r*1.28,half,height*r);g.stroke();
  }
  g.restore();
}

function countryArc(g,country) {
  const chars=[...country.toUpperCase()];
  g.font='bold 23px Georgia';g.textAlign='center';
  const widths=chars.map(c=>g.measureText(c).width+2);
  const radius=148,arc=Math.min(2.64,widths.reduce((n,w)=>n+w,0)/radius);
  const total=widths.reduce((n,w)=>n+w,0);
  let angle=-arc/2;
  chars.forEach((c,i)=>{
    const step=widths[i]/total*arc;
    g.save();g.rotate(angle+step/2);g.fillText(c,0,-radius);g.restore();angle+=step;
  });
}

// Vary the density of one ink for detailed badges. A flat wordmark retains its full alpha.
function singleInk(g,color) {
  const w=g.canvas.width,h=g.canvas.height,image=g.getImageData(0,0,w,h),p=image.data;
  let low=255,high=0,total=0,count=0;
  for(let i=0;i<p.length;i+=4) {
    if(p[i+3]<100) continue;
    const light=.2126*p[i]+.7152*p[i+1]+.0722*p[i+2];
    low=Math.min(low,light);high=Math.max(high,light);total+=light;count++;
  }
  if(high-low>45) {
    const lightLetters=total/count>(low+high)/2;
    for(let i=0;i<p.length;i+=4) {
      const tone=THREE.MathUtils.clamp((.2126*p[i]+.7152*p[i+1]+.0722*p[i+2]-low)/(high-low),0,1);
      p[i+3]*=1-.75*(lightLetters?1-tone:tone);
    }
    g.putImageData(image,0,0);
  }
  g.save();g.globalCompositeOperation='source-in';ink(g,color,0,0,w,h);g.restore();
}

function logoImpression(entry,country) {
  const g=sheet(390,390);
  let seed=17;
  for(const char of entry.id) seed=(Math.imul(seed,31)+char.charCodeAt(0))>>>0;
  const palette=['#376c60','#80515b','#485b83','#885535'];
  const color=palette[seed%palette.length];
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  g.translate(195,195);g.rotate((random()-.5)*.16);g.globalAlpha=.82+random()*.16;g.strokeStyle=color;g.fillStyle=color;
  for(const [r,line] of [[177,6],[168,1.6]]) {
    g.lineWidth=line;g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.stroke();
  }
  countryArc(g,country);
  const mark=sheet(290,140);
  fitImage(mark,entry.imprint,0,0,290,140);
  singleInk(mark,color);
  if(entry.imprint) g.drawImage(mark.canvas,-145,-72);
  else type(g,entry.title,0,0,'italic 32px Georgia',color,264);
  g.textAlign='center';type(g,dateOfVisit(entry.dates[0]),0,102,'bold 21px monospace',color);
  type(g,'CINEMA ENTRY',0,134,'15px monospace',color);
  g.globalCompositeOperation='destination-out';
  for(let i=0;i<2100;i++) ink(g,'rgba(0,0,0,'+(.25+random()*.65)+')',random()*390-195,random()*390-195,1+random()*2,1);
  return g.canvas;
}

function passport({travel}) {
  const {country,code,entries,total,page}=travel;
  const group=new THREE.Group(),w=580,h=820;
  for(const [side,entry] of [entries[0],entries[1]].entries()) {
    const pageFace=sheet(w,h),cover=sheet(w,h);
    ink(pageFace,'#ede7cb',0,0,w,h);paperGrain(pageFace,0,0,w,h);
    // Fine interlocking curves print continuously under the collected ink.
    pageFace.strokeStyle='#708f792d';pageFace.lineWidth=1.3;
    for(let band=0;band<32;band++) {
      pageFace.beginPath();
      for(let x=18;x<w-16;x+=5)pageFace.lineTo(x,215+band*12+18*Math.sin(x*.017+band*.21));
      pageFace.stroke();
    }
    globe(pageFace,w/2,423,135,'#687f6529');
    type(pageFace,side?'ENTRY REGISTER':'COAST  /  CINEMA PASSPORT',35,62,'bold 20px monospace','#456452');
    ink(pageFace,'#7b8f78',35,80,w-70,1.5);
    type(pageFace,side?'Admissions':code?country:'Passport',35,151,'italic 55px Georgia','#2d493f',w-70);
    type(pageFace,side?'SCREENING IMPRESSIONS':(code || '—')+'   /   COUNTRY OF ORIGIN',36,189,'17px monospace','#526858');
    if(entry) {
      pageFace.drawImage(logoImpression(entry,country),84,225,412,412);
      pageFace.textAlign='center';type(pageFace,entry.title,w/2,673,'italic 27px Georgia','#304a42',w-80);
      const repeat=entry.dates.slice(1);
      if(repeat.length) {
        const last=repeat.at(-1);
        type(pageFace,'REWATCH  ·  '+dateOfVisit(last)+(repeat.length>1?'  (+'+(repeat.length-1)+')':''),w/2,714,'18px monospace','#806454',w-64);
      }
    } else if(!side) {
      pageFace.textAlign='center';type(pageFace,'Awaiting first impression',w/2,645,'italic 24px Georgia','#687d6d');
    }
    pageFace.textAlign='left';
    ink(pageFace,'#8c997e',35,747,w-70,1);
    type(pageFace,side?'CINEMA CLUB':String(total).padStart(2,'0')+' IMPRESSIONS',35,783,'17px monospace','#526858');
    pageFace.textAlign='right';type(pageFace,String((page-1)*2+side+1).padStart(2,'0'),w-36,783,'19px Georgia','#526858');
    const gutter=pageFace.createLinearGradient(side?0:w,0,side?50:w-50,0);
    gutter.addColorStop(0,'#3d372f48');gutter.addColorStop(1,'#3d372f00');ink(pageFace,gutter,0,0,w,h);
    ink(cover,'#193c37',0,0,w,h);paperGrain(cover,0,0,w,h,true);
    cover.strokeStyle='#c8ac73';cover.lineWidth=3;cover.strokeRect(24,24,w-48,h-48);
    if(!side) {
      globe(cover,w/2,350,102,'#cfb47d');cover.textAlign='center';
      type(cover,'Cinema Passport',w/2,550,'italic 49px Georgia','#e4cf95',w-90);
      type(cover,'C O A S T',w/2,626,'bold 22px sans-serif','#e4cf95');
    }
    const leaf=makeSheet(rounded(new THREE.Shape(),0,0,w,h,22),w,h,15,1.09,print(pageFace),print(cover),'#cbbfa6');
    leaf.rotation.y=side?-.08:.08;leaf.position.x=(side?1:-1)*.543;group.add(leaf);
  }
  return group;
}

function postcard({travel}) {
  const {country,code,entries,total,scene,previewScene}=travel;
  const w=1200,h=760,front=sheet(w,h),back=sheet(w,h);
  const paper='#efe2bf',inkColor='#334d55';
  for(const g of [front,back]) {ink(g,paper,0,0,w,h);paperGrain(g,0,0,w,h);}
  ink(front,'#527575',32,32,w-64,h-134);
  if(scene) fitImage(front,scene,32,32,w-64,h-134,true);
  else if(previewScene) photo(front,previewScene,32,32,w-64,h-134);
  else if(entries[0]?.imprint) fitImage(front,entries[0].imprint,160,120,w-320,260);
  const wash=front.createLinearGradient(0,h*.38,0,h-102);
  wash.addColorStop(0,'#1c363100');wash.addColorStop(1,'#172b28cc');ink(front,wash,32,32,w-64,h-134);
  type(front,'Greetings from',72,h-269,'italic 52px Georgia','#fff0cb');
  type(front,code?country:'the cinema',69,h-152,'bold 107px Georgia','#fff0cb',w-144);
  type(front,'COAST   /   CINEMA CORRESPONDENCE',42,h-44,'bold 23px monospace',inkColor);
  front.textAlign='right';type(front,entries[0]?.title || '',w-42,h-44,'italic 26px Georgia',inkColor,w*.45);
  type(back,'POST CARD',53,105,'54px Georgia',inkColor);
  type(back,code?country:'Cinema correspondence',55,156,'italic 28px Georgia',inkColor,w*.46);
  ink(back,'#8e937b',w*.53,197,2,h-256);
  for(let i=0;i<3;i++) ink(back,'#8e937b',700,420+i*85,420,2);
  type(back,'COAST CINEMA CLUB',700,403,'bold 25px monospace',inkColor);
  type(back,'TRAVEL DIARY',700,487,'22px monospace',inkColor);
  if(total>=2) {
    ink(back,'#426e69',949,47,195,154);
    back.strokeStyle=paper;back.lineWidth=7;back.setLineDash([7,5]);back.strokeRect(950,48,193,152);back.setLineDash([]);
    const mark=sheet(150,75);fitImage(mark,entries[1].imprint,0,0,150,75);
    singleInk(mark,'#fff0ca');back.drawImage(mark.canvas,970,76);
    type(back,(code || '')+'   25',968,177,'bold 20px monospace','#fff0ca');
  } else {
    back.strokeStyle='#85927d';back.setLineDash([6,5]);back.strokeRect(949,47,195,154);back.setLineDash([]);
    type(back,'POSTAGE',987,136,'19px monospace','#89917c');
  }
  if(total>=3) {
    back.save();back.translate(938,190);back.rotate(-.14);back.textAlign='center';back.strokeStyle='#503e3bb3';back.lineWidth=4;
    for(const r of [75,65]) {back.beginPath();back.arc(0,0,r,0,2*Math.PI);back.stroke();}
    type(back,code,0,-3,'bold 28px Georgia','#503e3b');type(back,dateOfVisit(entries[2].dates[0]),0,24,'14px monospace','#503e3b');
    for(let i=0;i<4;i++) {const y=-32+14*i;back.beginPath();back.moveTo(70,y);back.bezierCurveTo(115,y-23,148,y+21,225,y);back.stroke();}
    back.restore();
  }
  if(total>=4) {
    type(back,'Watched on '+dateOfVisit(entries[3].dates[0]),54,298,'italic 32px Georgia',inkColor,w*.44);
    type(back,entries[3].title,54,368,'italic 45px Georgia',inkColor,w*.44);
    type(back,'My fourth title from '+country+'.',54,455,'italic 29px Georgia',inkColor,w*.44);
  }
  return makeSheet(rounded(new THREE.Shape(),0,0,w,h,14),w,h,5,2.18,print(front),print(back),paper);
}

function arcadeTickets({front,title,edition,arcadeStrip}) {
  const tickets=arcadeStrip.length?arcadeStrip:[{art:front,title,serial:0}];
  const w=560,h=794,stock=arcadeStocks[edition],strip=new THREE.Group();
  const width=Math.min(1.16,2.23/tickets.length);
  const angles=tickets.length===1?[0]:tickets.length===2?[-.15,.13]:[-.23,.08,.22];
  let x=0,z=0;
  tickets.forEach((entry,i)=>{
    const face=sheet(w,h),back=sheet(w,h);
    for(const g of [face,back]) {
      ink(g,stock.paper,0,0,w,h);paperGrain(g,0,0,w,h);
      g.strokeStyle=stock.ink;g.lineWidth=3;g.strokeRect(28,28,w-56,h-56);
      g.lineWidth=1;g.strokeRect(35,35,w-70,h-70);
      g.fillStyle=stock.ink;
      for(const edge of [15,w-15]) for(let y=22;y<h-14;y+=20)g.fillRect(edge,y,2,8);
      g.textAlign='center';
    }
    const serial=entry.serial?'NO. '+String(entry.serial).padStart(6,'0'):'PROOF';
    type(face,'C O A S T   A R C A D E',w/2,85,'bold 29px monospace',stock.ink);
    ink(face,stock.ink,35,106,w-70,61);
    type(face,serial,w/2,147,'bold 31px monospace',stock.paper);
    // The title logo is printed in the roll's single ink inside a line-work rosette.
    face.save();face.translate(w/2,356);face.strokeStyle=stock.ink;
    for(let band=0;band<4;band++) {
      face.beginPath();
      for(let n=0;n<=300;n++) {
        const angle=n*Math.PI/150,r=1+.028*Math.cos(angle*22+band*.52);
        const px=(209-band*5)*r*Math.cos(angle),py=(134-band*4)*r*Math.sin(angle);
        if(n===0) face.moveTo(px,py);else face.lineTo(px,py);
      }
      face.stroke();
    }
    face.restore();
    const mark=sheet(360,175);logo(mark,entry.art,0,0,360,175);
    singleInk(mark,stock.ink);face.drawImage(mark.canvas,100,270);
    type(face,'1 TICKET',w/2,600,'bold 87px Georgia',stock.ink,w-90);
    type(face,entry.title,w/2,661,'italic 35px Georgia',stock.ink,w-86);
    ink(face,stock.ink,73,689,w-146,2);
    type(face,'REDEMPTION SERIES',w/2,735,'bold 23px monospace',stock.ink);
    type(back,'COAST ARCADE',w/2,140,'bold 42px Georgia',stock.ink,w-90);
    type(back,serial,w/2,240,'bold 36px monospace',stock.ink);
    type(back,'1',w/2,530,'italic bold 260px Georgia',stock.ink);
    type(back,'REDEMPTION TICKET',w/2,659,'bold 27px monospace',stock.ink);
    const outline=new THREE.Shape();
    outline.moveTo(26,0);outline.lineTo(w-26,0);outline.quadraticCurveTo(w-26,26,w,26);
    outline.lineTo(w,h-26);outline.quadraticCurveTo(w-26,h-26,w-26,h);
    outline.lineTo(26,h);outline.quadraticCurveTo(26,h-26,0,h-26);
    outline.lineTo(0,26);outline.quadraticCurveTo(26,26,26,0);outline.closePath();
    for(let y=56;y<h-48;y+=44) outline.holes.push(rounded(new THREE.Path(),6,y,4,18,2));
    const stub=makeSheet(outline,w,h,3,width,print(face),print(back),stock.paper);
    const angle=angles[i],dx=width*Math.cos(angle),dz=-width*Math.sin(angle);
    stub.rotation.y=angle;stub.position.set(x+dx/2,0,z+dz/2);strip.add(stub);x+=dx;z+=dz;
  });
  for(const stub of strip.children) {stub.position.x-=x/2;stub.position.z-=z/2;}
  strip.userData.ticketWidth=width;
  strip.rotation.z=.08;
  return strip;
}

export function awardModels(coin) {
  const root=new THREE.Group();
  root.add(coin);
  let displayed,feed,lastSerial;
  function show(form,art) {
    feed=null;
    if(displayed) {
      const resources=new Set();
      displayed.traverse(part=>{
        if(!part.isMesh) return;
        resources.add(part.geometry);
        const material=part.material;
        for(const texture of [material.map,material.metalnessMap,material.bumpMap,material.roughnessMap])if(texture)resources.add(texture);
        resources.add(material);
      });
      for(const resource of resources)resource.dispose();
      root.remove(displayed);displayed=null;
    }
    coin.visible=form==='coin';
    if(form!=='arcade') lastSerial=undefined;
    if(coin.visible) return;
    displayed={ticket,card:achievementCard,stamp,weekly:weeklyCard,passport,postcard,arcade:arcadeTickets}[form](art);
    root.add(displayed);
    if(form==='arcade') {
      const serial=art.arcadeStrip.at(-1)?.serial || 0;
      if(lastSerial!==undefined && serial>lastSerial) {
        const stub=displayed.children.at(-1);
        feed={stub,angle:stub.rotation.y,x:stub.position.x,z:stub.position.z,
          half:displayed.userData.ticketWidth/2,start:null};
      }
      lastSerial=serial;
    }
  }
  function animateFeed(time,reducedMotion) {
    if(displayed?.userData.animateAdmission){
      const more=displayed.userData.animateAdmission(time,reducedMotion);
      if(!more)delete displayed.userData.animateAdmission;
      return more;
    }
    if(!feed)return false;
    feed.start??=time;
    const {stub,angle,x,z,half,start}=feed;
    const remaining=reducedMotion?0:Math.max(0,1-(time-start)/360);
    // Unfold the new stub about the perforated seam, keeping its left edge attached.
    const fold=angle+remaining*remaining*1.10;
    stub.rotation.y=fold;
    stub.position.x=x+half*(Math.cos(fold)-Math.cos(angle));
    stub.position.z=z-half*(Math.sin(fold)-Math.sin(angle));
    if(!remaining) feed=null;
    return Boolean(feed);
  }
  return {root,show,animateFeed};
}
