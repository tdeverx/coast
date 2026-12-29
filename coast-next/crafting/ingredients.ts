/**
 * What a theme becomes. Every ingredient stands for a family of tags, and has a taste, a shape and what it does at a party.
 * Nothing here knows a recipe: a cake or a beer is worked out from these lines alone, see `rules.ts`.
 */
export type Form = 'crystal' | 'berry' | 'bramble' | 'leaf' | 'rose' | 'blossom' | 'citrus' | 'stick' | 'anise' | 'bean' | 'chilli' | 'comb' | 'pearl' | 'nut' | 'thread';
export type Taste = 'sweet' | 'sour' | 'bitter' | 'warm' | 'cool';
export type Effect = 'big' | 'ember' | 'frost' | 'tide' | 'hush' | 'luck' | 'echo' | 'dare';
export type Ingredient = {
  id: string;
  name: string;
  /** What it is called in the name of something. */
  short: string;
  /** The theme it stands for. */
  theme: string;
  form: Form;
  /** Its own colour, a second one that goes with it, and what it turns a drink or a cream into. */
  colour: string;
  second: string;
  juice: string;
  taste: Taste;
  does: Effect;
  /** Tags that are this ingredient. Matched by name, whatever source they come from. */
  tags: string[];
};

const line = (id: string, name: string, short: string, theme: string, form: Form, colour: string, second: string, juice: string, taste: Taste, does: Effect, tags: string): Ingredient => ({ id, name, short, theme, form, colour, second, juice, taste, does, tags: tags.split(', ') });

