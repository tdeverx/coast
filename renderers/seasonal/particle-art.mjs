// All shapes are painted at selection time and shared by every airborne and settled instance.
const sprites = new Map();
const tau = Math.PI * 2, cacheSize = 320;
const path = (ink, d, fill, line, thickness = .65) => {
  const p = new Path2D(d);
  if (fill) { ink.fillStyle = fill; ink.fill(p); }
  if (line) { ink.strokeStyle = line; ink.lineWidth = thickness; ink.stroke(p); }
};
function oval(ink, x, y, rx, ry, angle, color) {
  ink.beginPath(); ink.ellipse(x,y,rx,ry,angle,0,tau); ink.fillStyle=color; ink.fill();
}
const fold = 'rgba(255,255,245,.55)', shadow = 'rgba(40,22,34,.36)';
function paper(ink, d, color, crease) {
  path(ink,d,color,shadow,.6);
  ink.save(); ink.clip(new Path2D(d));
  const tint=ink.createLinearGradient(-9,-8,9,9);
  tint.addColorStop(0,'#ffffff73'); tint.addColorStop(.42,'#ffffff00');
  tint.addColorStop(.51,'#241a270e'); tint.addColorStop(1,'#271e3743');
  ink.fillStyle=tint; ink.fillRect(-15,-15,30,30);
  if(crease) path(ink,crease,null,fold,.65);
  ink.restore();
}
function petals(ink, n, color, length) {
  for(let i=0;i<n;i++) {
    const a=i*tau/n;
    oval(ink,Math.cos(a)*length*.51,Math.sin(a)*length*.51,length*.58,length*.32,a,color);
  }
}
const artists={
  maple(ink,color,v) {
    ink.rotate((v-1)*.12);
    paper(ink,'M-11 5Q-6 3 -3 -2Q3 -10 12 -9Q15 -3 7 2Q2 5 -7 6Z',color,
      'M-7 5Q0 1 10 -7M-1 2L8 -3M-4 4L5 2');
    path(ink,'M-7 5Q1 -.5 11 -7 M-1 1L5 -5 M2 0L8 -5',null,'#f3d6a58f',.43);
    oval(ink,-9,5,3.4,2.6,-.2,'#665134'); oval(ink,-10,4.4,1.4,.72,-.3,'#d3bd82');
  },
  needles(ink,color,v) {
    for(let i=0;i<3;i++) {
      const a=(i-1)*(.16+v*.085)-.08*v;
      ink.save();ink.rotate(a);
      path(ink,'M-12 1Q-2 -1 12 -4Q5 -1 -12 1Z',color);
      path(ink,'M-11 1Q0 -.6 10 -3',null,i===0?'#c2cb87':'#899768',.46);ink.restore();
    }
    oval(ink,-10.5,1,1.8,.8,0,'#8a7152');path(ink,'M-9 .8L4 -1.6',null,'#dae9a2aa',.54);
  },
  flowers(ink,color,v) {
    ink.rotate(v*.9);
    for(let i=0;i<7+v;i++){
      ink.save();ink.rotate(i*tau/(7+v)+Math.sin(i*2.3+v)*.12);
      ink.scale(.78+.14*Math.sin(i*1.9),.92+.18*Math.cos(i*1.7+v));
      const petal='M.3 1.8Q-1.45 -1.2 -2.8 -4.3Q-4.8 -8 -3.6 -9.4Q-2.9 -10.8 -1.2 -9.6Q.7 -12.1 2.75 -9.6Q5 -6.1 2.5 -2Z';
      path(ink,petal,color,'#a974714d',.45);
      ink.clip(new Path2D(petal));
      const shade=ink.createLinearGradient(-3,-8,1.65,-1);
      shade.addColorStop(0,'#fff8ce89');shade.addColorStop(.42,'#fff6e400');shade.addColorStop(1,'#7b454c87');
      ink.fillStyle=shade;ink.fillRect(-6,-13,13,16);
      path(ink,'M0 -1Q-.8 -4.3 .2 -7.7',null,'#fff9d858',.55);
      ink.restore();
    }
    oval(ink,0,.5,3.15,2.65,0,'#956346');oval(ink,0,-.15,2.85,2.45,0,'#e3aa55');
    for(const [x,y] of [[-1.5,-.7],[.2,-1.5],[1.3,.15],[-.2,.65],[-1.4,1]]) oval(ink,x,y,.52,.45,0,'#ffe8a0');
  },
  streamers(ink,color,v) {
    ink.rotate((v-1)*.13);
    // Alternating front and back of a spiral ribbon remain visible when it comes to rest.
    for (const [d,dim] of [
      ['M-13 -4Q-10 -8 -7 -4L-5 2Q-3 5 -2 1L0 0Q-2 10 -7 5L-10 -1Q-11 -4 -13 -1Z',true],
      ['M-7 -4Q-4 -9 -1 -5Q1 -3 3 3Q4 6 6 3L7 3Q5 9 2 7Q0 6 -3 -1Q-5 -5 -6 -1Z',false],
      ['M2 1Q5 -6 8 -5Q11 -4 13 1L11 4Q8 -4 5 0L3 4Z',true]]) {
      path(ink,d,color);
      if(dim)path(ink,d,'rgba(51,25,47,.24)');
    }
    path(ink,'M-6 -4Q-3 -7 -1 -4M4 0Q6 -4 8 -4',null,fold,.8);
  },
  stars(ink,color,v) {
    const count=v===1?4:v===2?6:5;
    let d='';
    for(let i=0;i<count*2;i++) {
      const a=-Math.PI/2+i*Math.PI/count,r=i%2?4.3:10;
      d+=(i?'L':'M')+(r*Math.cos(a))+' '+(r*Math.sin(a))+' ';
    }
    paper(ink,d+'Z',color);
    for(let i=0;i<count;i++){
      const a=-Math.PI/2+i*tau/count;
      const b=a+Math.PI/count;
      const facet='M.6 -.55L'+10*Math.cos(a)+' '+10*Math.sin(a)+'L'+4.3*Math.cos(b)+' '+4.3*Math.sin(b)+'Z';
      const sheen=ink.createLinearGradient(10*Math.cos(a),10*Math.sin(a),0,0);
      sheen.addColorStop(0,i%2?'#51425138':'#fffbdfb3');
      sheen.addColorStop(.55,i%2?'#69516c64':'#fff8df64');
      sheen.addColorStop(1,i%2?'#55465f13':'#fffce6df');
      path(ink,facet,sheen);
    }
    path(ink,d+'Z',null,'#fff5ca96',.46);
  },
  hearts(ink,color,v) {
    ink.scale(1-v*.035,.9+v*.07);ink.rotate((v-1)*.085);
    paper(ink,'M0 9Q-12 1 -11 -5Q-10 -12 -4 -10Q-1 -9 0 -6Q5 -12 9 -9Q15 -5 8 2Z',color,'M0 7L0 -6');
  },
  flowerpaper(ink,color,v) {
    const n=5+v;ink.rotate(v*.38);petals(ink,n,color,8.6);
    ink.save();ink.globalCompositeOperation='source-atop';
    const crease=ink.createLinearGradient(-5,-5,5,5);
    crease.addColorStop(0,'#fffee665');crease.addColorStop(.48,'#fffee610');crease.addColorStop(.50,'#633f5e50');crease.addColorStop(1,'#392e4114');
    ink.fillStyle=crease;ink.fillRect(-13,-13,26,26);ink.restore();
    ink.save();ink.globalCompositeOperation='destination-out';oval(ink,0,0,1.7,1.7,0,'#000');ink.restore();
    path(ink,'M-1.5 .5Q-1 2.4 .9 1.5',null,'#fff6dc8c',.64);
  },
  tickets(ink,color,v) {
    paper(ink,'M-12 -7L12 -7L12 -3Q8 0 12 3L12 7L-12 7L-12 3Q-8 0 -12 -3Z',color);
    path(ink,'M-7 -4L3 -4L3 4L-7 4Z',null,shadow,.75);
    ink.strokeStyle=shadow; ink.lineWidth=.8;ink.setLineDash([1.1,.9]);
    ink.beginPath();ink.moveTo(5,-6);ink.lineTo(5,6);ink.stroke();ink.setLineDash([]);
    if(v===0) path(ink,'M-4 1L0 1M-4 -1L1 -1',null,'#775d40',.8);
    else if(v===1) path(ink,'M-2 -3L-.8 -.9L1.3 -.8L-.4 .4L.2 2.2L-2 1.3L-3.7 2.2L-3.2 .2L-4.6 -.8L-2.8 -.8Z','#795959');
    else {oval(ink,-2.1,0,2.7,2.45,0,'#ad765a');oval(ink,-2.1,0,1.3,1.2,0,'#eac096');}
  },
  pixels(ink,color,v) {
    ink.fillStyle=color;
    const layouts=[[[0,-5],[-5,0],[0,0],[5,0],[0,5]],[[-5,-5],[0,-5],[0,0],[5,0]],[[-5,-5],[0,-5],[-5,0],[0,0]]];
    for(const [x,y] of layouts[v]) ink.fillRect(x-1,y-1,4.6,4.6);
    ink.fillStyle=fold;ink.fillRect(-1,-6,3.4,1.25);
    ink.fillStyle='#542d6759';ink.fillRect(-1,1.6,4.6,1.7);
  },
  foam(ink,color,v) {
    ink.rotate((v-1)*.22);
    const raft=new Path2D('M-12.4 .9Q-10.8 -2 -8.5 -.6Q-8.7 -4.7 -5.2 -4.5Q-3.9 -6.2 -1.3 -4.8Q2.3 -7.1 3.4 -4.3Q7 -6.2 8 -2Q11.9 -3.1 12 -.6Q13 1.6 9.1 2.4Q7.7 5.2 3.7 3.5Q.8 6.4 -2.1 4Q-4.5 5.6 -6.2 3.4Q-10.2 3.8 -12.4 .9Z');
    for(const [x,y,rx,ry] of [[-6,-1.5,1.9,1.4],[-1.7,.8,2.65,1.9],[2,-3,1.1,.7],[5,-.3,2.15,1.7],[9,.1,.9,.65]]){
      raft.moveTo(x+rx,y);raft.ellipse(x,y,rx,ry,-.13,0,tau);
    }
    ink.save();ink.globalAlpha=.58;ink.fillStyle=color;ink.fill(raft,'evenodd');ink.restore();
    ink.save();ink.clip(raft,'evenodd');
    const crest=ink.createLinearGradient(0,-5,1.4,4.4);
    crest.addColorStop(0,'#f4fff9a9');crest.addColorStop(.52,'#e1f7f52b');crest.addColorStop(1,'#799d9d18');
    ink.fillStyle=crest;ink.fillRect(-14,-7,28,14);ink.restore();
    path(ink,'M-9.25 -.8Q-8.9 -3.35 -6.1 -3.35M-3.85 .4Q-3.4 -1.45 -.65 -1.05M3.1 -.9Q4.6 -2.8 6.05 -1.68',null,'#f3fffad9',.72);
    path(ink,'M-4.1 2.3Q-2.5 3.8 -.75 2.85M6.4 .7Q6.9 .05 7 -.5',null,'#f2fff780',.49);
    for(const [x,y,r] of [[-12,2.3,.76],[-9,4,.58],[10.2,-3.7,.9],[12.3,-2,.54]])oval(ink,x,y,r,r*.82,-.2,color);
  },
  bubbles(ink,color,v) {
    ink.rotate((v-1)*.21);
    const g=ink.createRadialGradient(0,0,5,-1,-1,12);
    g.addColorStop(0,'#c0dbff02');g.addColorStop(.60,'#b4dfff05');g.addColorStop(.81,'#a2dcff17');g.addColorStop(1,'#ccedff70');
    oval(ink,0,0,10.5,10.5,0,g);
    for(const [a,b,col] of [[3.45,4.95,'#e3f9ffc9'],[.3,1.85,'#efa6d4c2'],[1.95,2.8,'#8ae2d9a1']]) {
      ink.beginPath();ink.arc(0,0,10.2,a,b);ink.strokeStyle=col;ink.lineWidth=.8;ink.stroke();
    }
    oval(ink,-3.9,-6.7,2.3,.95,-.4,'#f4fdffec');
    oval(ink,-6.3,-4.9,.84,.46,-.6,'#fff');
  },
  butterflies(ink,color,v) {
    for(const mirror of [-1,1]) {
      ink.save();ink.scale(mirror,1);
      paper(ink,'M0 0Q1 -6 8 -11Q13 -13 11 -5Q10 -1 5 1Q11 0 8 6Q5 11 2 6Z',color,
        'M1 1Q5 -5 9 -8M1 1L7 -4M1 1L6 5');
      path(ink,'M2 -2Q5 -5.5 10 -9.3 M2 3L6 6',null,'#452a4b80',.64);
      path(ink,'M8 -10.7Q12.9 -13 11.15 -5.4Q9.5 -4.1 8.2 -3.2Q10.8 -7.6 8 -10.7Z','#523e56b3');
      oval(ink,10.2,-8.4,.8,1.16,.25,'#fff3cd');oval(ink,10,-6.4,.47,.65,.45,'#fff3cd');
      oval(ink,7.65,-5.7,1.15,1.55,.45,v===1?'#f3cc86':'#6d566e');
      oval(ink,5.5,4.8,.9,.8,0,'#efe4c4');
      ink.restore();
    }
    oval(ink,0,.2,1.05,5,0,'#42393b');path(ink,'M0 -4L-2 -7M0 -4L2 -7',null,'#69584e',.6);
  },
  moths(ink,color,v) {
    ink.rotate((v-1)*.15);ink.scale(1,.86+v*.085);
    for(const mirror of [-1,1]) {
      ink.save();ink.scale(mirror,1);
      path(ink,'M.4 -.5Q5 -2.5 7 -.3Q8.7 3.8 5.9 6.4Q4.8 6.2 4.5 7.3Q1.4 7.2 .2 2Z',color,'#796d645e',.6);
      const wing='M0 -2Q4.7 -6.7 11.5 -9.1Q10.9 -5.8 11.9 -2.6Q10.3 -1.8 10.5 -.6Q8.7 -.2 8.1 1.4Q6.5 1.3 5.9 2.8Q2.9 3.8 .4 2Z';
      paper(ink,wing,color,'M1 1.1Q5 -2 9.5 -6.8');
      ink.clip(new Path2D(wing));
      path(ink,'M1 -5Q5.2 -3.1 7 -5.7Q8.5 -5 11 -8.2 M1 -.2Q4.1 1.2 5.4 -1.2Q7.3 -.7 8.3 -3.4Q10 -3.5 11.3 -6.1',null,'#7b694fb5',1.15);
      oval(ink,6.6,-3.1,1.10,.68,-.5,'#f7ead0');
      for(const [x,y] of [[2,-1.5],[3.9,-3.3],[7,-.45],[8.9,-4.8],[9.8,-1.8]])oval(ink,x,y,.32,.23,-.2,'#6f604d');
      ink.restore();
    }
    oval(ink,0,.6,1.7,4.5,0,'#998772');oval(ink,-.15,-2.1,1.65,1.8,0,'#d4c3a5');
    path(ink,'M-.6 -3.4Q-1.3 -5.5 -3.2 -6.1 M.6 -3.4Q1.3 -5.5 3.2 -6.1',null,'#c5b89a',.64);
  },
  dust(ink,color,v) {
    ink.scale(1,.7+v*.12);
    const glow=ink.createRadialGradient(0,0,0,0,0,8);
    glow.addColorStop(0,color);glow.addColorStop(.42,'#efdabd80');glow.addColorStop(1,'#efdabd00');
    oval(ink,0,0,8,8,0,glow);
  },
  pollen(ink,color,v) {
    ink.rotate(v*.76);
    for(const [x,y,r] of [[-1.7,-.9,2.7],[2.8,1.2,1.55],[-3,3,1.08],[.45,3.6,.68],[4.8,-.8,.67]]) {
      oval(ink,x,y,r,r*.9,-.32,color);
      const shade=ink.createRadialGradient(x-r*.39,y-r*.48,.05,x,y,r);
      shade.addColorStop(0,'#fff0b3c4');shade.addColorStop(.44,'#ffe6a405');shade.addColorStop(1,'#b574396c');
      oval(ink,x,y,r,r*.9,-.32,shade);
      if(r>2)for(let k=0;k<7;k++){const a=k*tau/7;oval(ink,x+Math.cos(a)*r*.89,y+Math.sin(a)*r*.8,.47,.37,a,color);}
    }
  },
  diamond(ink,color,v) {
    const r=7.5+v*1.25;ink.rotate((v-1)*.23);
    if(v===2)path(ink,'M-4 -4L0 -1L4 -4L1 .2L4 4L0 1L-4 4L-1 0Z','#e4f6ff8b');
    path(ink,`M0 ${-r}L1.3 -1.8L${r*.67} 0L1.3 1.5L0 ${r}L-1.2 1.6L${-r*.67} 0L-1.2 -1.6Z`,color);
    oval(ink,0,0,2.7,2.7,0,'#fff');
  },
};
export function catalogSprite(kind,variant,color){
  const key=kind+'|'+variant+'|'+color;
  if(sprites.has(key))return sprites.get(key);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ink=canvas.getContext('2d');ink.setTransform(2,0,0,2,32,32);ink.lineJoin='round';ink.lineCap='round';
  artists[kind](ink,color,variant);
  if(sprites.size>=cacheSize)sprites.delete(sprites.keys().next().value);
  sprites.set(key,canvas);
  return canvas;
}
