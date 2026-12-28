import tokens from '../../coastal/tokens/tokens.css?raw';
import mark from './art/mark.png?inline';
import dark from './art/mark-dark.png?inline';
import sun from './art/sun.png?inline';
import light from './art/sun-light.png?inline';
import type { Letter } from './letters';

/**
 * Each look as the HTML a mail app gets: tables, every value written on the element, no script, no fonts to load and nothing from outside.
 * A mail app knows no custom properties and no `color-mix`, so the values of the kit are read here and worked out to plain ones.
 */
const value = (name: string) => tokens.match(new RegExp(`--${name}:\\s*([^;]+);`))![1]!.trim();
export const rgb = (hex: string) => (hex.length === 4 ? [...hex.slice(1)].map((c) => c + c) : hex.slice(1).match(/../g)!).map((part) => parseInt(part, 16));
/** So much of one colour on another, as one solid colour. */
export const on = (top: string, share: number, under: string) => `#${rgb(top).map((part, i) => Math.round(part * share + rgb(under)[i]! * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
const share = (name: string) => parseFloat(value(`opacity-${name}`)) / 100;
const BLACK = '#000000', WHITE = '#ffffff', INK = value('ink'), REST = share('rest'), QUIET = share('shade');
/** What a card is made of. The pictures that fade into one end in exactly this. */
export const CARD = { day: on(BLACK, 0.05, WHITE), dark: on(INK, 0.1, BLACK) };
const TIGHT = value('space-tight'), NEST = value('space-nest'), GAP = value('space-gap'), EDGE = value('space-edge'), SECTION = value('space-section'), RADIUS = value('radius'), CONTROL = parseInt(value('size-control'));
/** The fonts that are there already: San Francisco on a Mac or an iPhone, the nearest thing to Inter elsewhere. Only Apple's mail app would load Inter itself. */
const FONT = `-apple-system, BlinkMacSystemFont, Inter, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`;
const text = (role: string, phone = false) => { const all = [...tokens.matchAll(new RegExp(`--text-${role}:\\s*(\\d+) (\\d+)px/([\\d.]+)`, 'g'))], [, weight, size, high] = (phone ? all.at(-1) : all[0])!; return `font:${weight} ${size}px/${high} ${FONT};`; };
const HERO = `${text('hero', true)}letter-spacing:-0.025em;`, HUGE = `${text('hero')}letter-spacing:-0.025em;`, TITLE = `${text('title')}letter-spacing:-0.025em;`, BODY = text('body'), READ = text('read'), SMALL = text('small');

export type Asked = { letter: Letter; sky: (name: string) => string; day: boolean; phone: boolean };
type Made = { ground: string; html: string };
export type Idea = { number: number; name: string; line: string; good: string; bad: string; make: (asked: Asked) => Made };

const safe = (words: string) => words.replace(/[&<>"]/g, (sign) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[sign]!);
const table = (style: string, inside: string, more = '') => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border-spacing:0;${style}" ${more}>${inside}</table>`;
const row = (style: string, inside: string, more = '') => `<tr><td style="padding:0;${style}" ${more}>${inside}</td></tr>`;
const words = (style: string, said: string, as = 'div') => `<${as} style="margin:0;${style}">${said}</${as}>`;
const space = (high: string) => `<div style="height:${high};line-height:${high};font-size:0">&nbsp;</div>`;
const picture = (src: string, style: string, alt = '', wide = '100%') => `<img src="${src}" alt="${alt}" width="${wide}" style="display:block;border:0;${style}">`;
const face = ({ who }: Letter, size: number) => picture(who.art, `width:${size}px;height:${size}px;border-radius:999px;`, who.name, String(size));

