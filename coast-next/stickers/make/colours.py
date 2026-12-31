"""Which colours a title's stickers are made in. Everything it has is sampled: the cover, the wide picture, the logo and the cutout. Then its mood decides which of them go together. No title is named in here."""
import json,sys,cv2,numpy as np
O='/tmp/w/'
M1=np.array([[.4122214708,.5363325363,.0514459929],[.2119034982,.6806995451,.1073969566],[.0883024619,.2817188376,.6299787005]]);M2=np.array([[.2104542553,.793617785,-.0040720468],[1.9779984951,-2.428592205,.4505937099],[.0259040371,.7827717662,-.808675766]])
I1,I2=np.linalg.inv(M1),np.linalg.inv(M2)
def lab(rgb): c=np.asarray(rgb,'f8')/255;l=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);return np.cbrt(l@M1.T)@M2.T
def raw(l): c=((np.asarray(l,'f8')@I2.T)**3)@I1.T;return c
def fit(l):
    """The same lightness and hue, with as much colour as a screen can show."""
    l=np.array(l,'f8');k=1.
    while k>0 and ((c:=raw([l[0],l[1]*k,l[2]*k])).min()<-.002 or c.max()>1.002): k-=.04
    c=np.clip(raw([l[0],l[1]*max(k,0),l[2]*max(k,0)]),0,1);return np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)*255
def hexed(l): return '#%02x%02x%02x'%tuple(int(round(v)) for v in np.clip(fit(l),0,255))
def lum(l): return float(np.clip(raw(l),0,1)@np.array([.2126,.7152,.0722]))
def contrast(a,b): a,b=sorted((lum(a),lum(b)));return (b+.05)/(a+.05)
C=lambda c:float(np.hypot(c[1],c[2]));H=lambda c:float(np.degrees(np.arctan2(c[2],c[1])))%360
apart=lambda a,b:min(abs(H(a)-H(b)),360-abs(H(a)-H(b)))
def to(c,L=None,k=None):
    """The same hue, lighter or darker, or with more or less colour."""
    c=np.array(c,'f8');s=1 if k is None else k/max(C(c),1e-6);return np.array([c[0] if L is None else L,c[1]*s,c[2]*s])
VIVID,QUIET=.115,.028
def sample(sources):
    """At most 4,096 spots a picture. A spot with colour counts more, so a small bright thing isn't lost in a large grey one; its share is kept as it really is."""
    X=[];W=[]
    for path,weight in sources:
        im=cv2.imread(path,-1)
        if im is None: continue
        im=cv2.resize(im,(64,64),interpolation=cv2.INTER_AREA)
        if im.ndim==2: im=np.dstack([im]*3)
        a=im[:,:,3].reshape(-1)>200 if im.shape[2]==4 else np.ones(4096,bool)
        if a.sum()<20: continue
        x=lab(im[:,:,2::-1].reshape(-1,3)[a]);X.append(x);W.append(np.full(len(x),weight/len(x)))
    X=np.concatenate(X);W=np.concatenate(W);W/=W.sum();g=np.random.default_rng(1)
    ch=np.hypot(X[:,1],X[:,2]);p=W*(.25+np.minimum(ch,.22)/.1);p/=p.sum();S=X[g.choice(len(X),6000,p=p)];wide=np.array([.75,1.7,1.7])
    cv2.setRNGSeed(1);_,_,c=cv2.kmeans((S*wide).astype('f4'),24,None,(3,60,1e-4),3,cv2.KMEANS_PP_CENTERS);c=c/wide
    near=((X[:,None]*wide-c[None]*wide)**2).sum(2).argmin(1);n=np.bincount(near,W,24)
    # its middle, not its average: an average of many is always greyer than what one sees
    for i in range(24):
        m=near==i
        if m.sum()>4: q=X[m];k=np.hypot(q[:,1],q[:,2]);top=k>=np.quantile(k,.5);c[i]=np.median(q[top],0)
    L=[[c[i],n[i]] for i in np.argsort(-n) if n[i]>.002];out=[]
    for v,s in L:
        for o in out:
            if np.linalg.norm((o[0]-v)*wide)<.085: o[1]+=s;break
        else: out.append([v,s])
    return out,X,W
