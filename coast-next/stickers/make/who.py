"""Who is in each picture: every face in a title's own artwork against the photos of the people in its cast. Only ever this title's own cast."""
import cv2,re,os,subprocess,json,glob,numpy as np,html,sys
Z=sys.argv[1];I='/tmp/w/iv/';Q=json.load(open(Z+'/title.json'));cast=Q['cast'][:14]
det=cv2.FaceDetectorYN.create(I+'face_detection_yunet_2023mar.onnx','',(320,320),.75);rec=cv2.FaceRecognizerSF.create(I+'face_recognition_sface_2021dec.onnx','')
def faces(im):
    h,w=im.shape[:2];k=min(1,1100/max(h,w));x=cv2.resize(im,None,fx=k,fy=k);det.setInputSize((x.shape[1],x.shape[0]));_,f=det.detect(x);f=[] if f is None else f
    return [(rec.feature(rec.alignCrop(x,a)).copy(),(a/k),float(a[14])) for a in f]
for c in cast:
    c['F']=[]
    for p in c.get('photos') or [c.get('photo') or '']:
        m=cv2.imread(p) if p else None;f=faces(m) if m is not None else []
        if f: c['F'].append(max(f,key=lambda a:a[1][2])[0])
out=[]
for p in Q['posters']+Q['backdrops']+Q['seasons']+Q['stills']:
    im=cv2.imread(p)
    if im is None: continue
    r=[]
    for v,b,q in faces(im):
        M=sorted(((max(rec.match(v,f,cv2.FaceRecognizerSF_FR_COSINE) for f in c['F']),i) for i,c in enumerate(cast) if c['F']),reverse=True);m=M+[(0,-1)]*2;r.append(dict(box=[float(x) for x in b[:14]],sure=round(q,2),who=m[0][1] if m[0][0]>=.363 and m[0][0]-m[1][0]>.06 else -1,score=round(m[0][0],3),v=v.flatten().tolist()))
    out.append(dict(p=p,w=im.shape[1],h=im.shape[0],faces=r))
import collections
print(len(out),'pictures',sum(len(o['faces']) for o in out),'faces');print(collections.Counter(cast[f['who']]['as_'] if f['who']>=0 else '?' for o in out for f in o['faces']))
json.dump(dict(cast=[{k:v for k,v in c.items() if k!='F'} for c in cast],pictures=out),open(Z+'/who.json','w'))
