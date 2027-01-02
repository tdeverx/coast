"""A whole pack for one title with nothing picked by hand: who stands alone, who is in it, what it says, what its thing is, where it is, and its colours. It writes what family.js draws from. No title is named in here."""
import json,re,html,glob,os,sys,cv2,numpy as np,subprocess,onnxruntime as ort,collections
sys.path.insert(0,'/tmp/w/make');import colours as K
Z=sys.argv[1];I='/tmp/w/auto/';D=json.load(open(Z+'/who.json'));P=json.load(open(Z+'/pick.json'));os.makedirs(Z+'/cut',exist_ok=True);log=[]
Q=json.load(open(Z+'/title.json'));title,year,words,tag,genres,episodes=[Q[k] for k in('title','year','words','tag','genres','episodes')]
ort.set_default_logger_severity(4);so=ort.SessionOptions();so.intra_op_num_threads=4;S=ort.InferenceSession('/tmp/w/birefnet.onnx',so,providers=['CPUExecutionProvider'])
import hashlib
def matte(im):
    k='mattes/'+hashlib.md5(im.tobytes()).hexdigest()+'.npy';os.makedirs('mattes',exist_ok=True)
    if os.path.exists(k): return np.load(k).astype('f4')/255
    a=matte_(im);np.save(k,(a*255).astype('u1'));return a
def matte_(im):
    h,w=im.shape[:2];x=(cv2.resize(im[:,:,::-1],(512,512),interpolation=cv2.INTER_AREA)/255.-[.485,.456,.406])/[.229,.224,.225];y=S.run(None,{S.get_inputs()[0].name:x.astype('f4').transpose(2,0,1)[None]})[0][0,0]
    if y.min()<-.01 or y.max()>1.01: y=1/(1+np.exp(-y))
    return cv2.resize(np.clip(y,0,1),(w,h),interpolation=cv2.INTER_CUBIC).clip(0,1)
def whole(p):
    f=re.sub(r'^\d+-','',os.path.basename(p));o=f'full/{f}';os.makedirs('full',exist_ok=True)
    if not os.path.exists(o): subprocess.run(['curl','-s','-o',o,'https://image.tmdb.org/t/p/original/'+f])
    im=cv2.imread(o);k=min(1,2600/im.shape[0]);return cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_AREA) if k<1 else im
def biggest(a):
    n,l,s,_=cv2.connectedComponentsWithStats((a>.5).astype('u1'));i=1+int(s[1:,4].argmax()) if n>1 else 0;m=cv2.dilate((l==i).astype('u1'),np.ones((9,9)));return a*m
from rapidocr_onnxruntime import RapidOCR
ocr=RapidOCR()
def lettered(im,a):
    b=ocr.text_detector(im)[0];m=np.zeros(im.shape[:2],'u1')
    for q in (b if b is not None else []): cv2.fillPoly(m,[np.int32(q)],1)
    return float(((a>.5)&(m>0)).sum()/max(1,(a>.5).sum()))
# 1. Who stands alone: a cover with one small face on it, whose matte is sure, in one piece and off the edges, and wider awake in colour than the rest.
B=[]
for o in D['pictures']:
    if '/posters/' not in o['p'] and '/backdrops/' not in o['p']: continue
    f=sorted((x for x in o['faces'] if x['box'][3]/o['h']>.03),key=lambda x:-x['box'][3]);f=[x for x in f if x['box'][3]>.6*f[0]['box'][3]]
    if len(f)!=1 or f[0]['box'][3]/o['h']>.2: continue
    im=cv2.imread(o['p']);a=matte(im);m=a>.5;q=biggest(a)>.5;n=m.sum()
    if not n: continue
    ys,xs=np.where(q);h,w=m.shape;tall=(ys.max()-ys.min())/h;heads=f[0]['box'][3]/max(1,ys.max()-ys.min());edge=(q[-3:].sum()+q[:,:3].sum()+q[:,-3:].sum()+q[:3].sum())/(w+h);sure=1-((a>.1)&(a<.9)).sum()/max(1,(a>.1).sum());one=q.sum()/n;x,y,fw,fh=f[0]['box'][:4];holds=q[int(max(0,y)):int(y+fh),int(max(0,x)):int(x+fw)].mean();sat=cv2.cvtColor(im,40)[:,:,1][q].mean()/255;light=cv2.cvtColor(im,6)[q].mean()/255
    s=one*max(0,1-edge*2.5)*max(0,sure-.5)*2*holds*(heads<.24)*min(1,tall/.5)*(.3+sat)*(.2+min(.5,light))
    s*=max(0,1-12*lettered(im,a)) if s>.02 else 1
    B.append((float(s),o['p'],f[0]['who']))