/** What a look is made of in a light mail app and in a dark one. The real email carries both: light as it is, dark in one media query. */
type Ways = { day: boolean; ground: string; ink: string; soft: string; less: string; paper: string; line: string; mark: string; tint: Tint; sky: (name: string) => string };
/** The kit's glass, as flat as a mail app needs it: a tint of the ink, with the light along its edge. In a light mail app it is the ink itself. */
type Tint = { ink: string; fill: string; edge: string };
const solid = (fill: string, ink: string): Tint => ({ ink, fill, edge: fill }), glass = (ink: string, ground: string): Tint => ({ ink, fill: on(ink, 0.15, ground), edge: on(ink, 0.25, ground) });
const ways = ({ day, sky }: Asked): Ways => { const ground = day ? WHITE : BLACK, ink = day ? BLACK : INK;
  return { day, ground, ink, soft: on(ink, REST, ground), less: on(ink, QUIET, ground), paper: CARD[day ? 'day' : 'dark'], line: on(ink, day ? 0.12 : 0.2, ground), mark: day ? dark : mark, tint: day ? solid(BLACK, INK) : glass(INK, BLACK), sky: (name) => sky(day && !name.endsWith('card') ? `${name} day` : name) }; };

const button = (label: string | undefined, { ink, fill, edge }: Tint, wide = false) => (label ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${wide ? 'width="100%"' : ''} style="border-collapse:separate"><tr><td align="center" bgcolor="${fill}" style="background:${fill};border:1px solid ${edge};border-radius:999px"><a href="#" style="display:block;padding:0 ${EDGE};${BODY}line-height:${CONTROL - 2}px;color:${ink};text-decoration:none;white-space:nowrap">${safe(label)}</a></td></tr></table>` : '');
const code = (digits: string | undefined, style: string) => (digits ? words(`${style}letter-spacing:0.04em;white-space:nowrap;font-variant-numeric:tabular-nums;`, digits) : '');
const middle = (inside: string) => `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td>${inside}</td></tr></table>`;
/** Two things on one line, at either end of it. */
const ends = (left: string, right: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="left">${left}</td><td align="right">${right}</td></tr></table>`;
/** On a phone a picture runs to both edges. In a wide window it stands clear of them, with the kit's corner: one media query in the real email. */
const across = (phone: boolean, inside: string) => row(phone ? '' : `padding:${EDGE} 0 0;`, inside), round = (phone: boolean) => (phone ? '' : `border-radius:${RADIUS};`);
/** Which server it came from, so nobody has to wonder. */
const foot = (ink: string, art: string, centred = false) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${centred ? 'align="center"' : ''}><tr><td style="padding:0 ${NEST} 0 0">${picture(art, 'width:20px;height:20px;', '', '20')}</td><td style="${SMALL}color:${ink}">Coast on watch.example</td></tr></table>`;
const both = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join('');

/** The kit's ticket (`Stub`) for a mail app: paper, half a hole at either side, a line of holes to tear along. The holes are the ground painted over the paper, so they need no picture and turn colour with it. */
type Paper = { ground: string; paper: string; ink: string; soft?: string; art?: string; centred?: boolean; side?: string };
const HOLE = parseInt(NEST);
const ticket = (it: Letter, { ground, paper, ink, soft = on(ink, REST, paper), art, centred, side = EDGE }: Paper, top = '', stub = '') => {
  if (!it.ticket) return '';
  const hole = (side: 'left' | 'right') => `<td width="${HOLE}" align="${side}" style="padding:0;line-height:0;font-size:0"><div style="width:${HOLE}px;height:${2 * HOLE}px;background:${ground};border-radius:${side === 'left' ? `0 ${HOLE}px ${HOLE}px 0` : `${HOLE}px 0 0 ${HOLE}px`}"></div></td>`;
  const tear = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${hole('left')}<td style="padding:0 ${NEST}"><div style="height:0;line-height:0;font-size:0;border-top:2px dashed ${ground}"></div></td>${hole('right')}</tr></table>`;
  return table(`background:${paper}${art ? ` url(${art}) center / cover no-repeat` : ''};border-radius:${RADIUS};overflow:hidden;`, both(
    row(`padding:${GAP} ${side} ${NEST};${centred ? 'text-align:center;' : ''}`, top || both(words(`${SMALL}color:${soft};`, 'Invite code'), space(TIGHT), code(it.ticket.code, `${HERO}color:${ink};`))),
    row('', tear), row(`padding:${NEST} ${side} ${GAP};`, stub || ends(words(`${SMALL}color:${ink};`, it.ticket.once), words(`${SMALL}color:${ink};`, it.ticket.until)))), `bgcolor="${paper}"`);
};

