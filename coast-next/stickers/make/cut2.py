import sys,json,time,numpy as np,cv2,os
import onnxruntime as ort
ort.set_default_logger_severity(4)
which=sys.argv[1];o=ort.SessionOptions();o.intra_op_num_threads=2;o.enable_cpu_mem_arena=False
s=ort.InferenceSession('/tmp/w/'+('birefnet' if which=='a' else 'isnet_medium')+'.onnx',o,providers=['CPUExecutionProvider']);n=512 if which=='a' else 1024
P=json.load(open('pool.json'));P=P+[dict(id=p['id']+'@wide',poster=p['wide']) for p in P if p['wide'] and p['poster']]
for p in P:
    f=f'm{which}/{p["id"]}.png'
    if not p['poster'] or os.path.exists(f): continue
    im=cv2.imread(p['poster'],cv2.IMREAD_COLOR)[:,:,::-1];x=cv2.resize(im,(n,n),interpolation=cv2.INTER_CUBIC).astype('f4')
    x=(x/255-[.485,.456,.406])/[.229,.224,.225] if which=='a' else (x-128)/256
    t=time.time();y=s.run(None,{s.get_inputs()[0].name:x.astype('f4').transpose(2,0,1)[None]})[0][0,0]
    if y.min()<-.01 or y.max()>1.01:y=1/(1+np.exp(-y))
    cv2.imwrite(f,(np.clip(y,0,1)*255).astype('u1'));open(f'time_{which}.txt','a').write(f'{time.time()-t:.3f}\n')