B.sort(reverse=True);log.append(('stands alone',[(round(s,2),os.path.relpath(p,I)[:16],w) for s,p,w in B[:5]]))
from importlib import util
sp=util.spec_from_file_location('pick','pick.py');src=open('pick.py').read().split('names=[')[0];sys.argv=['x',Z];ns={};exec(src,ns);name=lambda i:ns['called'](D['cast'][i]) if i>=0 else None
all_=[];role=[];says=[];kinds=[]
logos=Q['logos']
def legible(p):
    im=cv2.imread(p,-1)
    if im is None or im.ndim<3 or im.shape[2]<4: return None
    a=im[:,:,3]>160;ys,xs=np.where(a)
    if len(ys)<100: return None
    px=im[a][:,:3].astype('f4');return dict(p=p,ratio=(np.ptp(xs)+1)/(np.ptp(ys)+1),light=float(cv2.cvtColor(px[None].astype('u1'),6).mean()/255),size=max(im.shape[:2]),sat=float(cv2.cvtColor(px[None].astype('u1'),40)[:,:,1].mean()/255))
L=[x for x in map(legible,logos) if x];
ink_={x['p']:np.median(K.lab(cv2.imread(x['p'],-1)[lambda i:i[:,:,3]>160][:,2::-1]) if 0 else K.lab((lambda i:i[i[:,:,3]>160][:,2::-1])(cv2.imread(x['p'],-1))),0) for x in L};agree=lambda x:sum(np.linalg.norm((ink_[x['p']]-v)*[.5,1.5,1.5])<.16 for v in ink_.values())/len(ink_)
tall=max(L,key=lambda x:agree(x)*min(1,x['light']/.45)*min(1,x['size']/900)*np.exp(-((np.log(x['ratio'])-np.log(1.6))/.6)**2)*(1+.5*min(.4,x['sat'])));wide=max(L,key=lambda x:agree(x)*min(1,x['light']/.45)*np.exp(-((np.log(x['ratio'])-np.log(7))/.7)**2));log.append(('logos',[(os.path.basename(x['p'])[:6],round(x['ratio'],1),round(x['light'],2)) for x in L],os.path.basename(tall['p'])[:6],os.path.basename(wide['p'])[:6]))
def add(k,s,**r): kinds.append(k);says.append(s);all_.append(r)
add('mark','Logo',role='logo',src=tall['p'])
alone=None
if B and B[0][0]>.1:
    im=whole(B[0][1]);a=biggest(matte(im));ys,xs=np.where(a>.3);b=[ys.min(),ys.max()+1,xs.min(),xs.max()+1];cv2.imwrite(Z+'/cut/figure.png',np.dstack([im,(a*255).astype('u1')])[b[0]:b[1],b[2]:b[3]]);alone=name(B[0][2])
# 2. Who is in it: the ones who matter most, without the one who already stands alone.
def bust(n,k):
    for s,p,(x,y,w,h),W,H in P['N'][n]:
        im=whole(p);z=im.shape[1]/W;x,y,w,h=[v*z for v in(x,y,w,h)];cx=x+w/2;a,b=int(max(0,y-1.0*h)),int(min(im.shape[0],y+3.4*h));c,d=int(max(0,cx-2.1*h)),int(min(im.shape[1],cx+2.1*h));q=im[a:b,c:d];m=biggest(matte(q));fx,fy=int(cx-c),int(y-a);col=m[:,max(0,fx-int(w/4)):fx+int(w/4)].mean(1)>.5
        held=m[fy:int(fy+h),int(fx-w/2):int(fx+w/2)].mean();low=(m[int(min(len(m)-1,fy+2.3*h))]>.5).sum()/h
        if held<.9 or not col.any() or low<1.1: log.append((n,'passed over',os.path.relpath(p,I)[:16],round(float(held),2),round(float(low),1)));continue
        top=int(np.argmax(col));g=cv2.cvtColor(q,6)[fy:int(fy+h),int(fx-w/2):int(fx+w/2)].mean();gain=np.clip(118/g,1,1.9);q=(255*(q/255.)**(1/ (1+.55*(gain-1)))).clip(0,255).astype('u1');cv2.imwrite(f'{Z}/cut/who{k}.png',np.dstack([q,(m*255).astype('u1')]));log.append((n,os.path.relpath(p,I)[:16],round(s,2),'lit',round(float(gain),2)))
        return dict(src=f'/tmp/w/auto/{Z}/cut/who{k}.png',head=[fx/q.shape[1],top/q.shape[0],(fy+h-top)/q.shape[0]])
k=0
for n in P['order']:
    if n==alone or k==3 or P['N'].get(n,[[0]])[0][0]<.15: continue
    b=bust(n,k)
    if b: k+=1;add(f'who{k}',n,role='who',name=n,**b)
