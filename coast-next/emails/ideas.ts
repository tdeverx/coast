import tokens from '../../coastal/tokens/tokens.css?raw';
import mark from './art/mark.png?inline';
import dark from './art/mark-dark.png?inline';
import sun from './art/sun.png?inline';
import type { Letter } from './letters';

/**
 * Each look as the HTML a mail app gets: tables, every value written on the element, no script, no fonts to load and nothing from outside.
 * A mail app knows no custom properties and no `color-mix`, so the values of the kit are read here and worked out to plain ones.
 */
const value = (name: string) => tokens.match(new RegExp(`--${name}:\\s*([^;]+);`))![1]!.trim();
const rgb = (hex: string) => (hex.length === 4 ? [...hex.slice(1)].map((c) => c + c) : hex.slice(1).match(/../g)!).map((part) => parseInt(part, 16));
/** So much of one colour on another, as one solid colour. */
export const on = (top: string, share: number, under: string) => `#${rgb(top).map((part, i) => Math.round(part * share + rgb(under)[i]! * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
const share = (name: string) => parseFloat(value(`opacity-${name}`)) / 100;
const BLACK = '#000000', INK = value('ink'), REST = share('rest'), QUIET = share('shade');
const TIGHT = value('space-tight'), NEST = value('space-nest'), GAP = value('space-gap'), EDGE = value('space-edge'), SECTION = value('space-section'), RADIUS = value('radius'), CONTROL = parseInt(value('size-control'));
/** The fonts that are there already: San Francisco on a Mac or an iPhone, the nearest thing to Inter elsewhere. Only Apple's mail app would load Inter itself. */
const FONT = `-apple-system, BlinkMacSystemFont, Inter, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`;
const text = (role: string, phone = false) => { const all = [...tokens.matchAll(new RegExp(`--text-${role}:\\s*(\\d+) (\\d+)px/([\\d.]+)`, 'g'))], [, weight, size, high] = (phone ? all.at(-1) : all[0])!; return `font:${weight} ${size}px/${high} ${FONT};`; };
const HERO = `${text('hero', true)}letter-spacing:-0.025em;`, HUGE = `${text('hero')}letter-spacing:-0.025em;`, TITLE = `${text('title')}letter-spacing:-0.025em;`, BODY = text('body'), READ = text('read'), SMALL = text('small');

export type Asked = { letter: Letter; sky: (name: string, tall?: boolean) => string; day: boolean; phone: boolean };
type Made = { ground: string; html: string };
export type Idea = { number: number; name: string; line: string; good: string; bad: string; make: (asked: Asked) => Made };

const safe = (words: string) => words.replace(/[&<>"]/g, (sign) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[sign]!);
const table = (style: string, inside: string, more = '') => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border-spacing:0;${style}" ${more}>${inside}</table>`;
const row = (style: string, inside: string, more = '') => `<tr><td style="padding:0;${style}" ${more}>${inside}</td></tr>`;
const words = (style: string, said: string, as = 'div') => `<${as} style="margin:0;${style}">${said}</${as}>`;
const space = (high: string) => `<div style="height:${high};line-height:${high};font-size:0">&nbsp;</div>`;
const picture = (src: string, style: string, alt = '', wide = '100%') => `<img src="${src}" alt="${alt}" width="${wide}" style="display:block;border:0;${style}">`;
const face = ({ who }: Letter, size: number) => picture(who.art, `width:${size}px;height:${size}px;border-radius:999px;`, who.name, String(size));

