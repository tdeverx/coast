"""Everything a sticker is made from, worked out from a title's own artwork. No title is named in here."""
import json,sys,os,re,numpy as np,cv2,time
from scipy import ndimage as nd
O='/tmp/w/';text=json.load(open(O+'text.json'));pool=json.load(open(O+'pool.json'))
RULES=dict(small=.045,big=.78,sure=.80,alone=.92,agree=.82,sides=.30,top=.12,words=.05)
def cutout(p,key,boxes,w,h):
    """Every figure either model finds is judged by itself, and the largest one that passes everything is the sticker."""
    H=1000 if h>w else 700;W=round(w*H/h);r=RULES
    if not all(os.path.exists(f'{O}m{k}/{key}.png') for k in 'ab'): return None
    M=[cv2.resize(cv2.imread(f'{O}m{k}/{key}.png',0).astype('f4')/255,(W,H),interpolation=cv2.INTER_CUBIC) for k in 'ab']
    T=np.zeros((H,W),'u1')
    for q in boxes: cv2.fillPoly(T,[np.array([[x*W,y*H] for x,y in q],'i4')],1)
    T=T.astype(bool);found=[]
    for k,(a,b) in enumerate((M,M[::-1])):
        l,n=nd.label(a>.5)
        if not n: continue
        s=nd.sum(np.ones_like(l),l,range(1,n+1))
        for i in np.argsort(-s)[:5]:
            size=s[i]/(W*H)
            if size<.02: break
            m=l==i+1;near=cv2.dilate(m.astype('u1'),np.ones((25,25)))>0;other=(b>.5)&near
            v=dict(model='ab'[k],size=float(size),sure=float((m&(a>.9)).sum()/max(1,(near&(a>.12)).sum())),agree=float((m&other).sum()/max(1,(m|other).sum())) if other.sum()>.03*m.sum() else None,sides=float(max(m[:,:3].any(1).mean(),m[:,-3:].any(1).mean())),top=float(m[:4].any(0).mean()),words=float((T&m).sum()/m.sum()))
            why=[]
            if size<r['small']: why.append('too small')
            if size>r['big']: why.append('fills the cover')
            if v['sure']<(r['sure'] if v['agree'] is not None else r['alone']): why.append('a vague edge')
            if v['agree'] is not None and v['agree']<r['agree']: why.append('two models disagree')
            if v['sides']>r['sides'] or v['top']>r['top']: why.append('cut off by the cover')
            if v['words']>r['words']: why.append('lettering across it')
            v.update(why=why,ok=not why);found.append((v,m,a))
    if not found: return dict(size=0.,why=['nothing stands out'],ok=False)
    v,m,a=max(found,key=lambda f:(f[0]['ok'],f[0]['size']*(f[0]['agree'] or .8)))
    v['mask']=np.clip((a-.36)/.28,0,1)*(cv2.dilate(m.astype('u1'),np.ones((7,7)))>0);return v
def upscale(rgb,least):
    h,w=rgb.shape[:2];k=max(1,least/h);big=np.ascontiguousarray(cv2.resize(rgb,(round(w*k),round(h*k)),interpolation=cv2.INTER_LANCZOS4))
    return cv2.bilateralFilter(big,5,14,3) if k>1.5 else big
def lift(out,p,big,v):
    ma=v['mask'];H,W=ma.shape;ys,xs=np.nonzero(ma>.5);y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    cv2.imwrite(f'in/{p["id"]}-cut.png',np.dstack([cv2.resize(big,(W,H))[y0:y1,x0:x1,::-1],(ma[y0:y1,x0:x1]*255).astype('u1')]));out['cut']=f'../in/{p["id"]}-cut.png'
def run(p):
    out={k:p.get(k) for k in('id','medium','kind','title','year','runtime','cert','genres','by','pages','series')}
    t=re.sub(r'\s*\((Part|Vol)[^)]*\)','',p['title']);m=re.search(r'\bPart (\d+)',p['title']);out['part']=m and int(m[1]) or None
    s=re.sub(r'\s*\([^)]*\)\s*$','',re.sub(r'\s*Part \d+$','',t)).strip() or p['title'];out['short']=(s.split(':')[0] if len(s)>26 and ':' in s and len(s.split(':')[0])>3 else s)
    at=time.time()
    if p['poster']:
        rgb=cv2.imread(p['poster'],1)[:,:,::-1];h,w=rgb.shape[:2];big=upscale(rgb,1000);focus=[.5,.42]
        v=cutout(p,p['id'],text[p['id']],w,h)
        if v and 'mask' in v:
            if v['size']<.8: ys,xs=np.nonzero(v['mask']>.5);focus=[float(xs.mean()/v['mask'].shape[1]),float(np.quantile(ys,.3)/v['mask'].shape[0])];out['head']=max(0.,float(ys.min()/v['mask'].shape[0])-.02)
            if v['ok']: lift(out,p,big,v)
        out['verdict']=v and {k:x for k,x in v.items() if k!='mask'}
        if v and not v['ok'] and p['wide'] and p['id']+'@wide' in text:
            wide=cv2.imread(p['wide'],1)[:,:,::-1];u=cutout(p,p['id']+'@wide',text[p['id']+'@wide'],wide.shape[1],wide.shape[0])
            if u:
                if u['ok']: lift(out,p,upscale(wide,700),u)
                out['wide']={k:x for k,x in u.items() if k!='mask'}
        cv2.imwrite(f'in/{p["id"]}-art.png',big[:,:,::-1]);out['art']=f'../in/{p["id"]}-art.png';out['focus']=focus;out['text']=[[min(x for x,_ in q),min(y for _,y in q),max(x for x,_ in q),max(y for _,y in q)] for q in text[p['id']]]
    elif p['wide']:
        rgb=cv2.imread(p['wide'],1)[:,:,::-1];cv2.imwrite(f'in/{p["id"]}-art.png',rgb[:,:,::-1]);out['art']=f'../in/{p["id"]}-art.png';out['focus']=[.5,.45]
    if p['logo']:
        l=cv2.imread(p['logo'],-1)
        if l is not None and l.ndim==3 and l.shape[2]==4 and (l[:,:,3]>40).any():
            a=l[:,:,3];ys,xs=np.nonzero(a>40);l=l[ys.min():ys.max()+1,xs.min():xs.max()+1];cv2.imwrite(f'in/{p["id"]}-logo.png',l);out['logo']=f'../in/{p["id"]}-logo.png'
    out['prep']=time.time()-at;return out
if __name__=='__main__':
    ids=sys.argv[1:];P=[p for p in pool if not ids or p['id'] in ids];r=[run(p) for p in P];json.dump(r,open('plan.json','w'));print(len(r))
