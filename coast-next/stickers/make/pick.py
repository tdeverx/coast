"""The best picture of everyone who matters, by what makes a good cutout: a large, bright, sharp face that looks this way, with its shoulders on the picture and nobody else in front of it."""
import sys;Z=sys.argv[1]
import json,cv2,numpy as np,re,os,sys
D=json.load(open(Z+'/who.json'));cast=D['cast']
def called(c):
    """The name people say: of several parts, the one the character plays longest; then without surname, title or quotes."""
    parts=[(int(m[2]),m[1].strip()) for m in re.finditer(r'([^,(]+?)\s*\((\d+) Episodes?\)',c['as_'])] or [(1,c['as_'])];n=max(parts)[1];q=re.search(r"['\"](\w+)['\"]",n);return q[1] if q else re.sub(r'^(The|Real|Dr\.?|Mr\.?|Mrs\.?) ','',n).split()[0]
names=[called(c) for c in cast];N={}
for o in D['pictures']:
    im=None
    for j,f in enumerate(o['faces']):
        if f['who']<0: continue
        x,y,w,h,*l=f['box'];l=np.array(l).reshape(5,2)
        up=y/h;down=(o['h']-y-h)/h;side=min(x,o['w']-x-w)/h
        ahead=1-min(1,abs((l[2,0]-l[0,0])-(l[1,0]-l[2,0]))/(abs(l[1,0]-l[0,0])+1e-6));tilt=abs(np.arctan2(l[1,1]-l[0,1],l[1,0]-l[0,0]))
        near=sum(1 for i,g in enumerate(o['faces']) if i!=j and abs(g['box'][0]+g['box'][2]/2-x-w/2)<1.7*h and -1.2*h<g['box'][1]-y<2.6*h)
        if im is None: im=cv2.imread(o['p'])
        q=im[max(0,int(y)):int(y+h),max(0,int(x)):int(x+w)]
        if q.size<300: continue
        g=cv2.cvtColor(q,6);light=g.mean();k=cv2.resize(g,(96,96),interpolation=cv2.INTER_AREA);sharp=cv2.Laplacian(k,cv2.CV_64F).var();hs=cv2.cvtColor(q,40)[:,:,1].mean()
        px=h*(2000/780 if 1 else 1)  # the same picture as it was uploaded
        s=min(1,px/420)*(.35+.65*ahead)*min(1,max(.05,up/.45))*min(1,max(.05,down/1.9))*min(1,max(.1,side/.55))*.35**near*np.exp(-((light-128)/55)**2)*min(1,sharp/350)*np.exp(-(tilt/.35)**2)*(.7+.3*min(1,(f['score']-.36)/.25))
        N.setdefault(names[f['who']],[]).append((float(s),o['p'],[x,y,w,h],o['w'],o['h']))
for n in N: N[n].sort(reverse=True)
# who matters: how often they are on the artwork, and how long they are in it
eps={};[eps.__setitem__(n,max(eps.get(n,0),c['n'])) for n,c in zip(names,cast)]
weight={n:len({p for _,p,*_ in v})**.5*eps[n]**.5*(v[0][0]**.25) for n,v in N.items()};order=sorted(weight,key=weight.get,reverse=True);print([(n,round(weight[n],1),round(N[n][0][0],2)) for n in order])
json.dump(dict(order=order,N={n:N[n][:12] for n in order[:6]}),open(Z+'/pick.json','w'))
T=[]
for n in order[:6]:
    r=[]
    for s,p,(x,y,w,h),W,H in N[n][:7]:
        im=cv2.imread(p);a,b=int(max(0,y-.8*h)),int(min(H,y+3.2*h));c,d=int(max(0,x+w/2-1.6*h)),int(min(W,x+w/2+1.6*h));q=cv2.resize(im[a:b,c:d],(200,250));cv2.putText(q,f'{n} {s:.2f}',(4,16),0,.5,(0,255,255),1);cv2.putText(q,os.path.relpath(p,'/tmp/w/iv')[:14],(4,244),0,.45,(0,255,255),1);r.append(q)
    while len(r)<7: r.append(np.zeros((250,200,3),'u1'))
    T.append(np.hstack(r))
cv2.imwrite(Z+'/pick.jpg',np.vstack(T))
