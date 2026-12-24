// Stand-in artwork. Every title gets a scene, three colours and a light, never the real poster.
export const shader = `precision highp float;uniform vec2 R;uniform int S;uniform float E,G,P;uniform vec3 A,B,C,K;
#define T(a,b,x) smoothstep(a,b,x)
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float f(vec2 p){float v=0.,a=.5;for(int i=0;i<7;i++){v+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
float ridge(float x,float s,float r){float v=0.,a=.5;for(int i=0;i<7;i++){v+=a*(1.-abs(2.*n(vec2(x,s))-1.));x*=2.05;s+=3.1;a*=r;}return v;}
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float stars(vec2 p,float d){vec2 g=p*70.,i=floor(g);float r=h(i+E);vec2 o=fract(g)-.5-(vec2(h(i+3.),h(i+7.))-.5)*.6;return step(1.-d,r)*T(.2*h(i+9.)+.05,0.,length(o));}
vec3 sky(float y){return mix(mix(A,B,T(0.,.5,y)),C,T(.35,1.,y));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void main(){vec2 u=gl_FragCoord.xy/R.y;float W=R.x/R.y;vec2 p=vec2(u.x-W*.5,u.y),e=vec2(E*7.13,E*3.7);vec3 c=vec3(0);float y=p.y,gy=.0;
if(S==0){ // city under a huge light
 c=sky((y-.2)/.8);c+=.12*(f(p*vec2(1.5,5.)+e)-.4)*B*3.;vec2 s=p-vec2(.0,.56);c=mix(c,K,T(.215,.21,length(s)));c+=K*.045/(length(s)+.12);
 for(int i=0;i<4;i++){float a=float(i),z=9.+a*-1.2;float x=p.x*z+a*9.7+E*31.;float id=floor(x);float H=.16+.34*pow(h(vec2(id,a+E)),1.6)*(1.-a*.13)-a*.03;float ed=fract(x);H-=step(.5,h(vec2(id,a+2.)))*.03*step(abs(ed-.5),.5)*step(.2,abs(ed-.5));if(h(vec2(id,a+5.))>.72&&abs(ed-.5)<.03)H+=.07;if(y<H&&ed>.03){vec3 b=mix(mix(A,C,.35),C*.12,a/3.);c=mix(b,b*.5,T(H,H-.3,y));vec2 w=vec2(ed*7.,y*z*7.);if(h(floor(w)+id)>.8-.05*a&&abs(fract(w.x)-.5)<.3&&abs(fract(w.y)-.5)<.28)c+=mix(K,vec3(1.,.8,.5),.6)*(.25+.17*a);}}
 gy=.06;
}else if(S==1){ // planet
 c=C*.35+A*pow(f(p*1.7+e),3.)*2.2+B*pow(f(p*2.3+e+7.),3.)*1.4;c+=stars(p,.09)+.5*stars(p*1.8,.08);float si=h(e)>.5?1.:-1.;vec2 q=p-vec2(.1*si,.44);float R0=.3,d=length(q);
 vec2 rr=rot(.35*si)*q;float rg=length(rr*vec2(1.,4.6));float ring=T(.37,.39,rg)*T(.56,.5,rg)*(.5+.5*n(vec2(rg*70.,E)));if(rr.y>0.)c=mix(c,K*.9,ring*.75);
 if(d<R0){float z=sqrt(R0*R0-d*d);vec3 N=vec3(q,z)/R0;float L=max(dot(N,normalize(vec3(-.75*si,.65,.35))),0.);float b=f(vec2(q.x*2.2+f(q*5.+e),q.y*12.+q.x*2.)+e);c=mix(A,K,b)*L*1.7;c+=B*pow(1.-N.z,3.)*L*1.6;}else c+=B*.012/(d-R0+.02)*T(.3,-.7,dot(normalize(q),vec2(.7*si,-.6)));
 if(rr.y<=0.)c=mix(c,K*.9,ring*.85);
}else if(S==2){ // dunes, two suns
 c=sky((y-.3)/.7);vec2 s=p-vec2(-.1,.62);c=mix(c,mix(K,vec3(1),.5),T(.13,.127,length(s)));c+=K*.05/(length(s)+.1);s-=vec2(.24,-.09);c=mix(c,K,T(.07,.067,length(s)));c+=K*.02/(length(s)+.08);
 for(int i=0;i<5;i++){float a=float(i);float k=.42-.08*a+.07*sin(p.x*(2.6-.2*a)+a*2.1+E*9.)+.03*sin(p.x*5.+a+E);float d=k-y;if(d>0.){float sl=cos(p.x*(2.6-.2*a)+a*2.1+E*9.);c=mix(A,C*.7,T(-.6,.8,sl)*.75+a*.05);c+=.03*sin((d*160.+f(p*7.)*13.)/(1.+a*.3))*T(0.,.05,d);c+=K*.4*exp(-d*60.);c*=1.-a*.1;}}gy=.1;
}else if(S==3){ // a ring of sparks opens
 c=C*.35+.35*B*f(p*2.+e);vec2 q=p-vec2(0,.52);float r=length(q),a=atan(q.y,q.x);float w=.3+.012*sin(a*9.+E*8.);if(r<w){vec2 v=q*rot(r*1.6);c=mix(A,B,f(v*3.+e))+K*.35*pow(f(v*5.+e*2.),2.);c+=K*.5*exp(-r*7.);}
 float sp=f(vec2(a*6.+r*9.,r*30.)+e);c+=K*.010/(abs(r-w)+.004);c+=K*1.4*T(.55,.8,f(vec2(a*20.-r*34.,r*16.)))*exp(-abs(r-w-.05)*18.)*step(w,r)*sp*2.;c+=K*.25*exp(-abs(r-w)*9.);if(y<.17)c=mix(c*.25,K*.6*T(.45,.8,f(vec2(p.x*9.,y*50.))),.3);gy=.15;
}else if(S==4){ // storm
 float s1=f(p*vec2(2.,3.)+e+f(p*3.));c=mix(C*.45,B,T(.25,.8,s1));c=mix(c,A,T(.55,.9,s1)*.7);for(int i=0;i<3;i++){float a=float(i);float x=(a-1.)*.27+.06*h(e+a)+.13*(f(vec2(y*5.,a*7.)+e)-.5)+.03*(n(vec2(y*46.,a+E))-.5);float d=abs(p.x-x);float o=T(.22,.3,y);c+=(K*.004/(d+.002)+K*.03/(d+.06))*o*(1.-.3*a);float d2=abs(p.x-x-(.7-y)*.4*(a-.8)+.08*(f(vec2(y*9.,a+3.)+e)-.5));c+=K*.0016/(d2+.002)*T(.7,.55,y)*o;}
 if(y<.26){float w=.26-y;float d=f(vec2(p.x*9./(w*5.+.3),w*70./(w*5.+.35))+e);c=mix(C*.4,B*.4,d);c+=K*T(.5,.78,d)*exp(-abs(p.x)*4.)*.8;}gy=.22;
}else if(S==5){ // mountains, northern lights
 c=mix(B*.7,C*.35,T(.3,1.,y))+stars(p,.07)*T(.45,.8,y);for(int i=0;i<3;i++){float a=float(i);float d=y-.66-.08*sin(p.x*(3.2+a)+a*2.+E*6.)-.05*f(vec2(p.x*3.,a)+e);c+=mix(K,A,T(0.,.3,d))*T(0.,.02,d)*exp(-d*7.)*(.4+.7*f(vec2(p.x*18.,a)))*.8;}
 for(int i=0;i<4;i++){float a=float(i);float k=.26-.06*a+.42*ridge(p.x*(1.1+.4*a)+a*5.3+E*17.,a*2.+E,.46)*(1.-.2*a);if(y<k){float t=f(vec2(p.x*9.+y*5.,y*9.-p.x*3.)+e);float sn=T(.42,.55,t+.4*(y-k+.12));c=mix(C*.55,mix(A,vec3(.9,.95,1.),.6),sn)*mix(.95,.32,a/3.);c=mix(c,B*.6,.35*(1.-a/3.));}}gy=.1;
}else if(S==6){ // forest
 c=mix(C*.4,mix(A,vec3(1),.25),exp(-length((p-vec2(.03,.66))*vec2(1.7,1.))*2.8));for(int i=0;i<6;i++){float a=float(i);float sc=11.-a*1.6;float x=p.x*sc+a*7.3+E*13.+.18*f(vec2(y*3.,a));float id=floor(x);float w=.09+.12*h(vec2(id,a));float d=abs(fract(x)-.5-(h(vec2(id,a+4.))-.5)*.5);vec3 fog=mix(B*.8,C*.08,a/5.);if(d<w&&h(vec2(id,a+9.))>.3+.05*a){float bk=f(vec2(x*7.,y*14.));c=mix(fog*(.75+.5*bk),fog*1.7,T(w*.6,w,d)*.4);}c=mix(c,B*.9,.12*(1.-a/6.)*T(.6,.0,y));float g=.18-.03*a+.1*f(vec2(p.x*(4.+a)+a*3.,a)+e);if(y<g)c=mix(fog,fog*.35,f(p*(20.+a*5.)));}
 for(int i=0;i<5;i++){float a=float(i);float d=(p.x-.03)*.86+(y-.95)*(.12+.12*a)*(a<2.?-1.:1.);c+=K*.14*exp(-d*d*900./(1.+4.*(1.-y)))*T(.05,.8,y);}c+=K*stars(p*.45+3.,.06)*T(.7,.2,y);gy=.1;
}else if(S==7){ // nebula with a heart
 vec2 q=p-vec2(0,.55);float a=f(q*2.+e),b=f(q*2.6+a*3.+e);c=mix(C*.25,B,T(.3,.8,b));c=mix(c,A,T(.45,.9,a*b*2.4));c*=T(1.,.1,length(q)*.95)*1.25;c+=K*.05/(length(q*vec2(1.,1.3))+.05)*(.5+b);c+=stars(p,.1)+.5*stars(p*1.7+2.,.1);c+=K*.0016/(abs(q.y)+.002)*exp(-abs(q.x)*5.);
}else if(S==8){ // shards
 vec2 g=p*5.+e;vec2 i0=floor(g);float m1=9.,m2=9.;vec2 id=vec2(0),oo=vec2(0);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=i0+vec2(float(i),float(j));vec2 o=k+vec2(h(k),h(k+9.));float d=length(o-g);if(d<m1){m2=m1;m1=d;id=k;oo=o;}else if(d<m2)m2=d;}
 float t=h(id+3.);vec2 q=p-vec2(0,.52);vec2 z=p+(t-.5)*.16;c=mix(sky(fract(z.y*1.1+t*.45)),K,T(.32,.0,length(z-vec2(0,.52)))*.75);c*=.45+.75*t;c+=vec3(1)*.06*dot(normalize(g-oo+.001),vec2(-.6,.7));float ed=m2-m1;c=mix(vec3(1)*.9*mix(K,vec3(1),.5),c,T(0.,.035,ed)*.75+.25);c*=1.1-length(q)*.6;
}else if(S==9){ // neon grid, a low sun
 float H=.4;if(y>H){c=mix(B,C*.3,T(H,1.,y))+stars(p,.06)*T(.5,.8,y);vec2 s=p-vec2(0,.56);float d=length(s);if(d<.22&&(s.y>.03||fract(s.y*28.)>.38+s.y*-1.6))c=mix(A,K,T(-.2,.22,s.y));c+=A*.05/(max(d-.22,0.)+.12);float r=H+.13*ridge(p.x*2.+E*9.,E,.5)*T(.1,.6,abs(p.x));if(y<r)c=C*.2;}
 else{float w=H-y;c=mix(A*.5,C*.12,T(0.,.3,w));float gx=abs(fract(p.x/(w+.02)*.5+.5)-.5)*(w+.02)*2.,g2=abs(fract(.35/(w+.012)+E)-.5);c+=K*.0022/(gx+.0016)*T(0.,.1,w)+K*.055/(g2+.05)*w*1.8;}gy=.12;
}else if(S==10){ // fire mountain
 c=sky((y-.25)/.75)*.75;float sm=f(p*vec2(2.4,2.)+e+f(p*3.));c=mix(c,C*.2,T(.4,.75,sm)*T(.3,.8,y));c+=K*exp(-length((p-vec2(0,.66))*vec2(1.6,1.))*5.);float m=.68-1.15*abs(p.x)+.09*ridge(p.x*3.,3.+E,.5)-.05;m=max(m,.2+.09*ridge(p.x*2.,9.+E,.5));m=min(m,.655+.01*sin(p.x*60.));if(y<m){float t=f(p*9.+e);c=mix(C*.12,B*.28,t);float lv=abs(p.x+.1*sin(y*13.)*(.68-y)+.14*(f(vec2(y*9.,E))-.5));c+=K*.007/(lv+.004)*T(.1,.6,y);}for(int i=0;i<3;i++)c+=K*stars(p*(.35+.2*float(i))+float(i)*5.,.09)*1.3;gy=.13;
}else if(S==11){ // under water
 c=mix(C*.18,mix(B,A,T(.5,1.,y)),T(.0,1.,y));for(int i=0;i<6;i++){float a=float(i);float d=p.x*(1.+.15*a)+(y-1.1)*(.5-.2*a)+.03*sin(y*4.+a+E*5.);c+=K*.12*exp(-d*d*(160.+60.*a))*T(.1,1.,y);}float ca=pow(1.-abs(2.*f(p*vec2(5.,16.)+e)-1.),9.);c+=K*ca*.7*T(.72,1.,y);
 for(int i=0;i<3;i++){float a=float(i);float k=.1+.03*a*-1.+.32*ridge(p.x*(1.3+a*.5)+a*3.+E*11.,a+E,.5)*T(.0,.55,abs(p.x)+.1);if(y<k)c=mix(B*.35,C*.06,a/2.)*(.7+.6*f(p*12.));}c+=K*.7*stars(p*.6,.1)*T(.9,.2,y);gy=.07;
}else if(S==12){ // a tower and its beam
 c=sky((y-.15)/.85)*.8;c+=.35*B*T(.45,.8,f(p*vec2(1.6,4.)+e));float bm=abs(p.x);c+=(K*.006/(bm+.004)+K*.05/(bm+.08))*T(.55,.62,y);c+=K*.35*exp(-abs(length(p-vec2(0,.97))-.16)*20.);float w=.05+.05*T(.62,.1,y)+.015*step(.5,fract(y*9.+E))*step(y,.5);if(bm<w&&y<.6+.03*step(bm,.02)){c=mix(C*.12,A*.5,T(-w,w,-p.x)*.6);vec2 g=vec2(p.x*60.,y*50.);if(h(floor(g)+E)>.72&&abs(fract(g.y)-.5)<.25)c+=K*.55;}for(int i=0;i<3;i++){float a=float(i);float x=p.x*(8.-a*1.5)+a*5.+E*21.;float H=.1+.16*h(vec2(floor(x),a))*(1.-.2*a);if(y<H&&bm>w)c=mix(B*.35,C*.08,a/2.);}gy=.05;
}else if(S==13){ // jump to light
 vec2 q=p-vec2(0,.52);float r=length(q),a=atan(q.y,q.x);c=C*.2;for(int i=0;i<4;i++){float k=float(i);float sg=40.+34.*k;float id=floor(a/6.2832*sg);float o=h(vec2(id,k+E));float st=pow(max(0.,1.-abs(fract(a/6.2832*sg)-.5)*2.),2.);float l=T(.08+.25*o,.5+.4*o,r);c+=mix(K,B,h(vec2(id,k+4.)))*st*l*step(.45,o)*.85;}c+=mix(K,vec3(1),.5)*.035/(r+.03);c+=A*.25*f(vec2(a*3.,1./(r+.2))+e);
}else if(S==14){ // a core
 vec2 q=p-vec2(0,.54);float r=length(q),a=atan(q.y,q.x);c=C*.22+.25*B*f(p*3.+e);for(int i=0;i<4;i++){float k=float(i),rr=.12+.075*k;float seg=step(.18,abs(fract(a/6.2832*(3.+k*3.)+E+k*.17)-.5)*2.);float d=abs(r-rr)-.012-.006*mod(k,2.);if(d<0.)c=mix(c,mix(B,K,.55-.12*k)*1.1,seg);c+=K*.0022/(abs(d)+.004)*seg;}c+=K*.02/(r+.02);c=mix(c,mix(K,vec3(1),.6),T(.075,.06,r));float sp=T(.02,.0,abs(fract(a/6.2832*3.+E)-.5)*r*2.);c+=K*sp*.35*T(.5,.1,r);
}else if(S==15){ // above the clouds
 c=sky(y*1.1-.1);vec2 s=p-vec2(.02,.6);c+=K*.07/(length(s)+.04)*.7;for(int i=0;i<6;i++){float a=float(i);float k=.52-.085*a+.13*f(vec2(p.x*(2.2+a*.5)+a*7.,a)+e);float d=k-y;if(d>0.){float t=f(p*vec2(5.,9.)+a*3.+e);c=mix(c,mix(mix(A,vec3(1),.5),B*.55,a/5.+.35*T(0.,.16,d))*(.65+.6*t),T(0.,.05,d));c+=K*.3*exp(-d*26.)*(1.-a*.14);}}gy=.2;
}else if(S==16){ // branching threads
 c=mix(C*.18,B*.3,f(p*2.+e)*.8);float x=p.x/W+.5;for(int i=0;i<13;i++){float a=float(i);float o=T(.05+.5*h(vec2(a,E)),1.,x);float yy=.52+(h(vec2(a,E+2.))-.5)*1.15*pow(o,1.4)+.02*sin(x*14.+a)*(1.-o*.4);float d=abs(y-yy);vec3 k=mix(K,A,h(vec2(a,5.)));c+=k*(.0022/(d+.0012)+.012/(d+.05))*(.45+.4*h(vec2(a,3.)));}c+=K*.35*exp(-abs(y-.52)*20.)*T(.6,.0,x);c+=.5*stars(p,.05);
}else if(S==17){ // the very small
 c=mix(C*.3,B*.7,f(p*2.+e));for(int i=0;i<22;i++){float a=float(i);vec2 o=vec2((h(vec2(a,E))-.5)*1.7,h(vec2(a,E+1.)));float r=.03+.14*pow(h(vec2(a,E+2.)),2.);float d=length(p-o);vec3 k=mix(A,K,h(vec2(a,E+3.)));if(d<r){float z=sqrt(1.-d*d/(r*r));c=mix(c,k*(.25+.9*pow(1.-z,1.5))+.5*pow(max(0.,1.-length(p-o-vec2(-.3,.35)*r)/r*1.8),3.),.82);}c+=k*.0015/(abs(d-r)+.004);}
}
if(G>.5){ // someone, for scale
 for(int i=0;i<5;i++){float a=float(i);if(a>=G)break;float x=(a-(G-1.)*.5)*.062;float H=.115-.012*mod(a*1.7+E*3.,2.);vec2 q=(p-vec2(x,gy))/H;float ho=length((q-vec2(0,.91))*vec2(1.15,1.))-.085;float bo=box(q-vec2(0,.58),vec2(.13-.05*(.58-q.y),.2))-.03;float lg=box(vec2(abs(q.x)-.075,q.y-.2),vec2(.035,.22))-.015;float d=min(ho,min(bo,lg));if(P>.5&&q.y<.8&&q.y>.08)d=min(d,abs(q.x-.05*sin(q.y*6.))-.13-.3*(.8-q.y)*.75);if(d<.02){c=mix(vec3(.01,.01,.02),K,T(-.03,.02,d)*.55);}if(q.y<.02&&q.y>-.25&&abs(q.x)<.35)c*=.62+.38*T(.0,.35,abs(q.x)-.0*q.y);}}
c*=1.-.32*pow(length((gl_FragCoord.xy/R-.5)*1.2),2.4);c=c/(1.+max(max(c.r,max(c.g,c.b))-.9,0.)*.6);c=pow(clamp(c,0.,1.),vec3(.9));c+=(h(gl_FragCoord.xy*.37)-.5)*.03;gl_FragColor=vec4(c,1);}`;
