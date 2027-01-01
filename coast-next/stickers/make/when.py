"""When a title is set and what it is about, from the categories it is filed under (era/wiki.py asked for them; Coast would read the tags it keeps already). Writes `set`, `when`, `themes` and `age` into the plan. Never guesses when something is set from when it came out."""
import json,re,collections
W='/tmp/w/';plan=json.load(open(W+'plan.json'));wiki=json.load(open(W+'era/wiki.json'))
# An era is a stretch of time with a lettering of its own. What is set in our own time needs none.
ERAS=[('stone',-10**6,-3000,'the Stone Age'),('ancient',-3000,500,'antiquity'),('medieval',500,1500,'the Middle Ages'),('sail',1500,1830,'the age of sail'),('century19',1830,1910,'the 19th century'),('deco',1910,1940,'the 1920s and 30s'),('forties',1940,1950,'the 1940s'),('fifties',1950,1960,'the 1950s'),('sixties',1960,1970,'the 1960s'),('seventies',1970,1980,'the 1970s'),('eighties',1980,1990,'the 1980s'),('nineties',1990,2000,'the 1990s'),('now',2000,2031,'our own time'),('future',2031,10**6,'the future')]
era=lambda y:next(e for e in ERAS if e[1]<=y<e[2])
WORDS=[('stone age|prehistor',-10000),('trojan war|ancient |bronze age|iron age|roman empire',0),('middle ages|medieval|viking age',1000),('golden age of piracy',1700),('victorian|american civil war|american old west',1870),('world war i\\b|roaring twenties',1917),('world war ii',1943),('the future',2500)]
def times(cats):
    out=[];vague=False
    for c in cats:
        m=re.search(r' set (?:in|during) (?:the |an? )?(.*)',c)
        if not m: continue
        s=m[1];k=s.lower()
        hit=next((y for w,y in WORDS if re.search(w,k)),None)
        if hit is not None: out.append((hit,s,'named'));continue
        if (q:=re.match(r'(\d{3,4})s?$',s)): out.append((int(q[1]),s,'decade' if s.endswith('s') else 'year'));continue
        if (q:=re.match(r'(\d+)(?:st|nd|rd|th)[- ]century( BC)?',s)):
            y=(int(q[1])-1)*100+50;y=-y if q[2] else y
            if 1900<y<2000: vague=True
            else: out.append((y,s,'century'))
    return out,vague
# What it is about: the word it is filed under, and the one drawing set that goes with it. The first that fits wins, so the rarer ones stand first.
THEMES=[('cyber','Cyberpunk',r'cyberpunk|cyborg|virtual reality|biopunk'),('nuclear','Nuclear war',r'nuclear war'),('pirate','Pirates',r'\bpirates?\b|\bpiracy|buccaneer'),('dino','Dinosaurs',r'dinosaur|prehistoric life|stone age'),('time','Time travel',r'time travel|time loop'),('vampire','Vampires',r'vampire'),('ghost','Ghosts',r'\bghosts?\b|haunted|paranormal'),('witch','Magic',r'\bwitch|\bwizard|\bmagic|sorcer'),('zombie','The end of the world',r'zombie|about viral outbreaks|post-apocalyp'),('dragon','Dragons',r'dragon|middle-earth|middle ages|dungeons'),('ufo','Aliens',r'extraterrestrial|alien invasion|alien abduction|ufo'),('robot','Robots',r'\brobot|about androids|artificial intelligence|mecha'),('space','Space',r'outer space|spacecraft|space (?:opera|station|adventure|travel)|fictional planets|on planets|on the moon|on mars|astronaut|star trek|star wars'),('hero','Superheroes',r'superhero|supervillain|dc extended|marvel cinematic'),('royal','Royalty',r'princess|royal|regicide|monarch|queens|in castles|ancient rome'),('sea','The sea',r'on islands|under water|underwater|kraken|mermaid|in the ocean|seafar|sailing|submarine|fishermen'),('music','Music',r'musical films|about music|singers|musicians|k-pop'),('toy','Toys',r'sentient toys|about toys|lego'),('spy','Spies',r'spy|espionage|intelligence agenc'),('detective','Detectives',r'detective|serial killer|murder|mystery film'),('war','War',r'about war|world war|military|war films'),('school','School',r'in schools|high school|universit|about bullying|boarding school'),('wild','The wild',r'in forests|jungle|environmental'),('paw','Animals',r'talking animals|about dogs|about cats|about sheep|about apes|about bears|about animals'),('love','Romance',r'romantic|romance|marriage|weddings|about couples')]
n=collections.Counter()
for p in plan:
    for k in('set','when','themes','age'): p.pop(k,None)
    w=wiki.get(p['id']) or {};cats=w.get('cats',[]);t,vague=times(cats)
    if t:
        by=collections.Counter(era(y)[0] for y,_,_ in t);key,much=by.most_common(1)[0]
        if much/len(t)>=.6:
            e=next(e for e in ERAS if e[0]==key);of=[x for x in t if era(x[0])[0]==key];years=[s for y,s,k in of if k=='year'];tens=[s for y,s,k in of if k=='decade'];named=[s for y,s,k in of if k!='year' and k!='decade']
            p['set']=key;p['when']=(f"the {tens[0]}" if tens else years[0] if len(years)==1 else f"{min(years)} to {max(years)}" if years else ('the ' if re.match(r'\d|future|Middle|Stone|Golden|Viking|Trojan',named[0]) else '')+named[0])
        else: p['set']='many';p['when']='several times'
    text=' | '.join(c for c in cats if not re.search(r'\b(?:by|productions|studios|entertainment)\b',c,re.I));p['themes']=[k for k,_,r in THEMES if re.search(r,text,re.I)][:3]
    # Only what it is printed with gets old: nothing from this century on, and everything there is for a picture from before 1950.
    p['age']=round(max(0,min(1,(2000-p['year'])/50)),2) if p.get('year') else 0
    n[p.get('set','unknown')]+=1;n['theme' if p['themes'] else 'no theme']+=1
json.dump(plan,open(W+'plan.json','w'));json.dump({k:n_ for k,n_,_ in THEMES},open(W+'themes.json','w'));print(n)
for p in plan:
    if p.get('set') or p['themes']: print(p['title'][:30],p['year'],'|',p.get('set'),p.get('when'),'|',p['themes'],p['age'])
