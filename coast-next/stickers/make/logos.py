"""Every logo as one picture, every border drawn on one of them, and what logo.js has to know about each. Titles and logos stay outside the repository."""
import json,math
from PIL import Image
S='/tmp/w/site-data/';D=json.load(open('/tmp/w/logo/titles.json'));A=D['all'];first=[t['id'] for t in D['test']];A.sort(key=lambda t:first.index(t['id']) if t['id'] in first else 99);w,h,n=420,280,8
W=Image.new('RGBA',(w*n,h*math.ceil(len(A)/n)));out=[]
for i,t in enumerate(A):
    im=Image.open(t['logo']).convert('RGBA');im=im.crop(im.getbbox());k=min(w/im.width,h/im.height,1);im=im.resize((max(1,round(im.width*k)),max(1,round(im.height*k))),Image.LANCZOS);W.paste(im,(i%n*w,i//n*h));out.append(dict(name=t['name'],size=[im.width,im.height],**{k:t[k] for k in('year','theme','also','genres','set','was','told','picked') if t.get(k)}))
W.save(S+'logos.webp',quality=90);d=json.load(open(S+'data.json'));E=json.load(open('/tmp/w/logo/edges.json'));d['logos']=dict(all=out,shown=len(first),across=n,cell=[w,h],edges=[dict(name=e['name'],on=e['title'],own=e['own']) for e in E],themes=json.load(open('/tmp/w/themes.json')),stuff=json.load(open('/tmp/w/logo/stuff.json')));json.dump(d,open(S+'data.json','w'));print(len(out),W.size)
s=300;T=Image.new('RGBA',(12*s,9*s))
for i in range(9):
    for j in range(12): T.paste(Image.open(f'/tmp/w/logo/test/{i}-{j}.png').resize((s,s),Image.LANCZOS),(j*s,i*s))
T.save(S+'takes.webp',quality=88)
r=-(-len(E)//10);X=Image.new('RGBA',(10*s,r*s))
for i,e in enumerate(E): X.paste(Image.open(f"/tmp/w/logo/edges/{e['name']}.png").resize((s,s),Image.LANCZOS),(i%10*s,i//10*s))
X.save(S+'edges.webp',quality=86);print(len(E),sum('was' in t for t in A))
# The subtle takes, a line each, and one logo in every material.
Y=Image.new('RGBA',(12*s,5*s))
for i in range(5):
    for j in range(12): Y.paste(Image.open(f'/tmp/w/logo/calm/{i+1}-{j}.png').resize((s,s),Image.LANCZOS),(j*s,i*s))
Y.save(S+'calm.webp',quality=90);G=d['logos']['stuff'];V=Image.new('RGBA',(6*s,-(-len(G)//6)*s))
for i in range(len(G)): V.paste(Image.open(f'/tmp/w/logo/stuff/{i}.png').resize((s,s),Image.LANCZOS),(i%6*s,i//6*s))
V.save(S+'stuff.webp',quality=90)
