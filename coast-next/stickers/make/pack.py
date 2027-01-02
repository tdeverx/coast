"""Which titles stand on the page: ten of every medium by a fixed draw, every title without any picture, and some more with a ready-made cutout. Then the pictures, by number."""
import json,random,shutil,os,glob
from PIL import Image,ImageOps
S='/tmp/w/site-data/';KEPT={n:open(S+n,'rb').read() for n in('versions.webp','finishes.webp') if os.path.exists(S+n)};shutil.rmtree(S,ignore_errors=True);os.makedirs(S)
plan={p['id']:p for p in json.load(open('/tmp/w/plan.json'))};made=json.load(open('/tmp/w/made.json'));KEEP=json.load(open('/tmp/w/left-out.json')) if os.path.exists('/tmp/w/left-out.json') else []
r=random.Random(31);pick=[]
for m in ['Movies','Shows','Games','Comics','Music','Books']:
    ids=sorted(i for i,p in plan.items() if p['medium']==m and i not in KEEP and (p.get('art') or p.get('logo')));seen=set();r.shuffle(ids);n=0
    for i in ids:
        if plan[i]['short'] in seen: continue
        seen.add(plan[i]['short']);pick.append(i);n+=1
        if n==10: break
poor=[i for i,p in plan.items() if not p.get('art')]
# those with a ready-made cutout come last, so the numbers before them stay what they were
PACKS=json.load(open('/tmp/w/packs.json'));R=json.load(open('/tmp/w/ready.json'));late=[i for i,p in plan.items() if p.get('ready') and p['medium']=='Shows' and i not in pick and i not in KEEP];more=[i for i,p in plan.items() if p.get('ready') and i not in pick and i not in KEEP and i not in late];r2=random.Random(31);r2.shuffle(more);more.sort(key=lambda i:not plan[i].get('who'))
RULES=json.load(open('/tmp/w/rules.json'));on=set(pick+poor+more[:14]+late);also=[i for i,_ in RULES if i not in on];ABOUT=json.load(open('/tmp/w/themes.json'))
for n,b in KEPT.items(): open(S+n,'wb').write(b)
shutil.copy('/tmp/w/examples.webp',S);shutil.copy('/tmp/w/rules.webp',S)
out=[]
for n,i in enumerate(pick+[i for i in poor if i not in pick]+more[:14]+late+also):
    p=plan[i];shutil.copy(f'/tmp/w/out/{i}.webp',f'{S}{n}.webp');out.append(dict(name=p['title'],medium=p['medium'],year=p['year'],kinds=made[i]['names'],age=p['age'],about=[ABOUT[k] for k in p['themes']],by=made[i]['chose'],**({'when':p['when']} if p.get('when') else {}),**({'genre':p['genres'][0]} if p['genres'] else {}),pack=PACKS[i],mood=p['mood'],picked=[p[k] for k in('ground','pop','third','light','dark')],foil=p['foil'],pulled=[[c,max(1,round(s*1000))] for c,s in p['pulled']],from_=[k for k,_ in p['sources']],**({'poor':1} if i in poor else {})))