/** The kit's glass, as flat as a mail app needs it: a tint of the ink, with the light along its edge. */
type Tint = { ink: string; ground: string; fill?: string; edge?: string };
const button = (label: string | undefined, { ink, ground, fill = on(ink, 0.15, ground), edge = on(ink, 0.25, ground) }: Tint, wide = false) => (label ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${wide ? 'width="100%"' : ''} style="border-collapse:separate"><tr><td align="center" bgcolor="${fill}" style="background:${fill};border:1px solid ${edge};border-radius:999px"><a href="#" style="display:block;padding:0 ${EDGE};${BODY}line-height:${CONTROL - 2}px;color:${ink};text-decoration:none;white-space:nowrap">${safe(label)}</a></td></tr></table>` : '');
const code = (digits: string | undefined, style: string) => (digits ? words(`${style}letter-spacing:0.04em;white-space:nowrap;font-variant-numeric:tabular-nums;`, digits) : '');
/** On a phone a picture runs to both edges. In a wide window it stands clear of them, with the kit's corner: one media query in the real email. */
const across = (phone: boolean, inside: string) => row(phone ? '' : `padding:${EDGE} 0 0;`, inside), round = (phone: boolean) => (phone ? '' : `border-radius:${RADIUS};`);
/** Which server it came from, so nobody has to wonder. */
const foot = (ink: string, art = mark, middle = false) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${middle ? 'align="center"' : ''}><tr><td style="padding:0 ${NEST} 0 0">${picture(art, 'width:20px;height:20px;', '', '20')}</td><td style="${SMALL}color:${ink}">Coast on watch.example</td></tr></table>`;
const quiet = on(INK, QUIET, BLACK), rest = on(INK, REST, BLACK), glass: Tint = { ink: INK, ground: BLACK };
const both = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join('');

/** Title, sentence, code, button and what comes after, under each other. Most looks only differ in what stands round it. */
const said = (it: Letter, { ink = INK, soft = rest, less = quiet, tint = glass, title = HERO }: { ink?: string; soft?: string; less?: string; tint?: Tint; title?: string } = {}) => both(
  words(`${title}color:${ink};`, safe(it.title), 'h1'), space(NEST), words(`${READ}color:${soft};`, safe(it.line)),
  it.code && space(EDGE) + code(it.code, `${HERO}color:${ink};`),
  it.button && space(EDGE) + button(it.button, tint),
  it.after && space(EDGE) + words(`${SMALL}color:${less};`, safe(it.after)));
const framed = (inside: string, top = '0') => row(`padding:${top} ${EDGE} ${EDGE};`, inside);

export const ideas: Idea[] = [
  { number: 1, name: 'Lighthouse', line: 'The sea from Coast’s sign-in, with its own weather for each email.', good: 'The link opens on the same sea', bad: 'About 40 KB of picture in each email',
    make: ({ letter, sky, phone }) => ({ ground: BLACK, html: table(`background:${BLACK};`, both(across(phone, picture(sky(letter.sky), `height:auto;${round(phone)}`)), framed(said(letter), NEST), framed(foot(quiet), NEST)), `bgcolor="${BLACK}"`) }) },
  { number: 2, name: 'The whole picture', line: 'The sea fills all of it, and the words stand on the water.', good: 'The boldest one', bad: 'Classic Outlook, and maybe Gmail, leave the picture out: words on black then',
    make: ({ letter, sky, phone }) => ({ ground: BLACK, html: table('', across(phone, table('', row(`${round(phone)}background:${BLACK} url(${sky(letter.sky, true)}) center top / 100% auto no-repeat;`, table('', both(row('padding:88% 0 0;', ''), framed(said(letter, { soft: INK, less: rest }), '0'), framed(foot(rest), NEST)))))), `bgcolor="${BLACK}"`) }) },
  { number: 3, name: 'Only words', line: 'Black, and one thing said very large.', good: 'Looks the same in every mail app', bad: 'The least Coast of them',
    make: ({ letter }) => ({ ground: BLACK, html: table(`background:${BLACK};`, both(framed(both(picture(mark, 'width:44px;height:44px;', 'Coast', '44'), space(SECTION),
      letter.code ? both(code(letter.code, `${HUGE}color:${INK};`), space(GAP), words(`${TITLE}color:${INK};`, safe(letter.title), 'h1')) : words(`${HUGE}font-size:44px;color:${INK};`, safe(letter.title), 'h1'),
      space(NEST), words(`${READ}color:${rest};`, safe(letter.line)), letter.button && space(EDGE) + button(letter.button, glass), letter.after && space(SECTION) + words(`${SMALL}color:${quiet};`, safe(letter.after)), space(NEST), words(`${SMALL}color:${quiet};`, 'Coast on watch.example'))
      , EDGE)), `bgcolor="${BLACK}"`) }) },
  { number: 4, name: 'Who it’s about', line: 'A large face in the middle, like Who’s watching.', good: 'You see at once who invited you, or whose account it is', bad: 'Sends someone’s picture by email',
    make: ({ letter }) => ({ ground: BLACK, html: table(`background:${BLACK};text-align:center;`, framed(both(space(EDGE), `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td>${letter.id === 'test' ? picture(mark, 'width:132px;height:132px;', 'Coast', '132') : face(letter, 132)}</td></tr></table>`, space(EDGE),
      words(`${HERO}color:${INK};`, safe(letter.title), 'h1'), space(NEST), words(`${READ}color:${rest};`, safe(letter.line)),
      letter.code && space(EDGE) + pieces(letter.code), letter.button && space(EDGE) + `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td>${button(letter.button, glass)}</td></tr></table>`,
      letter.after && space(EDGE) + words(`${SMALL}color:${quiet};`, safe(letter.after)), space(SECTION), foot(quiet, mark, true)), EDGE), `bgcolor="${BLACK}" align="center"`) }) },
  { number: 5, name: 'A note', line: 'The same note you get inside Coast, sent by email.', good: 'The shortest, read in a second', bad: 'Little room, so an invite feels less special',
    make: ({ letter }) => { const paper = on(INK, 0.1, BLACK); return { ground: BLACK, html: table(`background:${BLACK};`, both(row(`padding:${EDGE} ${GAP} ${GAP};`, table(`background:${paper};border:1px solid ${on(INK, 0.2, BLACK)};border-radius:${RADIUS};`, row(`padding:${GAP};`, both(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="44" valign="top" style="padding:0 12px 0 0">${letter.id === 'test' ? picture(mark, 'width:44px;height:44px;', 'Coast', '44') : face(letter, 44)}</td><td valign="middle">${words(`${BODY}color:${INK};`, safe(letter.title), 'h1')}${words(`${SMALL}color:${on(INK, REST, paper)};`, safe(letter.line))}</td></tr></table>`,
      letter.code && space(GAP) + code(letter.code, `${HERO}color:${INK};`), letter.button && space(GAP) + button(letter.button, { ink: INK, ground: paper }, true))), `bgcolor="${paper}"`)),
      row(`padding:0 ${EDGE} ${EDGE};`, both(letter.after && words(`${SMALL}color:${quiet};`, safe(letter.after)) + space(GAP), foot(quiet)))), `bgcolor="${BLACK}"`) }; } },
  { number: 6, name: 'In rows', line: 'The facts as rows, like Security in the sidebar.', good: 'Best for what you have to check, like a new device', bad: 'Dry for an invite',
    make: ({ letter }) => { const paper = on(INK, 0.1, BLACK), line = on(INK, 0.18, BLACK), facts = letter.facts; return { ground: BLACK, html: table(`background:${BLACK};`, framed(both(
      words(`${TITLE}color:${INK};`, safe(letter.title), 'h1'), space(GAP),
      table(`background:${paper};border-radius:${RADIUS};`, both(letter.code && row(`padding:${GAP};border-bottom:1px solid ${line};`, code(letter.code, `${HERO}color:${INK};`)), ...facts.map(([name, is], i) => row(i < facts.length - 1 ? `border-bottom:1px solid ${line};` : '',
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:${GAP} 0 ${GAP} ${GAP};${BODY}color:${INK}">${safe(name)}</td><td align="right" style="padding:${GAP} ${GAP} ${GAP} 0;${BODY}color:${on(INK, REST, paper)}">${safe(is)}</td></tr></table>`))), `bgcolor="${paper}"`),
      letter.button && space(GAP) + button(letter.button, glass, true), letter.after && space(GAP) + words(`${SMALL}color:${quiet};`, safe(letter.after)), space(EDGE), foot(quiet)), EDGE), `bgcolor="${BLACK}"`) }; } },
  { number: 7, name: 'What’s on', line: 'Posters from the server, leaning like the network walls.', good: 'An invite shows what’s waiting', bad: 'Tells a stranger’s inbox what you have, and says nothing in a code',
    make: ({ letter, sky, phone }) => ({ ground: BLACK, html: table(`background:${BLACK};`, both(across(phone, picture(sky('wall'), `height:auto;${round(phone)}`)), framed(said(letter), NEST), framed(foot(quiet), NEST)), `bgcolor="${BLACK}"`) }) },
  { number: 8, name: 'One colour each', line: 'Every kind of email in one of Coast’s colours, with the sun from the logo.', good: 'You know what it is before you read it', bad: 'Louder than anything in Coast',
    make: ({ letter }) => { const ground = value(letter.tone), ink = BLACK; return { ground, html: table(`background:${ground};`, both(framed(said(letter, { ink, soft: ink, less: ink, tint: { ink: INK, ground: BLACK, fill: BLACK, edge: BLACK } }), SECTION),
      row(`padding:${EDGE} ${EDGE} 0;`, picture(sun, 'height:auto;', 'Coast')), framed(words(`${SMALL}color:${ink};`, 'Coast on watch.example'), NEST)), `bgcolor="${ground}"`) }; } },
  { number: 9, name: 'Like your mail app', line: 'White in a light mail app, black in a dark one, with the sea as a card.', good: 'Never a black block in a white inbox', bad: 'Coast itself is never white. Gmail always gets the light one',
    make: ({ letter, sky, day }) => { const ground = day ? '#ffffff' : BLACK, ink = day ? BLACK : INK, soft = on(ink, REST, ground), less = on(ink, QUIET, ground); return { ground, html: table(`background:${ground};`, both(row(`padding:${GAP} ${GAP} ${EDGE};`, picture(sky(letter.sky + ' card'), `height:auto;border-radius:${RADIUS};`, '')),
      framed(said(letter, { ink, soft, less, tint: day ? { ink: INK, ground: BLACK, fill: BLACK, edge: BLACK } : glass })), framed(foot(less, day ? dark : mark))), `bgcolor="${ground}"`) }; } },
  { number: 10, name: 'Postcard', line: 'A card from the coast, with a stamp and who sent it.', good: 'The one people would keep', bad: 'Playful for a code or a warning',
    make: ({ letter, sky, phone }) => { const paper = INK, soft = on(BLACK, REST, paper), less = on(BLACK, QUIET, paper);
      const stamp = `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${value('accent')}" style="background:${value('accent')};border:2px dashed ${paper};padding:${NEST}">${picture(dark, 'width:44px;height:44px;', 'Coast', '44')}</td></tr></table>`;
      const front = picture(sky(letter.sky + ' card'), `height:auto;border-radius:12px;`, '');
      const back = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td valign="top" style="padding:0 ${GAP} 0 0">${face(letter, 44)}${space(NEST)}${words(`${BODY}color:${BLACK};`, letter.who.name)}${words(`${SMALL}color:${less};`, 'watch.example')}</td><td width="64" align="right" valign="top">${stamp}</td></tr></table>`;
      return { ground: BLACK, html: table(`background:${BLACK};`, row(`padding:${EDGE} ${GAP};`, table(`background:${paper};border-radius:${RADIUS};`, both(row(`padding:${NEST} ${NEST} 0;`, front), row(`padding:${GAP} ${phone ? GAP : EDGE} ${EDGE};`, both(back, space(GAP), said(letter, { ink: BLACK, soft, less, title: text('hero-long') + 'letter-spacing:-0.025em;', tint: { ink: INK, ground: BLACK, fill: BLACK, edge: BLACK } })))), `bgcolor="${paper}"`)), `bgcolor="${BLACK}"`) }; } },
];
/** The six pieces a code is typed into. Written without spaces between them, so it still copies as one number. */
function pieces(digits: string) {
  return `<div style="font-size:0;white-space:nowrap">${[...digits.replace(' ', '')].map((digit, i) => `<span style="display:inline-block;width:42px;margin-left:${i ? TIGHT : 0};background:${on(INK, 0.1, BLACK)};border:1px solid ${on(INK, 0.2, BLACK)};border-radius:16px;${TITLE}line-height:50px;letter-spacing:0;color:${INK};text-align:center">${digit}</span>`).join('')}</div>`;
}
