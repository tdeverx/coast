// Size, exposure and colour vary by weather. Motion blur stretches the near streaks.
export const patterns = {
  drizzle: {
    density: 110,
    speed: 238,
    slant: -0.07,
    length: 4.3,
    opacity: 0.79,
    colors: ['#adc0ca', '#c6d3da', '#dce8eb'],
  },
  rain: {
    density: 146,
    speed: 485,
    slant: -0.15,
    length: 14,
    opacity: 1,
    colors: ['#a5bdcd', '#d0dee7', '#e6f3fb'],
  },
  shower: {
    density: 215,
    speed: 692,
    slant: -0.23,
    length: 24,
    opacity: 1.1,
    colors: ['#9cb4ca', '#bed6e4', '#e4f3fa'],
  },
  hail: { density: 77, speed: 470, slant: -0.055, length: 6, opacity: 1 },
  graupel: { density: 98, speed: 251, slant: -0.095, length: 3, opacity: 0.94 },
  freezing: {
    density: 119,
    speed: 241,
    slant: -0.095,
    length: 3.5,
    opacity: 0.93,
    colors: ['#a7bfd4', '#c2deed', '#e7f9ff'],
  },
  spray: {
    density: 160,
    speed: 115,
    slant: -1.08,
    length: 3.2,
    opacity: 0.76,
    colors: ['#a1bfc5', '#bcdbdb', '#d6f3ee'],
  },
  passing: {
    density: 195,
    speed: 515,
    slant: -0.19,
    length: 14,
    opacity: 0.94,
    colors: ['#b3bfca', '#d3dde5', '#e9eff5'],
  },
  sleet: {
    density: 136,
    speed: 352,
    slant: -0.12,
    length: 8,
    opacity: 0.91,
    colors: ['#a6bbcb', '#c0d8e8', '#e3f0f6'],
  },
};

// Tiny prelit sprites keep individual pellets legible against light and dark artwork.
const iceSprites = new Map();
export function iceSprite(material, variant) {
  const key = material + variant;
  if (iceSprites.has(key)) return iceSprites.get(key);
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 32;
  const ink = sprite.getContext('2d');
  ink.translate(16, 16);
  ink.rotate((variant - 1) * 0.62);
  const soft = material !== 'hail';
  const light = ink.createRadialGradient(-3, -4, 0.5, 0, 0, soft ? 13 : 10);
  light.addColorStop(0, '#fff');
  light.addColorStop(0.37, '#e4edf4');
  light.addColorStop(0.7, soft ? '#c5d7e7af' : '#afc8d9');
  light.addColorStop(1, soft ? '#a4c0cd00' : '#647a8bb8');
  ink.fillStyle = light;
  ink.beginPath();
  if (material === 'graupel') {
    // Rimed snow pellets are opaque aggregates with a chalky, uneven silhouette.
    for (let i=0;i<14;i++) {
      const a=i*Math.PI/7, r=9.8+1.45*Math.sin(a*5+variant)+.63*Math.cos(a*3);
      const x=Math.cos(a)*r, y=Math.sin(a)*r*.88;
      if (i) ink.lineTo(x,y); else ink.moveTo(x,y);
    }
    ink.closePath();
  } else if (soft) ink.arc(0, 0, 13, 0, Math.PI * 2);
  else {
    ink.moveTo(-7, -6);
    ink.quadraticCurveTo(-1, -12, 6, -8);
    ink.quadraticCurveTo(12, -4, 9, 3);
    ink.quadraticCurveTo(7, 11, 0, 10);
    ink.quadraticCurveTo(-11, 9, -10, 0);
    ink.closePath();
  }
  ink.fill();
  if (material === 'hail') {
    // A hard pellet has glassy facets and a sharp rim; sleet is translucent and soft.
    ink.beginPath();
    ink.moveTo(-7, -5);
    ink.lineTo(-1, -9);
    ink.lineTo(5, -4);
    ink.lineTo(-1, 0);
    ink.closePath();
    ink.fillStyle = '#fff9';
    ink.fill();
    ink.beginPath();
    ink.moveTo(-1, 0);
    ink.lineTo(5, -4);
    ink.lineTo(8, 1);
    ink.lineTo(2, 5);
    ink.closePath();
    ink.fillStyle = '#6d98aa65';
    ink.fill();
    ink.beginPath();
    ink.moveTo(-8, -3);
    ink.lineTo(-7, -6);
    ink.lineTo(-1, -9);
    ink.strokeStyle = '#f2fbffdc';
    ink.lineWidth = 1.1;
    ink.stroke();
  }
  if (material === 'graupel') {
    for (const [x, y, r] of [
      [-4, -3, 2.1],
      [2, -5, 1.5],
      [4, 2, 1.7],
      [-3, 4, 1.3],
    ]) {
      ink.beginPath();
      ink.arc(x, y, r, 0, Math.PI * 2);
      ink.fillStyle = '#fffcf2a9';
      ink.fill();
    }
  }
  iceSprites.set(key, sprite);
  return sprite;
}