/** Title, sentence, ticket or code, button and what comes after, under each other. Most looks only differ in what stands round it. */
const said = (it: Letter, { ink, soft, less, tint }: Pick<Ways, 'ink' | 'soft' | 'less' | 'tint'>, paper: Paper, title = HERO) => both(
  words(`${title}color:${ink};`, safe(it.title), 'h1'), space(NEST), words(`${READ}color:${soft};`, safe(it.line)),
  it.ticket && space(EDGE) + ticket(it, paper),
  it.code && space(EDGE) + code(it.code, `${HERO}color:${ink};`),
  it.button && space(EDGE) + button(it.button, tint),
  it.after && space(EDGE) + words(`${SMALL}color:${less};`, safe(it.after)));
const framed = (inside: string, top = '0') => row(`padding:${top} ${EDGE} ${EDGE};`, inside);
/** The whole email on its ground. */
const whole = (ground: string, inside: string, more = '') => ({ ground, html: table(`background:${ground};${more}`, inside, `bgcolor="${ground}"`) });

/** What Taylor liked of the others in one: the card and the picture of 10 without the post, the code of 4 and its face for an invite, the short note of 5, the rows of 6, and the coloured paper of a ticket. */
const joined: Idea = { number: 11, name: 'All in one', line: 'A card with its own sky, and a ticket, a code or the facts.', good: 'One layout for every email', bad: 'An invite sends someone’s picture by email',
  make: (asked) => { const { letter } = asked, w = ways(asked), { paper, ink } = w, soft = on(ink, REST, paper), big = 96, ring = 4, whom = big + 2 * ring;
    // Corners inside each other: the ticket has the kit's corner, and the card that much more as stands between them. The picture lies inside the card's line.
    const corner = parseInt(RADIUS) + parseInt(GAP), top = `${corner - 1}px`;
    // Only an invite is about a person: who asks. The rest is about your own account, and you know your own face.
    // It stands on the end of the picture: it takes no height itself, and starts half the picture's width down, less half of itself. A mail app that can't do that shows it above the picture.
    const asks = letter.id === 'invite', who = asks && `<div style="max-height:0;position:relative;text-align:center"><div style="padding-top:34%;padding-top:calc(50% - ${whom / 2}px)"><div style="display:inline-block;border:${ring}px solid ${paper};border-radius:999px;background:${paper}">${face(letter, big)}</div></div></div>`;
    // Straight on the card, a line between them. Only a ticket has coloured paper.
    const facts = ['new', 'address', 'changed'].includes(letter.id) && table('', letter.facts.map(([name, is], i, all) => row(`padding:${i ? GAP : '0'} 0 ${i < all.length - 1 ? GAP : '0'};${i ? `border-top:1px solid ${w.line};` : ''}`, ends(words(`${BODY}color:${ink};`, safe(name)), words(`${BODY}color:${soft};`, safe(is))))).join(''));
    // Everything on the card is one edge apart. Only what belongs together is closer: a title and its line.
    const parts = [
      both(words(`${text('hero-long')}letter-spacing:-0.025em;text-wrap:balance;color:${ink};`, safe(letter.title), 'h1'), space(NEST), words(`${READ}text-wrap:balance;color:${soft};`, safe(letter.brief?.line ?? letter.line))),
      ticket(letter, { ground: paper, paper: on(ink, 0.15, paper), ink, art: w.sky(`${letter.sky} ticket`), centred: true, side: GAP }),
      letter.code && pieces(letter.code, { ...w, paper: on(ink, w.day ? 0.05 : 0.1, paper) }, NEST), facts,
      letter.button && button(letter.button, w.day ? w.tint : glass(ink, paper), true)].filter(Boolean).join(space(EDGE));
    const card = both(row('', both(who, picture(w.sky(`${letter.sky} fading`), `height:auto;border-radius:${top} ${top} 0 0;`))), row(`padding:${asks ? `${parseInt(EDGE) + parseInt(GAP)}px` : NEST} ${GAP} ${letter.button ? GAP : EDGE};text-align:center;`, parts));
    return whole(w.ground, both(row(`padding:${EDGE} ${GAP};`, `<table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${paper}" style="max-width:440px;margin:0 auto;border-collapse:separate;background:${paper};border:1px solid ${w.line};border-radius:${corner}px">${card}</table>`),
      row(`padding:0 ${EDGE} ${EDGE};text-align:center;`, both(letter.after && words(`${SMALL}text-wrap:balance;max-width:320px;margin:0 auto;color:${w.less};`, safe(letter.after).replace(' Not you?', '<br>Not you?')) + space(GAP), foot(w.less, w.mark, true))))); } };

