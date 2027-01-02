"""Which of its themes a title is really about, from the categories it is filed under. It used to be the rarest one, which gave a space show a clock. Now each category counts once however many years and countries repeat it, what a title is about or set in counts for more than what kind of film it is, and its own name counts most."""
import re
# As in when.py, in the order that decides when two are equally strong. Time travel and the bomb are often only one episode, so they stand last.
THEMES=[('cyber',r'cyberpunk|cyborg|virtual reality|biopunk'),('pirate',r'\bpirates?\b|\bpiracy|buccaneer'),('vampire',r'vampire'),('ghost',r'\bghosts?\b|haunted|paranormal'),('witch',r'\bwitch|\bwizard|\bmagic|sorcer'),('dragon',r'dragon|middle-earth|middle ages|dungeons'),('dino',r'dinosaur|prehistoric life|stone age'),('space',r'outer space|spacecraft|space (?:opera|station|adventure|travel)|fictional planets|on planets|on the moon|on mars|astronaut|star trek|star wars|galaxy'),('hero',r'superhero|supervillain|dc extended|marvel cinematic'),('ufo',r'extraterrestrial|alien invasion|alien abduction|ufo'),('robot',r'\brobot|about androids|artificial intelligence|mecha'),('zombie',r'zombie|about viral outbreaks|post-apocalyp'),('royal',r'princess|royal|regicide|monarch|queens|in castles|ancient rome'),('sea',r'on islands|under water|underwater|kraken|mermaid|in the ocean|seafar|sailing|submarine|fishermen'),('music',r'musical films|about music|singers|musicians|k-pop'),('toy',r'sentient toys|about toys|lego'),('spy',r'spy|espionage|intelligence agenc'),('detective',r'detective|serial killer|murder|mystery film'),('war',r'about war|world war (?!iii)|war films'),('nuclear',r'nuclear war|world war iii'),('time',r'time travel|time loop'),('school',r'in schools|high school|universit|about bullying|boarding school'),('wild',r'in forests|jungle|environmental'),('paw',r'talking animals|about dogs|about cats|about sheep|about apes|about bears|about animals'),('love',r'romantic|romance|marriage|weddings|about couples')]
WHERE=r'\b(?:19|20)\d\d(?:s)?\b|\b(?:american|british|canadian|japanese|english-language|french|german|australian|hong kong|animated|children.s|live-action|films?|television|tv|series|shows?|programs?|video games?|works|fiction|media)\b'
GRIM={'zombie','nuclear','war'}
def about(title,cats,genres=()):
    score={};cats=[c for c in cats if not re.search(r'\b(?:by|productions|studios|entertainment)\b',c,re.I)]
    for key,words in THEMES:
        told,kinds=set(),0
        for c in cats:
            if not re.search(words,c,re.I): continue
            if re.search(r'\b(?:about|set (?:in|on|during))\b|\bin (?:television|fiction|popular culture)\b',c,re.I): told.add(' '.join(re.sub(WHERE,' ',c,flags=re.I).lower().split()))
            else: kinds=1
        n=2*len(told)+kinds
        if re.search(words,title,re.I): n+=3
        if n and key in GRIM and {'Family','Kids','Comedy'}&set(genres): n=max(0.5,n-1.5)
        # Nearly everything is filed as a romance as well, and being about superheroes is more than a kind of film.
        if key=='love': n/=2
        if key=='hero': n+=kinds
        if n>0: score[key]=n
    order=[k for k,_ in THEMES];return sorted(score,key=lambda k:(-score[k],order.index(k))),score