// Wind catches a spray droplet in a little fan of smaller beads. A shared bitmap
// keeps those wisps distinct from drizzle without simulating each satellite.
const sprayFans = [];
export function spraySprite(variant) {
  if (sprayFans[variant]) return sprayFans[variant];
  const tile = document.createElement('canvas');
  tile.width = 34;
  tile.height = 18;
  const ink = tile.getContext('2d');
  // The droplets stay crisp at the leading edge and disperse across the wake.
  const drift=variant%2 ? 1 : -1;
  for(let i=0;i<23;i++) {
    const travel=((i*17+variant*7)%29)/29;
    const wobble=Math.sin(i*14.63+variant*3.04);
    const x=2+28*travel, y=13-7.6*travel+drift*wobble*(.43+travel*4.7);
    const r=(.38+.69*(1-travel))*(.70+.32*Math.cos(i*2.3));
    ink.fillStyle=i%5 ? '#c5e8ed' : '#f2fff4';
    ink.globalAlpha=(.38+.49*(1-travel))*(.70+.29*wobble);
    ink.beginPath();ink.ellipse(x,y,r*(1.05+travel*.6),r*.75,-.29,0,Math.PI*2);ink.fill();
  }
  return (sprayFans[variant]=tile);
}

// Close falling flakes are little clusters seen at different angles. Keep soft
// far-field flakes in the existing depth-of-field sprites.
const closeFlakes=[];
export function snowAggregate(variant) {
  if(closeFlakes[variant])return closeFlakes[variant];
  const tile=document.createElement('canvas');
  tile.width=tile.height=48;
  const ink=tile.getContext('2d');
  ink.translate(24,24);
  for (let n=0;n<4;n++) {
    const phase=variant*1.73+n*2.4;
    const radius=(n?5.6:9.7)+Math.sin(phase)*1.4;
    ink.save();
    if(n)ink.translate(Math.cos(phase)*7,Math.sin(phase)*6);
    ink.rotate(phase);ink.scale(1,.67+.17*Math.cos(phase));
    ink.lineCap='round';
    for(let arm=0;arm<6;arm++) {
      ink.rotate(Math.PI/3);
      const reach=radius*(.82+.18*Math.cos(phase+arm*.9));
      ink.beginPath();ink.moveTo(0,0);ink.lineTo(0,-reach);
      ink.moveTo(-reach*.26,-reach*.77);ink.lineTo(0,-reach*.46);ink.lineTo(reach*.24,-reach*.74);
      ink.strokeStyle=n%2?'#dbe9f3bf':'#fbffffe5';ink.lineWidth=n?2.3:1.75;ink.stroke();
    }
    ink.restore();
  }
  return (closeFlakes[variant]=tile);
}

// A few drops near the lens resolve into a soft exposure with a clear, bright leading rim.
let streak;
export function nearRainSprite() {
  if (streak) return streak;
  const tile=document.createElement('canvas');
  tile.width=22;tile.height=80;
  const ink=tile.getContext('2d');
  const wash=ink.createLinearGradient(0,2,0,78);
  wash.addColorStop(0,'#c3e6fa00');wash.addColorStop(.44,'#c5d7e959');
  wash.addColorStop(.84,'#c2d9eab5');wash.addColorStop(1,'#6497b248');
  ink.beginPath();ink.moveTo(11,1);
  ink.bezierCurveTo(11,14,16.6,56,16.3,72);ink.quadraticCurveTo(14.3,81,8.9,73);
  ink.bezierCurveTo(6.8,68,10,22,11,1);ink.fillStyle=wash;ink.fill();
  const rim=ink.createLinearGradient(0,14,0,76);
  rim.addColorStop(0,'#e9f6ff00');rim.addColorStop(.52,'#ecfaff61');rim.addColorStop(.94,'#ffffffe8');rim.addColorStop(1,'#c2dce9bb');
  ink.lineWidth=2.9;ink.lineCap='round';ink.strokeStyle=rim;
  ink.beginPath();ink.moveTo(11.1,15);ink.quadraticCurveTo(11.7,40,14,69);ink.quadraticCurveTo(14.4,74,12,75.5);ink.stroke();
  return (streak=tile);
}