export const ideas: Idea[] = [
  joined,
  { number: 1, name: 'Lighthouse', line: 'The sea from Coast’s sign-in, with its own weather for each email.', good: 'The link opens on the same sea', bad: 'About 80 KB of pictures in each email, for light and dark',
    make: (asked) => { const { letter, phone } = asked, w = ways(asked); return whole(w.ground, both(across(phone, picture(w.sky(letter.sky), `height:auto;${round(phone)}`)), framed(said(letter, w, { ...w, art: w.sky(`${letter.sky} ticket`) }), NEST), framed(foot(w.less, w.mark), NEST))); } },
  { number: 2, name: 'The whole picture', line: 'The sea fills all of it, and the words stand on the water.', good: 'The boldest one', bad: 'Classic Outlook, and maybe Gmail, leave the picture out: only words then',
    make: (asked) => { const { letter, phone } = asked, w = ways(asked); return whole(w.ground, across(phone, table('', row(`${round(phone)}background:${w.ground} url(${w.sky(`${letter.sky} tall`)}) center top / 100% auto no-repeat;`, table('', both(row('padding:88% 0 0;', ''), framed(said(letter, { ...w, soft: w.ink, less: w.soft }, { ...w, art: w.sky(`${letter.sky} ticket`) })), framed(foot(w.soft, w.mark), NEST))))))); } },
  { number: 3, name: 'Only words', line: 'One thing, said very large.', good: 'Looks the same in every mail app', bad: 'The least Coast of them',
    make: (asked) => { const { letter } = asked, w = ways(asked); return whole(w.ground, framed(both(picture(w.mark, 'width:44px;height:44px;', 'Coast', '44'), space(SECTION),
      letter.code ? both(code(letter.code, `${HUGE}color:${w.ink};`), space(GAP), words(`${TITLE}color:${w.ink};`, safe(letter.title), 'h1')) : words(`${HUGE}font-size:44px;color:${w.ink};`, safe(letter.title), 'h1'),
      space(NEST), words(`${READ}color:${w.soft};`, safe(letter.line)), letter.ticket && space(EDGE) + ticket(letter, { ground: w.ground, paper: w.ink, ink: w.ground }), letter.button && space(EDGE) + button(letter.button, w.tint), letter.after && space(SECTION) + words(`${SMALL}color:${w.less};`, safe(letter.after)), space(EDGE), words(`${SMALL}color:${w.less};`, 'Coast on watch.example')), EDGE)); } },
  { number: 4, name: 'Who it’s about', line: 'A large face in the middle, like Who’s watching.', good: 'You see at once who invited you, or whose account it is', bad: 'Sends someone’s picture by email',
    make: (asked) => { const { letter } = asked, w = ways(asked); return whole(w.ground, framed(both(space(EDGE), middle(letter.id === 'test' ? picture(w.mark, 'width:132px;height:132px;', 'Coast', '132') : face(letter, 132)), space(EDGE),
      words(`${HERO}color:${w.ink};`, safe(letter.title), 'h1'), space(NEST), words(`${READ}color:${w.soft};`, safe(letter.line)),
      letter.ticket && space(EDGE) + ticket(letter, { ...w, soft: undefined, centred: true }), letter.code && space(EDGE) + pieces(letter.code, w), letter.button && space(EDGE) + middle(button(letter.button, w.tint)),
      letter.after && space(EDGE) + words(`${SMALL}color:${w.less};`, safe(letter.after)), space(SECTION), foot(w.less, w.mark, true)), EDGE), 'text-align:center;'); } },
  { number: 5, name: 'A note', line: 'The same note you get inside Coast, sent by email.', good: 'The shortest, read in a second', bad: 'Little room, so an invite feels less special',
    make: (asked) => { const { letter } = asked, w = ways(asked), { paper } = w; return whole(w.ground, both(row(`padding:${EDGE} ${GAP} ${GAP};`, table(`background:${paper};border:1px solid ${w.line};border-radius:${RADIUS};`, row(`padding:${GAP};`, both(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="44" valign="top" style="padding:0 12px 0 0">${letter.id === 'test' ? picture(w.mark, 'width:44px;height:44px;', 'Coast', '44') : face(letter, 44)}</td><td valign="middle">${words(`${BODY}color:${w.ink};`, safe(letter.title), 'h1')}${words(`${SMALL}color:${on(w.ink, REST, paper)};`, safe(letter.line))}</td></tr></table>`,
      letter.ticket && space(GAP) + ticket(letter, { ground: paper, paper: on(w.ink, w.day ? 0.1 : 0.15, paper), ink: w.ink }), letter.code && space(GAP) + code(letter.code, `${HERO}color:${w.ink};`), letter.button && space(GAP) + button(letter.button, w.day ? w.tint : glass(w.ink, paper), true))), `bgcolor="${paper}"`)),
      row(`padding:0 ${EDGE} ${EDGE};`, both(letter.after && words(`${SMALL}color:${w.less};`, safe(letter.after)) + space(GAP), foot(w.less, w.mark))))); } },
  { number: 6, name: 'In rows', line: 'The facts as rows, like Security in the sidebar.', good: 'Best for what you have to check, like a new device', bad: 'Dry for an invite, even on a ticket',
    make: (asked) => { const { letter } = asked, w = ways(asked), { paper } = w, side = letter.ticket ? '0' : GAP;
      const rows = letter.facts.map(([name, is], i) => row(i < letter.facts.length - 1 ? `border-bottom:1px solid ${w.line};` : '', `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:${GAP} 0 ${GAP} ${side};${BODY}color:${w.ink}">${safe(name)}</td><td align="right" style="padding:${GAP} ${side} ${GAP} 0;${BODY}color:${on(w.ink, REST, paper)}">${safe(is)}</td></tr></table>`)).join('');
      return whole(w.ground, framed(both(words(`${TITLE}color:${w.ink};`, safe(letter.title), 'h1'), space(GAP),
        letter.ticket ? ticket(letter, { ...w, soft: undefined }, table('', rows), ends(words(`${BODY}color:${w.ink};`, 'Code'), code(letter.ticket.code, `${TITLE}color:${w.ink};`)))
          : table(`background:${paper};border-radius:${RADIUS};`, both(letter.code && row(`padding:${GAP};border-bottom:1px solid ${w.line};`, code(letter.code, `${HERO}color:${w.ink};`)), rows), `bgcolor="${paper}"`),
        letter.button && space(GAP) + button(letter.button, w.tint, true), letter.after && space(GAP) + words(`${SMALL}color:${w.less};`, safe(letter.after)), space(EDGE), foot(w.less, w.mark)), EDGE)); } },
  { number: 7, name: 'What’s on', line: 'Posters from the server, leaning like the network walls.', good: 'An invite shows what’s waiting', bad: 'Tells a stranger’s inbox what you have, and says nothing in a code',
    make: (asked) => { const { letter, phone } = asked, w = ways(asked); return whole(w.ground, both(across(phone, picture(w.sky('wall'), `height:auto;${round(phone)}`)), framed(said(letter, w, { ...w, art: w.sky('ticket wall') }), NEST), framed(foot(w.less, w.mark), NEST))); } },
  { number: 8, name: 'One colour each', line: 'Every kind of email on a card in one of Coast’s colours, with the sun from the logo.', good: 'You know what it is before you read it', bad: 'Louder than anything in Coast',
    make: (asked) => { const { letter } = asked, w = ways(asked), own = letter.tone === 'ink', fill = own ? w.ink : value(letter.tone), ink = own ? w.ground : BLACK, tint = own ? solid(w.ground, w.ink) : solid(BLACK, INK);
      return whole(w.ground, both(row(`padding:${GAP};`, table(`background:${fill};border-radius:${RADIUS};`, both(framed(said(letter, { ink, soft: ink, less: ink, tint }, { ground: fill, paper: BLACK, ink: INK }), EDGE), row(`padding:${NEST} ${EDGE} 0;line-height:0;font-size:0;`, picture(own && w.day ? light : sun, 'height:auto;', 'Coast'))), `bgcolor="${fill}"`)), framed(foot(w.less, w.mark)))); } },
  { number: 9, name: 'Like your mail app', line: 'The sea as a card, with everything else as calm as the mail app itself.', good: 'The same picture in light and dark, so half the size of number 1', bad: 'The least of a scene',
    make: (asked) => { const { letter } = asked, w = ways(asked); return whole(w.ground, both(row(`padding:${GAP} ${GAP} ${EDGE};`, picture(w.sky(`${letter.sky} card`), `height:auto;border-radius:${RADIUS};`)), framed(said(letter, w, { ...w, art: w.sky(`${letter.sky} ticket`) })), framed(foot(w.less, w.mark)))); } },
  { number: 10, name: 'Postcard', line: 'A card from the coast, with a stamp and who sent it.', good: 'The one people would keep', bad: 'Playful for a code or a warning',
    make: (asked) => { const { letter, phone } = asked, w = ways(asked), { paper } = w, soft = on(w.ink, REST, paper), less = on(w.ink, QUIET, paper);
      const stamp = `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${value('accent')}" style="background:${value('accent')};border:2px dashed ${paper};padding:${NEST}">${picture(dark, 'width:44px;height:44px;', 'Coast', '44')}</td></tr></table>`;
      const back = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td valign="top" style="padding:0 ${GAP} 0 0">${face(letter, 44)}${space(NEST)}${words(`${BODY}color:${w.ink};`, letter.who.name)}${words(`${SMALL}color:${less};`, 'watch.example')}</td><td width="64" align="right" valign="top">${stamp}</td></tr></table>`;
      return whole(w.ground, row(`padding:${EDGE} ${GAP};`, table(`background:${paper};border:1px solid ${w.line};border-radius:${RADIUS};`, both(row(`padding:${NEST} ${NEST} 0;`, picture(w.sky(`${letter.sky} card`), 'height:auto;border-radius:12px;')), row(`padding:${GAP} ${phone ? GAP : EDGE} ${EDGE};`, both(back, space(GAP), said(letter, { ink: w.ink, soft, less, tint: w.day ? w.tint : glass(w.ink, paper) }, { ground: paper, paper: on(w.ink, w.day ? 0.1 : 0.15, paper), ink: w.ink, art: w.sky(`${letter.sky} ticket`) }, `${text('hero-long')}letter-spacing:-0.025em;`)))), `bgcolor="${paper}"`))); } },
];
/** The six pieces a code is typed into. Written without spaces between them, so it still copies as one number. On a narrow phone they give up some of their width. */
function pieces(digits: string, { paper, line, ink }: Ways, gap = TIGHT) {
  const wide = 42, all = 6 * wide + 5 * parseInt(gap), part = (px: number) => `${((100 * px) / all).toFixed(2)}%`;
  return `<div style="max-width:${all}px;margin:0 auto;font-size:0;white-space:nowrap">${[...digits.replace(' ', '')].map((digit, i) => `<span style="display:inline-block;box-sizing:border-box;width:${part(wide)};margin-left:${i ? part(parseInt(gap)) : 0};background:${paper};border:1px solid ${line};border-radius:16px;${TITLE}line-height:50px;letter-spacing:0;color:${ink};text-align:center">${digit}</span>`).join('')}</div>`;
}