def mood(L):
    """What kind of artwork it is, by how much of it is what."""
    S=sum(s for _,s in L);f=lambda t:sum(s for c,s in L if t(c))/S;vivid=f(lambda c:C(c)>=VIVID and c[0]>.3);hues=[]
    for c,s in sorted(L,key=lambda o:-o[1]*C(o[0])):
        if C(c)>=VIVID and c[0]>.3 and s/S>.012 and all(apart(c,h)>32 for h in hues): hues.append(c)
    dark=f(lambda c:c[0]<.36);pale=f(lambda c:c[0]>.8 and C(c)<.09);any_=max(C(c)*(s/S>.006) for c,s in L);colour=sum(C(c)*s for c,s in L)/S
    if any_<.035 or colour<.01: m='bw'
    elif vivid>=.38 and len(hues)>=2: m='vibrant'
    elif vivid>=.34 and len(hues)<=1: m='one'
    elif vivid<.035: m='muted'
    elif dark>.55: m='dark'
    elif pale>.5: m='pale'
    elif vivid>=.55: m='vibrant'
    else: m='mixed'
    return m,dict(vivid=round(vivid,2),dark=round(dark,2),pale=round(pale,2),hues=len(hues))
def choose(L,m):
    S=sum(s for _,s in L);A=[(c,s/S) for c,s in L]
    def best(score,none=None): r=[(score(c,s),i) for i,(c,s) in enumerate(A)];r=[x for x in r if x[0]>0];return A[max(r)[1]][0].copy() if r else none
    mid=lambda c:np.exp(-((c[0]-.66)/.2)**2);v1=best(lambda c,s:C(c)*(s+.015)**.3*(.35+mid(c))*(C(c)>.03))
    far=lambda c,*o:min(1,min(np.hypot(c[1]-x[1],c[2]-x[2])/.14+abs(c[0]-x[0])*.6 for x in o))**1.5
    if v1 is None: v1=best(lambda c,s:s*mid(c)+1e-6)
    v2=best(lambda c,s:C(c)**.8*(s+.015)**.25*(.35+mid(c))*far(c,v1)*(C(c)>.05));v3=v2 is not None and best(lambda c,s:C(c)**.8*(s+.015)**.25*(.35+mid(c))*far(c,v1,v2)*(C(c)>.05))
    v3=v3 if isinstance(v3,np.ndarray) else None
    quiet=lambda *o:best(lambda c,s:(s+.01)**.5*np.exp(-((C(c)-.05)/.03)**2)*np.exp(-((c[0]-.6)/.2)**2)*(far(c,*o) if o else 1)*(.4 if .5<c[0]<.86 and 25<H(c)<80 else 1))
    m1=quiet();light=best(lambda c,s:(s+.01)**.25*max(0,c[0]-.6)*(1+3*C(c)));dark=best(lambda c,s:(s+.01)**.3*max(0,.5-c[0])*(1+3*C(c)))
    light=to(v1,.95,.02) if light is None else light;dark=to(v1,.2,.04) if dark is None else dark
    if m=='vibrant': ground,pop,third=v1,v2 if v2 is not None else to(v1,.85),v3
    if m=='vibrant' and pop[0]<ground[0]: ground,pop=pop,ground
    if m=='vibrant': pass
    elif m in('mixed','pale'): ground=m1 if m1 is not None else to(v1,.6,.05);pop=v1;third=v2
    elif m=='dark': ground=best(lambda c,s:(s+.01)**.3*np.exp(-((c[0]-.36)/.1)**2)*(.03+C(c)))
    elif m=='one': pop=v1;ground=to(v1,.42 if v1[0]>.58 else .8,C(v1)*(.8 if v1[0]>.58 else .6));third=to(v1,(ground[0]+v1[0])/2,.05)
    elif m=='muted': ground=m1 if m1 is not None else v1;pop=best(lambda c,s:(s+.01)**.3*(C(c)+.02)*far(c,ground)*mid(c));pop=to(ground,.8) if pop is None else pop;third=quiet(ground,pop)
    else: ground,pop,third=np.array([.5,0,0]),np.array([.8,0,0]),np.array([.65,0,0])
    if m=='dark': pop=v1;third=v2;ground=to(v1,.34,.04) if ground is None else to(ground,np.clip(ground[0],.3,.42))
    # They have to be told apart, and the light and the dark have to carry letters. Where the artwork can't do it, only the lightness gives way.
    if m not in('bw',):
        ground=to(ground,np.clip(ground[0],.3,.84));pop=to(pop,np.clip(pop[0],(.42 if C(pop)>.09 else .5) if m!='one' else .3,.88))
        if abs(pop[0]-ground[0])<.2 and (apart(pop,ground)<50 or min(C(pop),C(ground))<.06):
            # the one with less colour moves: a red made lighter is pink, a grey made lighter is still a grey
            a,b=(ground,pop) if C(ground)<=C(pop) else (pop,ground);a[0]=b[0]-.22 if a[0]<=b[0] and b[0]>.55 or b[0]>.66 else b[0]+.22
    if third is None: third=to((ground+pop)/2,(ground[0]+pop[0])/2)
    vivid=m in('vibrant','one');light=to(light,max(light[0],.93),min(C(light),.075 if vivid else .035));dark=to(dark,np.clip(dark[0],.17,.27 if vivid else .235),min(C(dark),.1 if vivid else .05))
    if vivid and C(dark)<.03: dark=to(v1 if v2 is None or v1[0]<v2[0] else v2,.25,.07)
    return dict(ground=ground,pop=pop,third=third,light=light,dark=dark),[x for x in(v1,v2,v3) if x is not None]
