// A shell is a cloud of burning stars expanding in three dimensions. Projecting
// the near and far sides gives each bloom an interior as well as an outer crown.
const tau = Math.PI * 2;
const cycleLength = 20;
const colors = [
  ['#a75b20', '#ffc474', '#fff0c2'], // champagne
  ['#a44454', '#ff89a5', '#ffe7ec'], // peony
  ['#535baf', '#9bb3ff', '#e8efff'], // blue pearl
  ['#5a8d9e', '#96e2ed', '#eaffff'], // sea glass
  ['#8f8884', '#e4ded2', '#fffff4'], // silver
  ['#a34c29', '#ff9857', '#ffe5a5'], // copper
];
const families = {
  brocade: {count:138, life:2.50, gravity:.114, drag:1.42, tail:.64},
  peony:   {count:106, life:1.75, gravity:.109, drag:1.96, tail:.28},
  willow:  {count:104, life:2.80, gravity:.159, drag:1.45, tail:.79},
  palm:    {count:62, life:2.08, gravity:.167, drag:1.54, tail:.58},
};
// Times give the display a few deliberately paired launches and quieter intervals.
// The first and last cues straddle the loop so the initial still has a lit sky.
const cues = [
  [.10, .34,.235,.172,'brocade',0,2], [.77,.56,.177,.103,'peony',1,4],
  [3.34,.44,.216,.136,'willow',0,4], [5.20,.22,.232,.083,'peony',2,0],
  [5.53,.55,.268,.110,'palm',5,0], [8.02,.37,.169,.100,'peony',3,4],
  [10.12,.52,.235,.143,'brocade',1,0], [12.48,.24,.218,.128,'palm',0,4],
  [14.18,.42,.267,.093,'peony',2,1], [14.56,.60,.16,.095,'peony',4,3],
  [16.85,.41,.184,.150,'willow',0,5], [18.83,.18,.253,.067,'peony',1,4],
];

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function createShell(cue,index) {
  const [at,x,y,radius,kind,outer,inner] = cue;
  const family = families[kind];
  const random = randomSource(3471 + index * 855);
  const stars = [];
  const spin = random() * tau;
  const smoke = Array.from({length:7}, () => ({
    x:random()-.5, y:random()-.5, width:.23 + .51*random(),
  }));
  const crownCount = Math.floor(family.count * .73);
  for (let i = 0; i < family.count; i++) {
    const crown = i < crownCount;
    const n = crown ? i : i - crownCount;
    const count = crown ? crownCount : family.count - crownCount;
    const z = 1 - 2 * (n + random()) / count;
    const projected = Math.sqrt(1 - z*z);
    let angle = n * 2.39996323 + spin + (random() - .5) * .22;
    // A palm sends clusters along a few thick fronds. Peonies and brocades fill a sphere.
    if (kind === 'palm' && crown) angle = .57 + spin + (i % 9) * tau / 9 + (random() - .5) * .155;
    const speed = (crown ? .72 + random() * .44 : .27 + random() * .41) * projected;
    const longLived = crown && (kind === 'willow' || (kind === 'brocade' && i % 4 !== 1));
    stars.push({
      vx: Math.cos(angle)*speed, vy: Math.sin(angle)*speed*.94 - .056,
      breeze: .012 + random() * .027, g: family.gravity * (.69 + .54 * random()),
      drag: family.drag * (.84 + random()*.35), delay: random() * .058,
      life: family.life * ((crown ? .77 : .56) + random()*.38),
      width: .44 + .85*random(), bright: .63 + .37*random(),
      tail: family.tail * (.50 + .92*random()), longLived,
      color: crown ? (random() < .095 ? 4 : outer) : inner,
      phase: random()*tau, frequency: 8 + random()*12,
    });
  }
  return {at,x,y,radius,stars,smoke,outer,launchX:.07*(random()-.5),phase:random()*tau,lifetime:family.life*1.18};
}
let shells;