if alone or (B and B[0][0]>.1): add('figure',alone or 'On its own',role='figure',src='/tmp/w/auto/'+Z+'/cut/figure.png')
# 3. What it says: its tagline if it is short enough to read on a sticker.
short=lambda x:2<=len(x.split())<=7 and len(x)<=38
line=tag if short(tag) else next((e for e in sorted(episodes,key=len) if short(e)),None);log.append(('words',tag,line))
if line: add('words','Its tagline' if line==tag else 'An episode',role='words',text=line)
# 4. Its thing: the first object its tags ask for, with the episode that mentions it on the label.
THINGS=[('tape',r'interview|podcast|recording|journalis|cassette|radio',r'tape|record|listen')]
for kind,r,says_ in THINGS:
    hit=next((w for w in words if re.search(r,w)),None)
    if hit: e=next((e for e in episodes if re.search(says_,e,re.I) and len(e)<46),None) or next((e for e in sorted(episodes,key=len) if short(e)),title);add('tape','The tape',role=kind,logo=wide['p'],text=e);log.append(('thing',hit,e));break
# 5. Where it is: the first wide picture with nobody's face on it that has a bright sky over something dark, cut where the dark stands highest.
at=next((w.split(',')[0].title() for w in words if ',' in w),None);best=None
for o in D['pictures']:
    if '/backdrops/' not in o['p'] or any(f['box'][3]/o['h']>.03 for f in o['faces']): continue
    g=cv2.cvtColor(cv2.imread(o['p']),6);g=cv2.resize(g,(320,180),interpolation=cv2.INTER_AREA).astype('f4');T=cv2.threshold(g.astype('u1'),0,255,cv2.THRESH_OTSU)[0];d=g<T;gap=(g[~d].mean()-g[d].mean())/255;up=1-d[:60].mean();lo=d[120:].mean();flat=1-min(1,g[:60].std()/60);s=(.3+up)*lo*(.15+gap)*np.exp(-(g[:60].std()/24)**2)
    if best is None or s>best[0]: best=(float(s),o['p'],d)
if best:
    # what stands out is the column of dark that reaches highest from the ground, near enough to the middle to have sky on both sides
    g=cv2.cvtColor(cv2.resize(cv2.imread(best[1]),(320,180),interpolation=cv2.INTER_AREA),6);d=g<np.quantile(g,.3);n,l,st,_=cv2.connectedComponentsWithStats(d.astype('u1'));base=set(l[150:].ravel())-{0};d=np.isin(l,list(base));d[:14]=0;wpx=int(180*.85);top=np.array([d[:,x].argmax() if d[:,x].any() else 180 for x in range(320)],'f4');sky=np.array([np.median(top[max(0,x-45):x+45])-top[max(0,x-3):x+4].max() for x in range(320)])*.5-top;sky[:wpx//2]=sky[-wpx//2:]=-9999;x=int(np.clip(sky.argmax()-wpx/2,0,320-wpx));im=whole(best[1]);cv2.imwrite(Z+'/cut/place.jpg',im);add('place',at or 'A place from it',role='place',src='/tmp/w/auto/'+Z+'/cut/place.jpg',crop=[x/320,.08,wpx/320,.85],round=[title,at or str(year)]);log.append(('place',os.path.relpath(best[1],I)[:16],at,round(x/320,2)))
# 6. Its colours: what all its covers together are made of, so that one blue cover can't turn a red show blue.
src=[(p,1.) for p in Q['posters']+Q['seasons']]+[(tall['p'],3.)]
pal,X,W=K.sample(src);m,why=K.mood(pal);r,vs=K.choose(pal,m);main=vs[0];C=K.C
im=cv2.imread(tall['p'],-1);px=K.lab(im[im[:,:,3]>160][:,2::-1]);px=px[(px[:,0]>.5)];lg=np.median(px,0) if len(px)>200 else r['light']
ground=K.to(main,np.clip(main[0],.36,.5),max(C(main),.06) if m!='bw' else None);metal=K.to(lg,np.clip(lg[0],.7,.8),min(.1,C(lg)*1.25));style=dict(ground=K.hexed(ground),deep=K.hexed(K.to(ground,.22,C(ground)*.55)),line=K.hexed(metal),paper=K.hexed(K.to(metal,.93,.035)),ink=K.hexed(K.to(r['dark'],.15,.012)))
# 7. What it is about picks the lettering, the shape and the small drawings, from the tables that are settled once for every title.
w=open('/tmp/w/make/when.py').read();ns={};exec('import re\n'+re.search(r'^THEMES=.*$',w,re.M)[0],ns);themes=[k for k,_,r_ in ns['THEMES'] if re.search(r_,' | '.join(words),re.I)]
SHAPE=dict(vampire='coffin',ghost='coffin',zombie='coffin',royal='shield',dragon='shield',witch='arch',love='heart',space='hexagon',robot='hexagon',cyber='hexagon',detective='keyhole',hero='burst',school='badge');FONT=dict(vampire='Rocker');style.update(theme=themes[0] if themes else None,shape=next((SHAPE[k] for k in themes if k in SHAPE),'circle'),font=next((FONT[k] for k in themes if k in FONT),'Abril'));log.append(('mood',m,'themes',themes,'style',style))
json.dump(dict(style=style,all=all_,names=kinds,says=says,title=dict(title=title,medium=Q['medium'],year=year,mood=m),pulled=[[K.hexed(c),round(s,3)] for c,s in pal]),open(Z+'/family.json','w'),indent=1)
for l in log: print(*l)
