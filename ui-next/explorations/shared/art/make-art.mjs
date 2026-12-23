// Draws the made-up artwork for the explorations. Nothing here is a real title.
// Run with Playwright's Chromium: NODE_PATH=$(npm root -g) node make-art.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(process.env.NODE_PATH ? process.env.NODE_PATH + '/' : import.meta.url)('playwright');

const names = ['saltglass','night-ferry','amber-route','understory','parallax-motel','kestrel-station','hollow-tide','emberline','paper-astronomers','glasshouse-nine','low-sun','winterkeep'];
// Portrait crops look at the interesting part of the scene.
const pans = { saltglass: .16, 'night-ferry': -.12, 'parallax-motel': -.26, 'kestrel-station': .04, 'low-sun': .2, winterkeep: -.14, 'amber-route': .03 };
const shader = `precision highp float;uniform vec2 R;uniform int S;uniform float X;
#define T(a,b,x) smoothstep(a,b,x)
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float f(vec2 p){float v=0.,a=.5;for(int i=0;i<7;i++){v+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
float ridge(float x,float s,float r){float v=0.,a=.5;for(int i=0;i<7;i++){v+=a*(1.-abs(2.*n(vec2(x,s))-1.));x*=2.05;s+=3.1;a*=r;}return v;}
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float stars(vec2 p,float d){vec2 g=p*90.,i=floor(g);float r=h(i);vec2 o=fract(g)-.5-(vec2(h(i+3.),h(i+7.))-.5)*.6;return step(1.-d,r)*T(.16*h(i+9.)+.05,0.,length(o));}
vec3 sky(vec3 a,vec3 b,vec3 c,float y){return mix(mix(a,b,T(0.,.45,y)),c,T(.4,1.,y));}
void main(){vec2 u=gl_FragCoord.xy/R.y;float A=R.x/R.y;vec2 p=vec2(u.x-A*.5+X,u.y);vec3 c=vec3(0);float y=p.y;
if(S==0){ // sea, cliff, lighthouse
 c=sky(vec3(1.,.56,.47),vec3(.72,.33,.5),vec3(.09,.12,.33),(y-.38)/.62);
 float cl=f(vec2(p.x*2.2+4.,y*7.));c+=T(.45,.8,cl)*vec3(.55,.2,.2)*T(1.,.42,y);
 vec2 s=p-vec2(-.18,.47);c+=vec3(1.,.72,.45)*(.06/(length(s)+.03));
 if(y<.4){vec2 w=vec2(p.x*(1.+(.4-y)*0.),(.4-y));float d=f(vec2(p.x*7./(w.y*5.+.25),w.y*60./(w.y*5.+.3)));vec3 m=mix(vec3(.5,.3,.42),vec3(.02,.16,.26),T(0.,.3,w.y));m+=vec3(1.,.62,.42)*T(.52,.78,d)*exp(-abs(p.x+.18)*(5.-w.y*7.))*1.2;m+=T(.6,.85,d)*vec3(.1,.35,.4)*.5;c=m;}
 float k=.37+.36*T(.16,.52,p.x+.05*f(vec2(y*9.,2.)))+.03*f(vec2(p.x*9.,1.));float base=T(.12,.3,p.x-.12*(.4-y)+.06*f(p*8.));if(y<k&&base>.3&&y>.3-.2*p.x){float t=f(vec2(p.x*8.,y*16.));c=mix(vec3(.05,.05,.12),vec3(.36,.17,.24),t*t*1.4*T(.8,.2,p.x));}
 float hx=.47;vec2 l=p-vec2(hx,.735);float w=.021-.05*l.y*.2;if(abs(l.x)<w&&l.y>-.06&&l.y<.14)c=mix(vec3(.75,.5,.5),vec3(.12,.1,.2),T(-w,w,l.x));if(abs(l.x)<.028&&abs(l.y-.145)<.006)c=vec3(.08);if(abs(l.x)<.013&&l.y>.15&&l.y<.18)c=vec3(1.,.93,.7);
 vec2 b=p-vec2(hx,.9);float an=abs(b.y+.12*b.x+.0);c+=vec3(1.,.8,.55)*.5*T(.0,-.05,b.x)*exp(-an*an/(.0004+.012*b.x*b.x))*exp(b.x*1.2);c+=vec3(1.,.8,.5)*.006/(length(b)+.004);
}else if(S==1){ // ferry at night
 c=sky(vec3(.1,.3,.42),vec3(.03,.1,.22),vec3(.01,.02,.07),(y-.42)/.58);c+=stars(p,.05)*T(.5,.8,y);vec2 m=p-vec2(.3,.76);c=mix(c,vec3(.93,.96,.9)-.25*f(m*22.),T(.077,.072,length(m)));c+=vec3(.4,.6,.62)*.022/(length(m)+.03);
 float r=.44+.09*ridge(p.x*1.3+2.,1.,.5)*T(.05,-.9,p.x);if(y<r)c=mix(vec3(.02,.05,.09),vec3(.06,.18,.25),T(.3,.55,y));
 vec2 q=p-vec2(-.2,.44);float hull=max(box(q-vec2(0,0.),vec2(.27-.12*q.y,.03)),-(q.y+.03));float dk=box(q-vec2(-.01,.055),vec2(.2,.026)),dj=box(q-vec2(-.03,.1),vec2(.14,.018)),fu=box(q-vec2(-.08,.145),vec2(.022,.03));
 if(hull<0.)c=vec3(.12,.1,.12);if(min(dk,min(dj,fu))<0.)c=vec3(.16,.15,.18);vec2 g=vec2(fract(q.x*34.)-.5,0.);if((dk<-.006&&abs(q.y-.055)<.011||dj<-.005&&abs(q.y-.1)<.008)&&abs(g.x)<.33)c=vec3(1.,.76,.36);if(fu<0.&&q.y>.15)c=vec3(.8,.2,.16);
 c+=vec3(1.,.55,.2)*.05/(length(q*vec2(.6,2.)-vec2(0,.12))+.1)*.5;
 if(y<.42){float w=.42-y;float d=f(vec2(p.x*9./(w*5.+.3),w*70./(w*5.+.35)));c=mix(vec3(.04,.14,.22),vec3(.0,.02,.06),T(0.,.38,w));c+=vec3(1.,.6,.22)*T(.42,.75,d)*T(.29,.1,abs(p.x+.2))*exp(-w*4.)*1.2;c+=vec3(.7,.9,.85)*T(.52,.75,d)*exp(-abs(p.x-.3)*11.)*.9;}
}else if(S==2){ // dunes
 c=sky(vec3(1.,.72,.3),vec3(.97,.45,.2),vec3(.42,.12,.2),(y-.3)/.7);vec2 s=p-vec2(.12,.6);c=mix(c,vec3(1.,.93,.72),T(.2,.197,length(s)));c+=vec3(1.,.5,.15)*.08/(length(s)+.1);c-=.1*T(.4,.7,f(vec2(p.x*1.5,y*14.)))*T(.35,.6,y);
 for(int i=0;i<5;i++){float a=float(i);float e=.45-.085*a+.07*sin(p.x*(2.6-.2*a)+a*2.1)+.03*sin(p.x*5.+a);float d=e-y;if(d>0.){float sl=cos(p.x*(2.6-.2*a)+a*2.1);float rp=sin((d*160.+f(p*7.)*13.)/(1.+a*.3));c=mix(vec3(.96,.5,.2),vec3(.42,.1,.12),T(-.5,.7,sl)*.8+a*.05);c+=.035*rp*T(.0,.05,d);c+=vec3(.5,.3,.1)*exp(-d*70.)*.5;c*=1.-a*.09;}}
 vec2 q=p-vec2(-.33,.335);for(int i=0;i<3;i++){vec2 k=q-vec2(float(i)*.045,.004*float(i));if(length((k-vec2(0,.021))*vec2(1.,.8))<.0105||box(k,vec2(.0025,.014))<0.)c=vec3(.16,.04,.07);}
}else if(S==3){ // forest
 c=mix(vec3(.06,.2,.14),vec3(.8,.95,.6),exp(-length((p-vec2(.08,.75))*vec2(1.3,1.))*2.6));
 for(int i=0;i<6;i++){float a=float(i);float sc=11.-a*1.6;float x=p.x*sc+a*7.3+.18*f(vec2(y*3.,a));float id=floor(x);float w=.09+.12*h(vec2(id,a));float d=abs(fract(x)-.5-(h(vec2(id,a+4.))-.5)*.5);vec3 fog=mix(vec3(.42,.62,.4),vec3(.015,.05,.045),a/5.);if(d<w&&h(vec2(id,a+9.))>.25){float bk=f(vec2(x*7.,y*14.));c=mix(fog*(.75+.5*bk),fog*1.7,T(w*.6,w,d)*.4);}c=mix(c,vec3(.45,.66,.4),.13*(1.-a/6.)*T(.6,.0,y));
 float g=.05+.05*a*.0+.12*(5.-a)*.35+.1*f(vec2(p.x*(4.+a)+a*3.,a));if(y<g)c=mix(fog,fog*.35,f(p*(20.+a*5.)));}
 for(int i=0;i<5;i++){float a=float(i);float d=(p.x-.08)*.86+(y-.95)*(.22+.16*a)*(a<2.?-1.:1.)*.8;c+=vec3(.9,1.,.55)*.13*exp(-d*d*900./(1.+4.*(1.-y)))*T(.05,.8,y);}
 c+=vec3(.9,1.,.6)*stars(p*.45+3.,.05)*.9*T(.7,.2,y);
}else if(S==4){ // motel
 c=sky(vec3(.42,.1,.45),vec3(.12,.05,.3),vec3(.02,.02,.09),(y-.25)/.75);c+=stars(p,.07)*T(.4,.8,y);float r=.27+.1*ridge(p.x*1.1+7.,2.,.5);if(y<r)c=vec3(.05,.03,.12);
 vec2 q=p-vec2(.22,.3);if(box(q,vec2(.46,.055))<0.){c=vec3(.13,.07,.17);float dx=abs(fract(q.x*8.)-.5);if(abs(q.y+.012)<.036&&dx<.13)c=vec3(.03,.35,.4);if(abs(q.y)<.025&&dx>.24&&dx<.42)c=vec3(1.,.72,.38);}if(box(q-vec2(0,.066),vec2(.49,.008))<0.)c=vec3(1.,.25,.55);c+=vec3(1.,.15,.45)*.018/(abs(box(q-vec2(0,.066),vec2(.49,.004)))+.02);
 vec2 s=p-vec2(-.42,.62);if(abs(s.x)<.012&&s.y<0.&&y>.22)c=vec3(.02);float sg=box(s,vec2(.15,.09))-.03;if(sg<0.)c=vec3(.08,.03,.13);c+=vec3(.1,.9,1.)*.0035/(abs(sg)+.002);float ar=abs(length(s-vec2(0,0.))-.058);c+=vec3(1.,.2,.55)*.003/(ar+.0015);float st=abs(abs(s.x)+abs(s.y)*.0-.0);c+=vec3(1.,.75,.3)*.0018/(abs(box(s,vec2(.02,.02)))+.0015);c+=vec3(.3,.1,.5)*.08/(length(s)+.15);
 if(y<.245){float w=.245-y;c=mix(vec3(.12,.05,.16),vec3(.02,.015,.05),T(0.,.2,w));float d=f(vec2(p.x*12.,w*30.));c+=vec3(1.,.2,.5)*exp(-abs(p.x-.2)*2.)*T(.3,.8,d)*.35*exp(-w*7.);c+=vec3(.1,.8,1.)*exp(-abs(p.x+.42)*8.)*T(.3,.8,d)*.7;float lx=p.x+.3*w;if(abs(lx+.05)<.006+w*.05&&fract(1.2/(w+.06))<.5)c=vec3(.9,.65,.4);}
}else if(S==5){ // station
 c=vec3(.01,.015,.04)+vec3(.12,.05,.25)*pow(f(p*1.8+3.),2.)*1.6+vec3(.0,.2,.25)*pow(f(p*2.4+9.),3.)*2.;c+=stars(p,.1)+.6*stars(p*1.9,.08);vec2 q=p-vec2(.32,.2);float R0=.52,d=length(q);if(d<R0){float z=sqrt(R0*R0-d*d);vec3 N=vec3(q,z)/R0;float L=max(dot(N,normalize(vec3(-.75,.65,.35))),0.);float b=f(vec2(q.x*1.2+f(q*3.),q.y*11.+q.x*2.));c=mix(vec3(.1,.3,.42),vec3(.9,.72,.55),b)*L*1.5+vec3(.0,.01,.03);c+=vec3(.3,.7,.9)*pow(1.-N.z,3.)*L*1.2;}else c+=vec3(.25,.6,.85)*.012/(d-R0+.02)*T(.3,-.7,dot(normalize(q),vec2(.7,-.6)));
 vec2 s=p-vec2(-.33,.6);s=mat2(.94,.34,-.34,.94)*s;float rg=abs(length(s*vec2(1.,2.4))-.17)-.011;float st=min(rg,min(box(s,vec2(.2,.006)),min(box(s,vec2(.022,.1)),box(s-vec2(.0,.0),vec2(.05,.022)))));st=min(st,min(box(s-vec2(.235,0),vec2(.045,.05)),box(s+vec2(.235,0),vec2(.045,.05))));if(st<0.){c=mix(vec3(.85,.88,.95),vec3(.13,.15,.24),T(-.1,.14,s.x*.5-s.y));if(abs(abs(s.x)-.235)<.043)c=vec3(.12,.25,.55)*(1.+.8*step(.5,fract(s.x*70.)));if(h(floor(s*110.))>.8)c=vec3(1.,.8,.45);}
}else if(S==6){ // album
 vec2 q=p-vec2(0,.5);float a=f(q*2.2),b=f(q*2.2+a*3.);float d=length(q+.12*vec2(a-.5,b-.5)*2.);float w=sin(d*46.-b*9.);c=mix(vec3(.02,.12,.3),vec3(.98,.42,.32),T(-.2,.9,w)*T(.62,.05,d));c=mix(c,vec3(1.,.83,.62),T(.7,1.,w)*T(.45,.05,d));c=mix(c,vec3(.0,.35,.45),T(.4,.8,b)*T(.2,.8,d));c*=1.1-d*.7;
}else if(S==7){ // volcano
 c=sky(vec3(.9,.25,.08),vec3(.3,.06,.1),vec3(.05,.02,.06),(y-.25)/.75);float sm=f(p*vec2(2.4,2.)+vec2(0,-1.)+f(p*3.));c=mix(c,vec3(.09,.05,.08),T(.4,.75,sm)*T(.3,.8,y));c+=vec3(1.,.3,.05)*exp(-length((p-vec2(.05,.68))*vec2(1.6,1.))*5.)*1.2;float m=.68-1.05*abs(p.x-.05)+.09*ridge(p.x*3.,3.,.5)-.05;m=max(m,.2+.09*ridge(p.x*2.,9.,.5));m=min(m,.655+.01*sin(p.x*60.));if(y<m){float t=f(p*9.);c=mix(vec3(.05,.025,.05),vec3(.2,.07,.07),t);float lv=abs(p.x-.05+.1*sin(y*13.)*(.68-y)+.14*(f(vec2(y*9.,1.))-.5));c+=vec3(1.,.42,.06)*.007/(lv+.004)*T(.1,.6,y);float l2=abs(p.x-.05-(.66-y)*.45+.12*(f(vec2(y*11.,5.))-.5));c+=vec3(1.,.3,.04)*.004/(l2+.004)*T(.25,.6,y);}
 for(int i=0;i<3;i++)c+=vec3(1.,.55,.15)*stars(p*(.35+.2*float(i))+float(i)*5.,.09)*1.3;if(y<.16+.05*ridge(p.x*2.5+4.,5.,.5))c*=.12;
}else if(S==8){ // paper cut
 c=vec3(.13,.17,.36);for(int i=0;i<6;i++){float a=float(i);float d=length(p-vec2(-.05,.56))-(.66-.105*a)-.02*sin(atan(p.y-.56,p.x+.05)*(7.+a)+a);vec3 k=mix(vec3(.16,.21,.44),vec3(.99,.88,.67),pow(a/5.,1.4));c*=1.-.4*T(.03,0.,d)*step(0.,d);if(d<0.)c=k;}c*=.96+.08*f(p*90.);
 for(int i=0;i<4;i++){float a=float(i);float e=.36-.09*a+.05*sin(p.x*(3.+a)+a*1.9)+.02*sin(p.x*11.+a);float d=y-e;c*=1.-.35*T(.025,0.,d)*step(0.,d);if(d<0.)c=mix(vec3(.89,.42,.35),vec3(.1,.12,.28),a/3.);}
 vec2 q=p-vec2(.02,.4);q=mat2(.8,-.6,.6,.8)*q;if(box(q-vec2(0,.05),vec2(.085,.02))<0.||box(q-vec2(.1,.05),vec2(.03,.027))<0.)c=vec3(.1,.12,.28);vec2 z=p-vec2(.02,.33);if(abs(abs(z.x)-(.1-z.y)*.4)<.006&&z.y<.09&&z.y>-.09)c=vec3(.1,.12,.28);
 vec2 g=p*5.;vec2 id=floor(g);vec2 o=fract(g)-.5;float an=atan(o.y,o.x);if(h(id)>.72&&y>.55&&length(o)<.1+.06*cos(an*5.))c=vec3(1.,.95,.8);
}else if(S==9){ // comic glasshouse
 c=mix(vec3(.98,.35,.55),vec3(1.,.8,.3),y);vec2 q=p-vec2(0,.12);float ho=max(box(q-vec2(0,.2),vec2(.44,.2)),-1.);float dm=length((q-vec2(0,.4))*vec2(1.,1.15))-.44;float g=min(ho,max(dm,-(q.y-.38)));if(g<0.){c=mix(vec3(.1,.6,.52),vec3(.75,.97,.72),y);float lf=f(p*7.+3.);c=mix(c,vec3(.04,.33,.33),step(.5,lf)*step(y,.72));c=mix(c,vec3(.98,.3,.5),step(.66,f(p*13.+7.))*step(y,.62));}
 float gx=abs(fract(q.x*6.8+.5)-.5)/6.8,gy=abs(fract(q.y*5.)-.5)/5.;if(g<0.&&(gx<.004||gy<.004))c=vec3(.07,.06,.2);if(abs(g)<.009)c=vec3(.07,.06,.2);if(y<.12)c=vec3(.07,.06,.2);
 vec2 k=mat2(.7,-.7,.7,.7)*p*46.;float dt=length(fract(k)-.5);if(g>.0&&y>.12)c=mix(c,vec3(1.,.95,.85),step(dt,.36*y));vec2 b=p-vec2(.52,.74);if(length(b)<.12)c=vec3(1.,.97,.86);if(abs(length(b)-.12)<.007)c=vec3(.07,.06,.2);
}else if(S==10){ // field
 c=sky(vec3(1.,.78,.5),vec3(.95,.62,.55),vec3(.38,.5,.72),(y-.33)/.67);c+=T(.45,.8,f(vec2(p.x*2.,y*8.)))*vec3(.25,.12,.1);vec2 s=p-vec2(-.25,.4);c+=vec3(1.,.8,.45)*.07/(length(s)+.05);for(int i=0;i<3;i++){float a=float(i);float e=.42-.05*a+.05*ridge(p.x*(1.+a*.4)+a*4.,a,.42);if(y<e)c=mix(vec3(.72,.45,.42),vec3(.35,.22,.25),a/2.);}
 if(y<.3){float w=.3-y;float bl=f(vec2(p.x*60./(1.+w*4.),y*9.));c=mix(vec3(.85,.52,.2),vec3(.16,.1,.08),T(0.,.3,w)+.4*(bl-.5));c+=vec3(1.,.7,.3)*exp(-abs(p.x+.25)*3.)*bl*.5;}vec2 t=p-vec2(.4,.38);if(abs(t.x)<.008&&t.y<.02&&t.y>-.09)c=vec3(.13,.07,.08);if(length(t-vec2(0,.09))-.1-.04*f(t*22.)<0.)c=mix(vec3(.13,.07,.08),vec3(.5,.25,.12),f(t*30.)*T(.1,-.1,t.x));
}else{ // winter keep
 c=sky(vec3(.2,.42,.52),vec3(.07,.15,.32),vec3(.02,.03,.12),(y-.3)/.7);c+=stars(p,.07)*T(.45,.8,y);for(int i=0;i<3;i++){float a=float(i);float d=y-.74-.08*sin(p.x*(2.2+a)+a*2.)-.05*f(vec2(p.x*3.,a));c+=mix(vec3(.1,.95,.6),vec3(.5,.3,.95),T(0.,.25,d))*T(0.,.02,d)*exp(-d*8.)*(.35+.6*f(vec2(p.x*16.,a)))*.6;}
 for(int i=0;i<4;i++){float a=float(i);float e=.3-.06*a+.42*ridge(p.x*(.9+.35*a)+a*5.3,a*2.,.46)*(1.-.2*a)-.05;if(y<e){float t=f(vec2(p.x*9.+y*5.,y*9.-p.x*3.));float sn=T(.42,.55,t+.4*(y-e+.12));c=mix(vec3(.13,.24,.38),vec3(.72,.86,.95),sn)*mix(.95,.4,a/3.)*mix(vec3(1),vec3(.7,.85,1.),.5);c=mix(c,vec3(.2,.38,.5),.35*(1.-a/3.));}}
 vec2 q=p-vec2(-.24,.34);float k=min(box(q,vec2(.1,.05)),min(box(q-vec2(-.09,.05),vec2(.022,.1)),min(box(q-vec2(.075,.03),vec2(.024,.08)),box(q-vec2(0,.07),vec2(.032,.12)))));if(k<0.){c=vec3(.05,.07,.14);vec2 w=fract(q*vec2(26.,17.))-.5;if(abs(w.x)<.13&&abs(w.y)<.22&&h(floor(q*vec2(26.,17.)))>.45)c=vec3(1.,.72,.32);}if(k<0.02&&abs(q.x)<.13)c+=vec3(.2,.1,.02);
 if(y<.25+.04*f(vec2(p.x*3.,1.)))c=mix(vec3(.5,.66,.78),vec3(.1,.18,.32),T(.3,.0,y))+.05*f(p*20.);c+=stars(p*.5+2.,.06)*.7;}
c*=1.-.28*pow(length((gl_FragCoord.xy/R-.5)*1.25),2.5);c=pow(clamp(c,0.,1.),vec3(.92));c+=(h(gl_FragCoord.xy*.37)-.5)*.035;gl_FragColor=vec4(c,1);}`;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setContent('<canvas></canvas>');
const out = process.argv[2] ?? import.meta.dirname;
for (const [i, name] of names.entries()) for (const [kind, w, h] of [['wide', 960, 540], ['tall', 480, 720]]) {
  const url = await page.evaluate(({ shader, i, w, h, pan }) => {
    const v = document.createElement('canvas'); v.width = w; v.height = h;
    const g = v.getContext('webgl', { preserveDrawingBuffer: true }); const p = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'], [g.FRAGMENT_SHADER, shader]]) {
      const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); g.attachShader(p, o);
    }
    g.linkProgram(p); g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.viewport(0, 0, w, h); g.uniform2f(g.getUniformLocation(p, 'R'), w, h); g.uniform1i(g.getUniformLocation(p, 'S'), i); g.uniform1f(g.getUniformLocation(p, 'X'), w < h ? pan : 0); g.drawArrays(g.TRIANGLES, 0, 3);
    return v.toDataURL('image/webp', .8);
  }, { shader, i, w, h, pan: pans[name] ?? 0 });
  writeFileSync(`${out}/${name}-${kind}.webp`, Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close();