let sprites;
function makeSprites(ctx) {
  const size = 64;
  const atlas = ctx.canvas.ownerDocument.createElement('canvas');
  atlas.width = size * colors.length;
  atlas.height = size*2;
  const ink = atlas.getContext('2d');
  colors.forEach(([low,mid,high],i) => {
    for (let row=0; row<2; row++) {
      const x=size*(i+.5),y=size*(row+.5);
      const glow=ink.createRadialGradient(x,y,0,x,y,size/2);
      if (row === 0) {
        glow.addColorStop(0,'#fffefa');
        glow.addColorStop(.15,high);
        glow.addColorStop(.30,mid+'e1');
        glow.addColorStop(.48,mid+'53');
        glow.addColorStop(.78,low+'0e');
      } else {
        glow.addColorStop(0,mid+'c0');
        glow.addColorStop(.26,mid+'7a');
        glow.addColorStop(.54,low+'37');
      }
      glow.addColorStop(1,low+'00');
      ink.fillStyle=glow;
      ink.fillRect(i*size,row*size,size,size);
    }
  });
  return atlas;
}

function glow(ctx,ink,x,y,diameter,amount,diffuse=false) {
  if (amount < .007) return;
  ctx.globalAlpha = Math.min(1,amount);
  ctx.drawImage(sprites,ink*64,diffuse?64:0,64,64,x-diameter/2,y-diameter/2,diameter,diameter);
}

function launch(ctx,shell,x,y,scale,rise,amount) {
  const length=.83;
  const phase=1+rise/length;
  const headX=x+scale*shell.launchX*5*(1-phase);
  const headY=y+scale*1.48*(1-phase)*(1-.42*phase);
  const tailPhase=Math.max(0,phase-.064);
  const tailX=x+scale*shell.launchX*5*(1-tailPhase);
  const tailY=y+scale*1.48*(1-tailPhase)*(1-.42*tailPhase);
  const fade=Math.min(1,phase*5)*Math.min(1,(1-phase)*18);
  ctx.strokeStyle='#ffc68b';
  ctx.globalAlpha=amount*fade*.78;
  ctx.lineWidth=.92;ctx.beginPath();ctx.moveTo(tailX,tailY);ctx.lineTo(headX,headY);ctx.stroke();
  glow(ctx,0,headX,headY,6,amount*fade);
  for(let n=1;n<=4;n++) {
    const p=phase-n*.031;
    if(p<=0)break;
    const offset=Math.sin(shell.phase+n*2)*.6;
    glow(ctx,0,x+scale*shell.launchX*5*(1-p)+offset,y+scale*1.48*(1-p)*(1-.42*p),2.7-n*.25,amount*fade*(1-n*.16));
  }
}