export const ingredients: Ingredient[] = [
  line('salt', 'Sea salt', 'Salt', 'The sea', 'crystal', '#cfeeee', '#6fb9c4', '#7fc4c6', 'cool', 'tide', 'sea, ocean, island, ship, ferry, harbour, lighthouse, underwater, shark, swimming'),
  line('cherry', 'Black cherry', 'Cherry', 'Night', 'berry', '#4a0716', '#3d6b2c', '#7d1230', 'sweet', 'hush', 'night, midnight, darkness, neo-noir, film noir, nightclub, insomnia'),
  line('mint', 'Frost mint', 'Mint', 'Winter', 'leaf', '#5fc79a', '#d9fff0', '#9fe0c4', 'cool', 'frost', 'snow, winter, christmas, holiday, ice, mountain'),
  line('anise', 'Star anise', 'Anise', 'Space', 'anise', '#7a3c1c', '#d8a05c', '#8a4a24', 'warm', 'luck', 'space, space travel, spaceship, astronaut, astronomy, alien, aliens'),
  line('cocoa', 'Bitter cocoa', 'Cocoa', 'Mystery', 'bean', '#4a2414', '#8a5230', '#3f1d10', 'bitter', 'dare', 'mystery, detective, investigation, murder mystery, whodunit, missing person'),
  line('rose', 'Rose petals', 'Rose', 'Romance', 'rose', '#e8587c', '#ffc2cf', '#ee8ca2', 'sweet', 'echo', 'romance, love, romcom, love letter, wedding, slow burn, queer love'),
  line('orange', 'Blood orange', 'Blood Orange', 'Heartbreak', 'citrus', '#d93a1f', '#f58a2c', '#e2562a', 'sour', 'ember', 'heartbreak, divorce, unrequited love, infidelity, grief, farewell'),
  line('chilli', 'Smoked chilli', 'Chilli', 'Crime', 'chilli', '#b5170f', '#4c7a2a', '#b3301a', 'warm', 'dare', 'crime, heist, theft, gangster, organized crime, con artist, getaway'),
  line('honey', 'Honeycomb', 'Honey', 'Friendship', 'comb', '#f0a21a', '#ffd77a', '#eda62e', 'sweet', 'ember', 'friendship, best friend, female friendship, road trip, summer camp, found family'),
  line('cinnamon', 'Cinnamon', 'Cinnamon', 'Family', 'stick', '#a4602c', '#d79a5e', '#b87238', 'warm', 'ember', 'family, sibling relationship, father daughter relationship, mother daughter relationship, grandparents'),
  line('coffee', 'Coffee beans', 'Coffee', 'The big city', 'bean', '#38190d', '#6b3a20', '#2b130b', 'bitter', 'big', 'new york city, london, big city, paris, tokyo, taxi, skyscraper'),
  line('lime', 'Desert lime', 'Lime', 'Chases', 'citrus', '#8fc22e', '#d9ee8c', '#b9d84e', 'sour', 'big', 'chase, motorcycle, desert, highway, race, explosion, motel'),
  line('juniper', 'Juniper', 'Juniper', 'Wild outdoors', 'berry', '#34488a', '#3f6b45', '#4c66a0', 'bitter', 'tide', 'forest, nature, exploration, hunting, climbing, wilderness, river'),
  line('violet', 'Candied violet', 'Violet', 'Magic', 'blossom', '#7f4fd6', '#ffe08a', '#9c78e0', 'sweet', 'luck', 'magic, witch, wizard, fairy tale, curse, spell'),
  line('pearl', 'Moon pearls', 'Moon', 'Ghosts', 'pearl', '#efeaff', '#b9b4e8', '#cfcaf2', 'cool', 'frost', 'ghost, ghosts, supernatural, haunted house, spirit, afterlife'),
  line('lemon', 'Sun lemon', 'Lemon', 'Comedy', 'citrus', '#f6cc22', '#fff0a0', '#f5dc62', 'sour', 'big', 'comedy, dark comedy, satire, absurd, witty, mistaken identity'),
  line('raspberry', 'Raspberries', 'Raspberry', 'Music', 'bramble', '#d81f4c', '#4d8238', '#dd3a62', 'sour', 'echo', 'musical, singing, dancing, band, singer-songwriter, concert, radio'),
  line('saffron', 'Saffron', 'Saffron', 'Stage and screen', 'thread', '#f0661a', '#ffb52e', '#f3a02c', 'bitter', 'luck', 'filmmaking, theatre, show business, actress, artist, painter, fame'),
  line('popping', 'Popping sugar', 'Popping', 'Machines', 'crystal', '#4b8dff', '#a5d2ff', '#5f9dff', 'sour', 'big', 'artificial intelligence, robot, robots, hacking, cyberpunk, experiment, technology'),
  line('vanilla', 'Slow vanilla', 'Vanilla', 'Time', 'stick', '#33190f', '#7a4a2a', '#ecd29a', 'sweet', 'echo', 'time travel, time loop, parallel world, memory, nostalgia, alternate history'),
  line('burnt', 'Burnt sugar', 'Caramel', 'Old times', 'crystal', '#c4650f', '#ffb648', '#c8771e', 'warm', 'ember', '1920s, 1930s, 1940s, 1950s, period drama, historical, victorian, medieval'),
  line('elder', 'Elderflower', 'Elderflower', 'Small towns', 'blossom', '#fff6dc', '#f3c84a', '#f1ebb4', 'sweet', 'hush', 'small town, village, farm, countryside, neighbor, summer'),
  line('thyme', 'Wild thyme', 'Thyme', 'Survival', 'leaf', '#6f8f4a', '#c3b4e0', '#a7b56a', 'bitter', 'tide', 'survival, post-apocalyptic, stranded, virus, storm, shipwreck'),
  line('bramble', 'Blackberries', 'Blackberry', 'Monsters', 'bramble', '#2a1238', '#4d7038', '#55205e', 'sour', 'dare', 'monster, creature, vampire, werewolf, dragon, dinosaur, horror, zombies'),
  line('hazel', 'Hazelnuts', 'Hazelnut', 'Growing up', 'nut', '#a86a35', '#e0b684', '#b98350', 'warm', 'echo', 'coming of age, high school, teenager, childhood, first love, bullying'),
];
/** For a title that has neither a tag nor a genre we know, like many comics: sugar from its decade. */
export const plain = (year: number): Ingredient => ({ id: `sugar-${decade(year)}`, name: `Sugar from the ${decade(year)}s`, short: 'Sugar', theme: `The ${decade(year)}s`, form: 'crystal', colour: '#f4ead8', second: '#ffffff', juice: '#f1dfbd', taste: 'sweet', does: 'ember', tags: [] });
const decade = (year: number) => Math.floor(year / 10) * 10;
/** A genre, for a title without a single tag we know. */
export const genres: Record<string, string> = { Drama: 'hazel', Comedy: 'lemon', Crime: 'chilli', Mystery: 'cocoa', Horror: 'bramble', Romance: 'rose', Fantasy: 'violet', 'Science Fiction': 'anise', Adventure: 'juniper', Family: 'cinnamon', Music: 'raspberry', History: 'burnt', Western: 'lime', Animation: 'honey', Documentary: 'coffee' };
/** Never an ingredient and never on a label, wherever they stand in a tag. */
const never = /suicid|self[- ]?harm|abus|rape|molest|incest|sexual|nudity|torture|gore|genocide|slavery|racis|lynch|miscarriage|eating disorder/i;
export const allowed = (tag: string) => !never.test(tag);
