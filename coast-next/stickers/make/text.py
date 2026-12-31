import cv2,json
from rapidocr_onnxruntime import RapidOCR
d=RapidOCR();out={}
P=json.load(open('/tmp/w/pool.json'));P=P+[dict(id=p['id']+'@wide',poster=p['wide']) for p in P if p['wide'] and p['poster']]
out=json.load(open('/tmp/w/text.json'))
for p in P:
    if p['id'] in out or not p['poster']: continue
    im=cv2.imread(p['poster']);k=2 if im.shape[0]<600 else 1;im=cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC)
    boxes=d.text_detector(im)[0]
    h,w=im.shape[:2];out[p['id']]=[[[float(x)/w,float(y)/h] for x,y in b] for b in (boxes if boxes is not None else [])]
json.dump(out,open('/tmp/w/text.json','w'));print(len(out),sum(bool(v) for v in out.values()))