def stripes(L,role):
    """Five that differ, from what is really there."""
    A=[c for c,s in L if s>.004];out=[role['pop']]
    while len(out)<5:
        q=max(A,key=lambda c:min(np.linalg.norm((c-o)*[1,2,2]) for o in out)*(.35+C(c)*4)) if A else None
        if q is None or min(np.linalg.norm(q-o) for o in out)<.03: q=to(role['pop'],np.clip(role['pop'][0]+(.16 if len(out)%2 else -.16)*((len(out)+1)//2),.15,.95))
        out.append(q)
    return sorted(out,key=lambda c:-c[0])
def foil(vs,m):
    """Three for the foil. Bright enough to shine, and only as colourful as the artwork is."""
    vs=list(vs)
    if m=='bw': return [np.array([L,0,0]) for L in(.95,.7,.85)]
    while len(vs)<3: a=vs[0];d=np.radians(22 if len(vs)==1 else -22);vs.append(np.array([a[0],a[1]*np.cos(d)-a[2]*np.sin(d),a[1]*np.sin(d)+a[2]*np.cos(d)]))
    return [to(c,np.clip(c[0],.62,.86),C(c)*1.15) for c in vs[:3]]
def lost(path):
    """How much of a logo would be white on white: a pale piece whose own edge is the logo's edge."""
    im=cv2.imread(path,-1);h,w=im.shape[:2];k=min(1,700/max(h,w));im=cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_AREA);im=cv2.copyMakeBorder(im,4,4,4,4,cv2.BORDER_CONSTANT);a=im[:,:,3]>128;q=im[:,:,2::-1]/255.
    l=np.where(q<=.04045,q/12.92,((q+.055)/1.055)**2.4)@np.array([.2126,.7152,.0722]);c=1.05/(l+.05);pale=(a&(c<1.5)).astype('u1');n,t,st,_=cv2.connectedComponentsWithStats(pale,connectivity=8);out=cv2.dilate((~a).astype('u1'),np.ones((7,7)))>0;gone=0
    for i in range(1,n):
        if st[i,4]<12: continue
        x,y,ww,hh=st[i,:4];m=(t[y:y+hh,x:x+ww]==i).astype('u1');e=(m>0)&(cv2.erode(cv2.copyMakeBorder(m,1,1,1,1,cv2.BORDER_CONSTANT),np.ones((3,3)))[1:-1,1:-1]==0)
        if (e&out[y:y+hh,x:x+ww]).sum()>.45*e.sum(): gone+=st[i,4]
    return gone/max(1,a.sum()),lab(im[:,:,2::-1][a])
def behind(px,role):
    """What goes behind such a logo: the colour of its own that all of it can be read on."""
    g=np.random.default_rng(1);px=px[g.choice(len(px),1500)];y=np.clip(raw(px),0,1)@np.array([.2126,.7152,.0722]);best=None
    for name,c,like in[('ground',role['ground'],1.12),('ground, darker',to(role['ground'],min(role['ground'][0],.36)),1.1),('pop, darker',to(role['pop'],.34),1.05),('dark',role['dark'],1.),('black',to(role['dark'],.1,.01),.85)]:
        b=lum(c);r=(np.maximum(y,b)+.05)/(np.minimum(y,b)+.05);d=np.linalg.norm((px-c)*[1,1.6,1.6],axis=1);q=float(np.quantile(r*(1+np.minimum(d,.3)),.12));s=like*min(4.5,q)*(1 if q>3.2 else .6)
        if best is None or s>best[0]: best=(s,c,name)
    return best[1]
def run(p):
    f=lambda s:s.replace('..','/tmp/w',1) if s.startswith('..') else s
    src=[(k,f(s),w) for k,s,w in[('cover',p.get('coverfile'),1.),('wide',p.get('widefile'),.45),('logo',p.get('logo'),.25),('cutout',p.get('ready') or p.get('cut'),.5)] if s]
    out={}
    if src and any(k in('cover','wide') for k,*_ in src):
        L,X,W=sample([(s,w) for _,s,w in src]);m,why=mood(L);role,vs=choose(L,m);out=dict(mood=m,why=why,**{k:hexed(c) for k,c in role.items()},colours=[hexed(c) for c in stripes(L,role)],foil=[hexed(c) for c in foil(vs,m)],pulled=[[hexed(c),round(s,3)] for c,s in L],sources=[[k,s] for k,s,_ in src])
    else:
        h=2166136261
        for ch in p['id']:h=((h^ord(ch))*16777619)&0xffffffff
        a=np.radians(h%360);q=lambda L,c,d=0:np.array([L,c*np.cos(a+d),c*np.sin(a+d)]);role=dict(ground=q(.62,.15),pop=q(.78,.14,1.7),third=q(.7,.13,-.9),light=q(.95,.03),dark=q(.22,.05))
        out=dict(mood='none',**{k:hexed(c) for k,c in role.items()},colours=[hexed(q(.9,.06)),hexed(q(.78,.13,.5)),hexed(q(.66,.16)),hexed(q(.5,.14,-.4)),hexed(q(.32,.08))],foil=[hexed(q(.78,.14,d)) for d in(0,1.7,-.9)],pulled=[],sources=[[k,s] for k,s,_ in src])
    if p.get('logo'):
        gone,px=lost(f(p['logo']));out['gone']=round(float(gone),3);out['behind']=hexed(behind(px,role)) if gone>.03 else None
    return out
if __name__=='__main__':
    P=json.load(open(O+'plan.json'));Q={q['id']:q for q in json.load(open(O+'pool.json'))}
    for p in P:
        q=Q[p['id']];p['coverfile'],p['widefile']=q['poster'],q['wide'];p.update(run(p))
    json.dump(P,open(O+'plan.json','w'));import collections;print(collections.Counter(p['mood'] for p in P),sum(1 for p in P if p.get('behind')))