function burst(ctx,shell,cx,cy,radius,age,amount,pen) {
  // A little colored haze catches light near the ignition, then drifts and disappears.
  const bloom = Math.exp(-age*1.57);
  const expansion = 1-Math.exp(-age*1.65);
  for (const puff of shell.smoke) {
    const spread=radius*(.27+.72*expansion);
    glow(ctx,shell.outer,cx+spread*puff.x + age*radius*.034,cy+spread*puff.y-age*radius*.038,
      radius*puff.width*(.41+expansion),amount*bloom*.155,true);
  }
  if(age < .27) glow(ctx,shell.outer,cx,cy,(4+radius*.21)*(1-age/.32),amount*Math.exp(-age*14));
  for(const star of shell.stars) {
    const t=age-star.delay;
    if(t<=0 || t>=star.life) continue;
    const cooling=t/star.life;
    const fade=Math.min(1,(star.life-t)/.54)*Math.min(1,t/.066);
    const flicker=star.longLived && cooling>.45
      ? 1 - .51*Math.min(1,(cooling-.45)*3)*(.5+.5*Math.sin(star.phase+t*star.frequency)) : 1;
    const lit=amount*fade*flicker*star.bright;
    if(lit<.014) continue;
    const echo=Math.max(0,t-star.tail*Math.min(1,t*2.5));
    const middle=echo+(t-echo)*.54;
    const travel=1-Math.exp(-t*star.drag);
    const earlier=1-Math.exp(-echo*star.drag);
    const between=1-Math.exp(-middle*star.drag);
    const x=cx+radius*(star.vx*travel+star.breeze*t*t);
    const y=cy+radius*(star.vy*travel+star.g*t*t);
    const ex=cx+radius*(star.vx*earlier+star.breeze*echo*echo);
    const ey=cy+radius*(star.vy*earlier+star.g*echo*echo);
    const mx=cx+radius*(star.vx*between+star.breeze*middle*middle);
    const my=cy+radius*(star.vy*between+star.g*middle*middle);
    // Two exposures along the trajectory keep the head incandescent and the oldest
    // trail translucent. The midpoint form follows the gravity bend near the apex.
    const ink=colors[star.color];
    if (star.width>.95 && cooling<.87) {
      ctx.lineWidth=pen*star.width*2.8;
      ctx.globalAlpha=lit*.16;
      ctx.strokeStyle=ink[1];
      ctx.beginPath();ctx.moveTo(mx,my);ctx.lineTo(x,y);ctx.stroke();
    }
    ctx.lineWidth=pen*star.width;
    ctx.strokeStyle=ink[1];
    ctx.globalAlpha=lit*(star.longLived ? .51 : .38);
    ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(mx,my);ctx.stroke();
    ctx.strokeStyle=cooling>.61 && star.longLived ? ink[1] : ink[2];
    ctx.globalAlpha=lit*.93;
    ctx.beginPath();ctx.moveTo(mx,my);ctx.lineTo(x,y);ctx.stroke();
    glow(ctx,star.color,x,y,pen*(4.3+3.7*star.width)*(1-.17*cooling),lit);
    if(star.longLived) {
      // Glowing fragments survive in the trail at discrete emission times. Their
      // positions stay continuous frame to frame, unlike fresh per-frame noise.
      const gap=.099;
      const last=Math.floor((t+star.phase)/gap);
      for(let i=1;i<5;i++) {
        const when=(last-i)*gap-star.phase;
        if(when<=0 || when<echo)break;
        const dt=t-when, s=1-Math.exp(-when*star.drag);
        const toss=Math.sin((last-i)*18.2+star.phase)*dt*radius*.06;
        glow(ctx,star.color,cx+radius*(star.vx*s+star.breeze*when*when)+toss,
          cy+radius*(star.vy*s+star.g*when*when+dt*dt*.26),
          pen*(2.1+star.width)*(.98-dt*.42),lit*(1-dt*1.25)*.83);
      }
    }
  }
}

export function drawFireworkSky(ctx,width,height,timeSeconds,intensity) {
  if(intensity<=0 || width<=0 || height<=0) return;
  sprites ??= makeSprites(ctx);
  shells ??= cues.map(createShell);
  const unit=Math.min(height,width*1.37,1020);
  const pen=Math.max(.85,Math.min(1.48,unit/650));
  const exposure=Math.pow(intensity,.8);
  const cycle=Math.floor(timeSeconds/cycleLength);
  const position=timeSeconds-cycle*cycleLength;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  ctx.lineCap='round';
  for(const shell of shells) {
    let age=position-shell.at,pass=cycle;
    if(age>cycleLength/2) {age-=cycleLength;pass++;}
    else if(age< -cycleLength/2) {age+=cycleLength;pass--;}
    if(age<-.83 || age>shell.lifetime) continue;
    // Slightly reposition subsequent volleys while keeping the choreography repeatable.
    const wind=Math.sin(pass*2.3+shell.phase)-Math.sin(shell.phase);
    const x=width*(shell.x+wind*.034);
    const y=height*shell.y+wind*unit*.017;
    const radius=unit*shell.radius*(1+wind*.06);
    if(age<0) launch(ctx,shell,x,y,radius,age,exposure);
    else burst(ctx,shell,x,y,radius,age,exposure,pen);
  }
  ctx.restore();
}