# The settled pack stands last, as a title of its own whose kinds are what is in it.
FAM=json.load(open('/tmp/w/family.json'));st=FAM['style'];shutil.copy('/tmp/w/out/family.webp',f'{S}{len(out)}.webp');shutil.copy('/tmp/w/family.webp',S);plan['family']=dict(FAM['title'],sources=FAM['sources']);at=len(out)
out.append(dict(name=FAM['title']['title'],medium=FAM['title']['medium'],year=FAM['title']['year'],kinds=FAM['names'],pack=FAM['names'],family=FAM['says'],age=0,about=FAM['title']['about'],when=FAM['title']['when'],genre=FAM['title']['genre'],by='theme',mood=FAM['title']['mood'],picked=[st[k] for k in('ground','line','deep','paper','ink')],foil=[st['ground'],st['line'],'#7a1fa0'],pulled=FAM['pulled'],from_=[k for k,_ in FAM['sources']]))
# What each was sampled from, small: one line a title, in the order cover, wide, logo, cutout.
A=Image.new('RGBA',(4*180,120*len(out)));NAMES=['cover','wide','logo','cutout'];order=pick+[i for i in poor if i not in pick]+more[:14]+late+also+['family']
for n,i in enumerate(order):
    for j,(k,f) in enumerate(plan[i]['sources']):
        im=Image.open(f).convert('RGBA');im=im.crop(im.getbbox() or (0,0,*im.size));im.thumbnail((172,120));A.paste(im,(j*180+(180-im.width)//2,n*120+(120-im.height)//2))
A.save(S+'from.webp',quality=82)
V=[(i,p['verdict'],p.get('wide')) for i,p in plan.items() if p.get('verdict') and not p.get('ready')]
ok=[i for i,v,w in V if v['ok']];wide=[i for i,v,w in V if not v['ok'] and w and w['ok']];bad=[(i,v) for i,v,w in V if not v['ok'] and not(w and w['ok'])]
def tiles(ids,f,name,n=200,cols=10):
    W=Image.new('RGBA',(n*cols,n*max(1,-(-len(ids)//cols))))
    for j,i in enumerate(ids):
        im=f(i).convert('RGBA');im.thumbnail((n-8,n-8));W.paste(im,(j%cols*n+(n-im.width)//2,j//cols*n+(n-im.height)//2))
    W.save(S+name,quality=86);return len(ids)
def cutof(i):
    k=made[i]['names'].index('cutout');return Image.open(f'/tmp/w/out/{i}.webp').crop((k%4*420,k//4*420,k%4*420+420,k//4*420+420))
clean=[i for i in ok+wide if i not in KEEP];tiles(clean,cutof,'clean.webp')
fails=[b for b in bad if b[0] not in KEEP];r.shuffle(fails);some=fails[:20];tiles([i for i,_ in some],lambda i:Image.open(plan[i]['art'].replace('..','/tmp/w')),'failed.webp')
tiles([o['n'] for o in R],lambda n:Image.open(f'/tmp/w/out/ready-{n}.webp'),'ready.webp',260,8);W2=[o for o in R if o['who']];tiles([o['n'] for o in W2],lambda n:Image.open(f'/tmp/w/out/who-{n}.webp'),'who.webp')
import collections
why=collections.Counter(v['why'][0] for _,v in bad)
took=collections.defaultdict(list)
for m in made.values():
    for k,t in m['took'].items(): took[k].append(t)
med=lambda l:sorted(l)[len(l)//2]
times={k:round(med(v)) for k,v in took.items()};ta,tb=json.load(open('/tmp/w/models.json'));q=json.load(open('/tmp/w/alone.json'));times={k:round(q.get(k,v)) for k,v in times.items()}
plan.pop('family');chose=collections.Counter(made[i]['chose'] for i in plan)
json.dump(dict(titles=out,said=dict(set=sum(p.get('set') not in(None,'many') for p in plan.values()),many=sum(p.get('set')=='many' for p in plan.values()),about=sum(bool(p['themes']) for p in plan.values()),**chose),rules=[dict(at=order.index(i),says=s) for i,s in RULES],ready=[o['title'] for o in R],who=[o['title'] for o in W2],clean=[plan[i]['title'] for i in clean],failed=[[plan[i]['title'],v['why'][0]] for i,v in some],count=dict(covers=len(V),cover=len(ok),wide=len(wide),tried=sum(1 for _,v,w in V if not v['ok'] and w),why=why.most_common()),times=times,models=[ta,tb],all=len(plan),shows=dict(all=sum(p['medium']=='Shows' for p in plan.values()),full=sum(p['medium']=='Shows' and len(PACKS[i])>6 for i,p in plan.items())),examples=json.load(open('/tmp/w/examples.json')),versions=[dict(at=at,on=['plain','shiny','holo','gold','glow','plain~print','holo~print','gold~print'])]+[dict(at=next(n for n,o in enumerate(out) if o['name']==name),on=['plain','shiny','holo','gold','glow','plain~print','holo~print','gold~print']) for name in json.load(open('/tmp/w/shown.json'))],stickers=sum(len(m['names']) for m in made.values())),open(S+'data.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(out),len(ok),len(wide),len(V),why,times,ta,tb,sum(os.path.getsize(f) for f in glob.glob(S+'*'))/1e6)
