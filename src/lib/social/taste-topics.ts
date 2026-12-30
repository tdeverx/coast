import type {Trait} from './taste-said';

/** One thing people have a taste for, by the words the catalogues use for it. A genre is wide, a theme is inside it. */
export type Topic={trait:Trait;name:string;words:readonly string[];/** A name that keeps its capitals in the middle of a sentence. */proper?:boolean};
const id=(name:string)=>name.toLowerCase();
const genre=(name:string,...words:string[]):Topic=>({trait:`genre:${id(name)}`,name,words:[id(name),...words]});
const theme=(name:string,...words:string[]):Topic=>({trait:`tag:${id(name)}`,name,words:[id(name),...words]});
/** Only equivalent spellings. A compound or subgenre must never broaden a saved opinion. */
const spellings=new Map<Trait,Trait>();
function sameGenre(name:string,equivalent:string[],...related:string[]){
 const topic=genre(name,...equivalent,...related);
 for(const word of equivalent)spellings.set(`genre:${word}`,topic.trait);
 return topic;
}
export const canonicalTrait=(trait:Trait)=>spellings.get(trait)??trait;

/** by hand: the wording of each catalogue, from the most used tags. A word that says something else in another catalogue is left out. */
export const topics:readonly Topic[]=[
 genre('Action','action & adventure'),genre('Adventure','action & adventure','adventure fiction'),genre('Animation','animated','cartoon'),
 genre('Comedy','humor','humour','humorous fiction','romcom','romantic comedy'),genre('Crime','crime fiction','organized crime'),genre('Documentary','documentaries'),
 genre('Drama','melodrama'),genre('Family','family friendly','children','kids'),genre('Fantasy','sci-fi & fantasy','dark fantasy','high fantasy','urban fantasy','fantasy fiction'),
 genre('History','historical','historical fiction','historical drama','period drama'),genre('Horror','survival horror','psychological horror','supernatural horror','folk horror','horror fiction'),
 genre('Mystery','detective','whodunit','mystery fiction'),genre('Romance','romantic','romcom','romantic comedy','romance fiction','love story'),
 sameGenre('Science fiction',['sci-fi','scifi','sci fi','sci‐fi','sci‑fi','science-fiction','science‐fiction','science‑fiction'],'sci-fi & fantasy'),
 genre('Thriller','psychological thriller','suspense'),genre('War','war & politics','military'),genre('Western','westerns','wild west'),
 genre('Reality','reality tv','reality show','game show','talk show'),genre('Role-playing','role-playing (rpg)','rpg','jrpg','action rpg','crpg'),genre('Strategy','real time strategy (rts)','turn-based strategy (tbs)','rts','grand strategy','turn-based strategy'),
 genre('Shooter','fps','first-person shooter','third-person shooter'),genre('Platformer','platform','2d platformer','3d platformer','precision platformer'),genre('Puzzle','puzzle platformer','logic'),genre('Simulation','simulator','sim','life sim'),
 genre('Rock','alternative rock','indie rock','hard rock','classic rock','progressive rock','punk rock'),genre('Pop','synth-pop','synthpop','indie pop','dance-pop','electropop','dream pop'),
 genre('Electronic','electronica','house','techno','edm','trance','drum and bass'),genre('Hip hop','hip-hop','rap','hip hop/rap','trap'),genre('Metal','heavy metal','metalcore','death metal','black metal','nu metal'),
 genre('Classical','orchestral','baroque','opera'),genre('Jazz','bebop','swing','smooth jazz'),genre('Soul','r&b','rnb','neo soul','rhythm and blues','funk'),genre('Folk','indie folk','singer-songwriter','folk rock'),genre('Country','country music','bluegrass','americana'),
 theme('Anime','shounen','shonen','shoujo','seinen','isekai','mecha'),
 {...theme('K-drama','korean drama'),proper:true},
 theme('Superheroes','superhero','super power','superhero team','marvel cinematic universe (mcu)','dc universe (dcu)','dc extended universe (dceu)','masked superhero'),
 theme('Gore','bloody','extreme violence','splatter','torture','body horror'),theme('Slashers','slasher','serial killer'),
 theme('Ghosts','ghost','haunted house','haunting','poltergeist'),theme('Vampires and werewolves','vampire','vampires','werewolf','werewolves'),theme('Zombies','zombie','zombie apocalypse','undead'),
 theme('Monsters','monster','creature','kaiju','giant monster'),theme('Witches and magic','magic','witch','wizard','witchcraft','sorcery'),theme('Dragons','dragon'),
 theme('Space','space travel','space opera','spaceship','astronaut','outer space'),theme('Aliens','alien','alien invasion','extraterrestrial','ufo'),theme('Time travel','time loop','time machine'),
 theme('Robots and AI','robot','robots','artificial intelligence','artificial intelligence (a.i.)','android'),theme('Dystopias','dystopia','dystopian','dystopian future','cyberpunk','totalitarianism'),
 theme('The end of the world','post-apocalyptic','post-apocalyptic future','apocalypse','end of the world'),theme('Parallel worlds','multiverse','parallel world','parallel universe','alternate universe','alternate history'),
 theme('Murder mysteries','murder mystery','whodunit','amateur detective'),theme('Heists','heist','bank robbery','robbery'),theme('Gangsters','gangster','mafia','mob','organized crime','drug cartel'),theme('Spies','spy','espionage','secret agent'),
 theme('Courtrooms','courtroom','courtroom drama','lawyer','trial','legal drama'),theme('Hospitals','hospital','medical drama','doctor'),theme('True crime'),theme('True stories','based on true story','based on a true story','biography','biographical','biopic','memoir'),
 {...theme('World War II','wwii','world war 2','nazi','holocaust (shoah)'),proper:true},theme('Martial arts','kung fu','samurai','ninja'),theme('Survival','survival thriller','wilderness survival'),theme('Revenge','vengeance'),
 theme('Growing up','coming of age','coming-of-age','high school','teenager','teen drama'),theme('Queer stories','lgbt','lgbtq','lgbtq+','gay theme','lesbian','gay romance','queer'),
 theme('Musicals','musical','musical theatre'),theme('Sports','sport','football (soccer)','basketball','boxing','baseball'),theme('Cooking','chef','food','restaurant'),theme('Christmas','christmas movie','christmas eve'),theme('Holidays and road trips','road trip','vacation','summer vacation'),
 theme('Dark comedy','black comedy','satire'),theme('Stand-up','stand-up comedy','stand up comedy'),theme('Nature','nature documentary','wildlife'),
 theme('Open world','sandbox','open-world'),theme('Roguelikes','roguelike','roguelite','rogue-like','rogue-lite','deckbuilding'),theme('Souls-like','soulslike','souls like'),theme('Cozy games','cozy','farming sim','farming simulator','relaxing'),theme('Playing together','co-op','online co-op','multiplayer','local co-op','party game'),
];
export const topicOf=new Map(topics.map(topic=>[topic.trait,topic]));
const byWord=new Map<string,Topic[]>();
for(const topic of topics)for(const word of topic.words)byWord.set(word,[...(byWord.get(word)??[]),topic]);
/** What a word of a catalogue stands for, or nothing when it is not one people pick. */
export const topicsFor=(word:string)=>byWord.get(word.trim().toLowerCase())??[];

/** A subject can carry two known concepts. Keep the narrower label when a
 * catalogue instead offers it as a genre people can rate in its own right. */
const compounds=new Map(['queer romance','gay romance','lesbian romance'].map(label=>
 [label,[topicOf.get('genre:romance')!,topicOf.get('tag:queer stories')!]]));
export const subjectsFor=(word:string)=>compounds.get(word.trim().toLowerCase())??topicsFor(word);
/** The shortlist should find every subject name the scorer recognises. */
const labels=new Map(topics.map(topic=>[topic.trait,new Set(topic.words)]));
for(const [label,parts] of compounds)for(const part of parts)labels.get(part.trait)!.add(label);
export const wordsFor=(key:string)=>[...(labels.get(key as Trait)??[key.slice(key.indexOf(':')+1)])];
