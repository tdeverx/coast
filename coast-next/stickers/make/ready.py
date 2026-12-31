"""The pictures Jellyfin already has cut out ("Art", mostly Fanart's clearart), each given to its title in the plan. Glow and specks go. Where the name stands apart from who is on it, that one is kept by itself too. Needs /tmp/w/ready/list.json and the numbered pictures beside it; numbers in /tmp/w/ready/skip.json are left out."""
import json,cv2,numpy as np,re,os
from rapidocr_onnxruntime import RapidOCR
R='/tmp/w/ready/';os.makedirs('/tmp/w/in',exist_ok=True);see=RapidOCR().text_detector
L=json.load(open(R+'list.json'));L=L.get('items',L) if isinstance(L,dict) else L;plan=json.load(open('/tmp/w/plan.json'));skip=json.load(open(R+'skip.json')) if os.path.exists(R+'skip.json') else []
key=lambda s:re.sub('[^a-z0-9]','',(s or '').lower())
def words(i,a):
    """Where there is lettering: looked for on two grounds, since white letters vanish on white."""
    h,w=a.shape;T=np.zeros((h,w),'u1');m=(a/255)[:,:,None]
    for ground in (40,215):
        for b in (lambda b:b if b is not None else [])(see((i[:,:,:3]*m+ground*(1-m)).astype('u1'))[0]): cv2.fillPoly(T,[np.array(b,'i4')],1)
    return T>0
def alone(i,a):
    """Who is on it without the name, or nothing if the two touch."""
    solid=(a>127).astype('u1');T=words(i,a);k,lab,st,_=cv2.connectedComponentsWithStats(solid);n=np.bincount(lab.ravel(),minlength=k);t=np.bincount(lab[T],minlength=k)/np.maximum(n,1)
    who=[j for j in range(1,k) if t[j]<.12 and n[j]>.03*a.size]
    if not who or not any(t[j]>.5 for j in range(1,k) if j not in who) or any(n[j]>.03*a.size and t[j]<.4 for j in range(1,k) if j not in who): return None
    m=np.isin(lab,who);far=cv2.dilate(m.astype('u1'),np.ones((15,15)))>0;near=[j for j in range(1,k) if j not in who and t[j]<.12 and far[lab==j].any()]
    m=np.isin(lab,who+near)
    # a letter that still touches them would come along
    if (T&m).sum()>.006*m.sum(): return None
    return a*(cv2.dilate(m.astype('u1'),np.ones((3,3)))>0)
def save(i,a,f):
    ys,xs=np.nonzero(a>127);i=i.copy();i[:,:,3]=a.astype('u1');cv2.imwrite(f,i[ys.min():ys.max()+1,xs.min():xs.max()+1])
for p in plan: p.pop('ready',None);p.pop('who',None)
out=[]
for l in L:
    n=f"{int(l['number']):03d}"
    if int(n) in skip: continue
    i=cv2.imread(R+n+'.webp',-1)
    if i is None or i.ndim<3 or i.shape[2]<4: print('no alpha',l['title']);continue
    a=i[:,:,3].astype('f4');a=np.clip((a-70)*255/110,0,255);solid=(a>127).astype('u1')
    # specks and sparks far smaller than the picture would each get an edge of their own
    k,lab,st,_=cv2.connectedComponentsWithStats(cv2.dilate(solid,np.ones((9,9))));big=max(st[1:,4]) if k>1 else 0;a=a*np.isin(lab,[j for j in range(1,k) if st[j,4]>big*.006])
    if not (a>127).any(): print('empty',l['title']);continue
    save(i,a,f'/tmp/w/in/ready-{n}.png');w=alone(i,a)
    if w is not None: save(i,w,f'/tmp/w/in/who-{n}.png')
    y=str(l.get('year') or '');kind='Shows' if str(l.get('kind','')).lower() in('series','show','shows') else 'Movies'
    hit=[p for p in plan if p['medium']==kind and (key(p['title']).startswith(key(l['title'])) or key(l['title']).startswith(key(p['title']))) and (str(p['year'])==y)]
    for p in hit[:1]:
        p['ready']=f'../in/ready-{n}.png'
        if w is not None: p['who']=f'../in/who-{n}.png'
    out.append(dict(n=n,title=l['title'],group=l.get('group'),pool=hit[0]['id'] if hit else None,who=w is not None))
json.dump(plan,open('/tmp/w/plan.json','w'));json.dump(out,open('/tmp/w/ready.json','w'))
print(len(out),'with a title here',sum(1 for o in out if o['pool']),'alone',sum(o['who'] for o in out))
