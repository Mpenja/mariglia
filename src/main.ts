import '@fontsource/goudy-bookletter-1911/latin-400.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './style.css';
import { type Level, blind } from './ai';
import { BACKS, backUrl } from './backs';
import { DECKS, deckById, fileOf } from './decks';
import { ENDING_MS, scene } from './ending';
import { DEFAULT_RULES, MANIGLIA, type Card, type HandScore, type Match, type Played, type Rules, type Say, type Seat, type State, askFaceUp, card, cardId, dealFaceUp, finishHand, lastTrick, legal, newMatch, partner, play, rank, sideOf, startHand, suit, target, value, whyNot, winnerOf } from './engine';
import { GUIDE_DEALER, guideDeck, tip } from './guide';
import { LANG, setLang, tr } from './lang';
import { setSound, sfx, unlock } from './sound';
import { TABLES, tableById, tableUrl } from './tables';
import { answers, holds, maySpeak, options as sayings, reply, speak } from './talk';
import { think } from './think';
import { BUILT, check, keepFresh, renew, wasAtTable } from './update';
import { NAMES, ORDERS, SIDES, answerText, cap, corner, deck as words, holdText, nameOf, pts, rankMany, rankName, sayText, suitName, theCard } from './words';

interface Settings { deck: string; back: string; table: string; level: Level; sound: boolean; fast: boolean; /** Small letters in the corners of the cards. */ corners: boolean; talk: boolean; rules: Rules }
interface Saved { s: State; /** Not dealt out on screen yet. */ opening: boolean; result: { score: HandScore | null } | null; level: Level; guide?: boolean; /** The final score card has been closed. */ seen?: boolean; /** A match begun as a lesson brings its own deck, and its own answer to whether there is talk. */ deck?: string; talk?: boolean }
const load = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T; } catch { return null; } };
const store = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: play on without saving */ } };
const got = load<Partial<Settings>>('mariglia:settings') ?? {};
const set: Settings = { deck: 'genovesi1875', back: 'candelieri', table: 'pibiones', level: 'hard', sound: true, fast: false, corners: false, talk: true, ...got, rules: { ...DEFAULT_RULES, ...got.rules } };
const app = document.getElementById('app')!;
let game: Saved | null = load<Saved>('mariglia:game');
if (game && !(Array.isArray(game.s?.hands) && game.s.hands.length === 4 && Array.isArray(game.s.log))) game = null;
let run = 0; // changes whenever the table is left, so old animations stop
let screen: 'home' | 'table' = 'home';
/** The deck on screen: yours, unless a lesson has brought its own. */
const deckNow = () => (screen === 'table' && game?.deck) || set.deck;
const talkNow = () => game?.talk ?? set.talk;
const face = (c: Card) => `${import.meta.env.BASE_URL}decks/${deckNow()}/${fileOf(c, words.french, words.queenHigh)}.webp`;
const apply = () => {
  const tb = tableById(set.table), d = deckById(set.deck), root = document.documentElement; set.table = root.dataset.table = tb.id; set.deck = d.id;
  if (!BACKS.some(b => b.id === set.back)) set.back = BACKS[0]!.id;
  words.french = deckById(deckNow()).french; words.queenHigh = (screen === 'table' && game ? game.s.rules : set.rules).queenHigh;
  root.style.setProperty('--edge', tb.edge); root.style.setProperty('--cloth', `url("${tableUrl(tb.id)}")`); root.style.setProperty('--back', `url("${backUrl(set.back)}")`); root.style.setProperty('--paper-img', `url("${new URL(`${import.meta.env.BASE_URL}paper.webp`, document.baseURI).href}")`);
  root.classList.toggle('tabs', set.corners); document.querySelector('meta[name=theme-color]')?.setAttribute('content', tb.edge); setSound(set.sound); store('mariglia:settings', set);
};
const save = () => store('mariglia:game', game);
const aspect = () => deckById(deckNow()).aspect;

type Kid = Node | string | null | false | undefined;
function h(tag: string, props: Record<string, unknown> = {}, ...kids: Kid[]): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'on') e.addEventListener('click', v as () => void); else if (k === 'class') e.className = String(v); else if (v !== undefined && v !== false) e.setAttribute(k, String(v)); }
  for (const k of kids) if (k) e.append(k); return e;
}
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, set.fast ? ms * 0.5 : ms));
const picture = (c: Card) => h('img', { src: face(c), alt: cap(nameOf(c)), draggable: 'false' });
/** A small picture of a card with its corner tab, for trays and lists. */
const mini = (c: Card, cls = '') => h('span', { class: `mini ${cls}` }, picture(c), tab(c));
const tab = (c: Card) => h('b', { class: `tab ${words.french ? 'f' : 'l'}${suit(c)}`, 'aria-hidden': 'true' }, corner(c));
/** Inline drawing, only ever from the fixed strings in this file. */
function svg(box: string, inner: string, cls = ''): Element { const tp = document.createElement('template'); tp.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" class="${cls}" aria-hidden="true">${inner}</svg>`; return tp.content.firstElementChild!; }
const icon = (d: string) => svg('0 0 24 24', `<g fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${d}</g>`);
const ICONS = { talk: '<path d="M4 5h16v11h-8l-5 4v-4H4zM8 9h8M8 12h5"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>' };
/** Little figures as they are woven into Sardinian rugs, one square to a knot. */
const KNOTS = {
  candle: '..#.#.#.. .#######. ...###... ..#####.. .#.###.#. #..###..# ...###... ...###... .#######.', bird: '.##...... ###.....# .##....## .####.### .#######. ..#####.. ...##.... ...#.#... ..##.##..',
  cards: '....#.... ...###... ..##.##.. .##.#.##. ##.###.## .##.#.##. ..##.##.. ...###... ....#....', comb: '#########  #.#.#.#.# #.#.#.#.# #.#.#.#.# ######### ..#####.. .##...##. .##...##. ..#####..'.replace('  ', ' '),
  key: '..#####.. .##...##. .##...##. ..#####.. ....#.... ....###.. ....#.... ....###.. ....#....', star: '#...#...# .#..#..#. ..#.#.#.. ...###... #########  ...###... ..#.#.#.. .#..#..#. #...#...#'.replace('  ', ' '),
  hand: '..#.#.#.. ..#.#.#.. #.#.#.#.. #.#####.. #.######. #########  .#######. ..#####.. ..#####..'.replace('  ', ' '),
};
const knot = (k: keyof typeof KNOTS) => svg('0 0 9 9', KNOTS[k].split(' ').map((l, y) => [...l].map((c, x) => (c === '#' ? `<path d="M${x + 0.04} ${y + 0.04}h.92v.92h-.92z"/>` : '')).join('')).join(''), 'knot') as unknown as Node;

// ───────── title ─────────
function home() {
  if (renew()) return;
  run++; screen = 'home'; apply(); app.replaceChildren();
  const crown = h('div', { class: 'crown' }); ['bH', 'cK', 'c7', 'sK', 'dL'].forEach((id, i) => { const e = mini(card(id)); e.style.transform = `translateX(-50%) rotate(${(i - 2) * 21}deg)`; e.style.zIndex = String(3 - Math.abs(i - 2)); crown.append(e); });
  crown.append(h('img', { src: `${import.meta.env.BASE_URL}arms.svg`, alt: '', class: 'arms' }));
  const live = game && !(game.s.phase === 'matchOver' && game.seen), first = !game && !load('mariglia:taught');
  const start = () => { unlock(); game = { s: newMatch(set.rules, Math.random, set.talk), opening: true, result: null, level: set.level }; save(); table(true); };
  const learn = (talk: boolean) => { unlock(); store('mariglia:taught', true); game = { s: newMatch(talk ? DEFAULT_RULES : MANIGLIA, Math.random, talk, guideDeck(talk), GUIDE_DEALER), opening: true, result: null, level: set.level, guide: true, talk, deck: talk ? 'genovesi1875' : 'napoletane1875' }; save(); table(true); };
  const pickGame = () => {
    const one = (id: string, talk: boolean, name: string, text: string, deck: string) => h('button', { class: 'game', 'data-game': id, on: () => { close(); sure(() => learn(talk))(); } }, h('span', { class: 'strip' }, ...['c7', 'cK', 'sH'].map(x => h('img', { src: `${import.meta.env.BASE_URL}decks/${deck}/${fileOf(card(x), deckById(deck).french, false)}.webp`, alt: '', draggable: 'false' }))), h('span', {}, h('b', {}, name), h('span', {}, text)));
    const close = paper(tr('Which game?', 'Quale gioco?'), one('mariglia', true, 'Mariglia', tr('From Sardinia. You may ask your partner questions and give orders, but everyone hears. Two games out of three. Genoese cards.', 'Dalla Sardegna. Puoi fare domande e dare ordini al compagno, ma sentono tutti. Due partite su tre. Carte genovesi.'), 'genovesi1875'),
      one('maniglia', false, 'Maniglia', tr('Its mainland cousin, from around Gaeta. No talking: you and your partner read each other by the cards. One game. Neapolitan cards.', 'La cugina del continente, dalle parti di Gaeta. Non si parla: tu e il compagno vi capite dalle carte. Una partita sola. Carte napoletane.'), 'napoletane1875'));
  };
  /** Starting anew would throw away a match in progress. */
  const sure = (go: () => void) => () => { if (!live || game!.s.phase === 'matchOver') return go(); ask(tr('Start again?', 'Ricominciare?'), tr('Your unfinished match will be lost.', 'La partita in corso andrà persa.'), tr('Start again', 'Ricomincia'), go); };
  const s = game?.s, note = s && live ? s.phase === 'matchOver' ? tr('The match is over: see how it ended', 'Partita finita: guarda com’è andata') : (s.phase === 'gameOver' || s.games[0] + s.games[1] ? tr(`Games ${s.games[0]} to ${s.games[1]}`, `Partite ${s.games[0]} a ${s.games[1]}`) : tr(`${s.totals[0]} to ${s.totals[1]}`, `${s.totals[0]} a ${s.totals[1]}`)) : '';
  const teach = tr('Play a guided hand', 'Una mano guidata'), fresh = tr('New match', 'Nuova partita'), other = LANG === 'it' ? 'English' : 'Italiano';
  // a candle of the Candelieri: cards for its crown, and the choices as ribbons flying from the pole
  app.append(h('div', { class: 'home' }, h('div', { class: 'name' }, h('h1', {}, 'Mariglia'), h('p', {}, tr('Four players, two sides, and plenty to say', 'In quattro, a coppie, e si può parlare'))), crown,
    h('nav', { class: 'pole' },
      live ? ribbon('main', 'candle', tr('Continue', 'Continua'), note, () => { unlock(); table(false); }) : first ? ribbon('main', 'bird', teach, tr('Learn Mariglia or Maniglia', 'Impara Mariglia o Maniglia'), pickGame) : ribbon('main', 'candle', fresh, '', sure(start)),
      first || live ? ribbon('l green', 'candle', live ? tr('New match', 'Ricomincia') : tr('New match', 'Gioca'), '', sure(start)) : ribbon('l green', 'bird', tr('Guided hand', 'Lezione'), '', pickGame),
      live ? ribbon('r rose', 'bird', tr('Guided hand', 'Lezione'), '', pickGame) : ribbon('r rose', 'hand', other, '', () => setLang(LANG === 'it' ? 'en' : 'it')),
      ribbon('l indigo', 'cards', tr('Cards', 'Carte'), '', cards), ribbon('r wool', 'key', tr('How to play', 'Regole'), '', rules), ribbon('l wool', 'comb', tr('Options', 'Opzioni'), '', options), ribbon('r indigo', 'star', tr('Credits', 'Crediti'), '', credits)),
    seg<Level>(tr('Computer players', 'Giocatori del computer'), [[tr('Easy', 'Facile'), 'easy'], [tr('Hard', 'Difficile'), 'hard']], set.level, v => { set.level = v; if (game) { game.level = v; save(); } })));
}
const ribbon = (cls: string, k: keyof typeof KNOTS, text: string, note: string, on: () => void) => h('button', { class: `rib ${cls}`, on }, knot(k), h('span', {}, h('b', {}, text), note ? h('small', {}, note) : null));
function seg<T>(label: string, opts: [string, T][], cur: T, pick: (v: T) => void) {
  const box = h('div', { class: 'seg', role: 'group', 'aria-label': label });
  opts.forEach(([text, v]) => box.append(h('button', { 'aria-pressed': v === cur, on: () => { pick(v); apply(); [...box.children].forEach((c, i) => c.setAttribute('aria-pressed', String(opts[i]![1] === v))); } }, text)));
  return box;
}

// ───────── pages ─────────
function sheet(title: string, ...kids: Kid[]) {
  const back = document.activeElement as HTMLElement | null;
  const done = h('button', { class: 'done', on: () => { e.remove(); if (screen === 'home') home(); else { if (board) refresh(); back?.focus?.({ preventScroll: true }); } } }, tr('Done', 'Fine'));
  const e = h('section', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('header', {}, h('h1', {}, title), done), ...kids); app.append(e); done.focus({ preventScroll: true }); return e;
}
/** A small paper dialog. Returns what closes it. */
function paper(title: string, ...kids: Kid[]) {
  const back = document.activeElement as HTMLElement | null, close = () => { v.remove(); removeEventListener('keydown', esc); back?.focus?.({ preventScroll: true }); }, esc = (ev: KeyboardEvent) => { if (ev.key === 'Escape') close(); }; addEventListener('keydown', esc);
  const v = h('div', { class: 'veil' }, h('div', { class: 'note', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('h2', {}, title), ...kids, h('button', { class: 'big alt', on: close }, tr('Cancel', 'Annulla'))));
  app.append(v); (v.querySelector('button') as HTMLElement).focus({ preventScroll: true }); return close;
}
function ask(title: string, text: string, yes: string, go: () => void) {
  const close = () => { v.remove(); removeEventListener('keydown', esc); }, esc = (ev: KeyboardEvent) => { if (ev.key === 'Escape') close(); }; addEventListener('keydown', esc);
  const v = h('div', { class: 'veil' }, h('div', { class: 'note', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('h2', {}, title), h('p', {}, text), h('button', { class: 'big', on: () => { close(); go(); } }, yes), h('button', { class: 'big alt', on: close }, tr('Cancel', 'Annulla'))));
  app.append(v); (v.querySelector('.alt') as HTMLElement).focus({ preventScroll: true });
}
const H = (text: string) => h('h2', {}, text), P = (text: string) => h('p', {}, text), UL = (...l: string[]) => h('ul', {}, ...l.map(x => h('li', {}, x))), LAB = (text: string) => h('p', { class: 'lab' }, text);
function picker(cls: string, label: string, items: { id: string; name: string; note: string }[], cur: () => string, choose: (id: string) => void, pic: (id: string) => Node) {
  const box = h('div', { class: `pick ${cls}`, role: 'group', 'aria-label': label });
  items.forEach(b => box.append(h('button', { 'aria-pressed': cur() === b.id, 'data-id': b.id, on: () => { choose(b.id); apply(); box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.id === b.id))); } }, pic(b.id), h('b', {}, b.name), h('small', {}, b.note)))); return box;
}
function toggle(label: string, note: string, cur: boolean, f: (v: boolean) => void) {
  const b = h('button', { class: 'row', role: 'switch', 'aria-checked': cur, on: () => { cur = !cur; b.setAttribute('aria-checked', String(cur)); f(cur); apply(); } }, h('span', {}, label, note ? h('small', {}, note) : null), h('span', { class: 'sw' })); return b;
}
function cards() {
  const strip = (id: string) => { const d = deckById(id); return h('span', { class: 'strip' }, ...['c7', 'cK', 'sH', 'bL'].map(x => h('img', { src: `${import.meta.env.BASE_URL}decks/${id}/${fileOf(card(x), d.french, false)}.webp`, alt: '', draggable: 'false' }))); };
  sheet(tr('Cards', 'Carte'), H(tr('Deck', 'Mazzo')), P(tr('You can change it at any time, even during a hand. The first three are old packs, restored.', 'Puoi cambiarlo quando vuoi, anche durante una mano. I primi tre sono mazzi antichi, restaurati.')), picker('decks', tr('Deck', 'Mazzo'), DECKS, () => game?.deck ?? set.deck, id => { set.deck = id; if (game) { delete game.deck; save(); } }, strip),
    toggle(tr('Corner letters', 'Lettere negli angoli'), tr('A small tab on each card says what it is', 'Una linguetta dice che carta è'), set.corners, v => { set.corners = v; }),
    H(tr('Card backs', 'Dorsi')), picker('grid', tr('Card backs', 'Dorsi'), BACKS, () => set.back, id => { set.back = id; }, id => h('img', { class: 'bk0', src: backUrl(id), alt: '', draggable: 'false' })),
    H(tr('Table', 'Tavolo')), picker('grid', tr('Table', 'Tavolo'), TABLES, () => set.table, id => { set.table = id; }, id => h('span', { class: 'cloth', style: `background-image:url("${tableUrl(id)}")` })));
}
function version() {
  const says = h('small', { 'aria-live': 'polite' }, `${tr('This version', 'Questa versione')}: ${BUILT.toLocaleString(tr('en-US', 'it-IT'), { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}`);
  return h('button', { class: 'row', on: async () => { says.textContent = tr('Looking for a newer version', 'Cerco una versione più recente'); const c = await check(); says.textContent = c === 'latest' ? tr('You have the newest version.', 'Hai la versione più recente.') : c === 'offline' ? tr('Couldn’t check. Are you online?', 'Impossibile controllare. Sei in linea?') : tr('Getting the new version. It opens by itself.', 'Scarico la nuova versione. Si aprirà da sola.'); } }, h('span', {}, tr('Check for updates', 'Cerca aggiornamenti'), says));
}
const MATCH: [string, Match][] = [[tr('Best of three, to 35', 'Due su tre, a 35'), 'bo3'], [tr('Best of three, decider to 45', 'Due su tre, bella a 45'), 'bo3d'], [tr('One game to 35', 'Una partita a 35'), '35'], [tr('One game to 45', 'Una partita a 45'), '45'], [tr('One game to 70', 'Una partita a 70'), '70'], [tr('One game to 71', 'Una partita a 71'), '71']];
function options() {
  const body = h('div'), r = () => set.rules;
  const fill = () => { body.classList.toggle('mute', !talkNow()); body.replaceChildren(
    H(tr('Play', 'Gioco')), toggle(tr('Sound', 'Suoni'), '', set.sound, v => { set.sound = v; setSound(v); unlock(); }), toggle(tr('Faster play', 'Gioco veloce'), tr('Shorter pauses and speech', 'Pause e frasi più brevi'), set.fast, v => { set.fast = v; }),
    LAB(tr('Language', 'Lingua')), seg('Language / Lingua', [['English', 'en'], ['Italiano', 'it']], LANG, v => setLang(v as 'en' | 'it')),
    H(tr('Table talk', 'La parlata')), toggle(tr('Table talk', 'Si parla'), tr('Applies from the next hand', 'Vale dalla prossima mano'), talkNow(), v => { set.talk = v; if (game) { delete game.talk; save(); } body.classList.toggle('mute', !v); }),
    h('div', { class: 'talkrules' }, P(tr('The rest apply from your next new match.', 'Il resto vale dalla prossima partita nuova.')),
      LAB(tr('Who may talk', 'Chi può parlare')), seg(tr('Who may talk', 'Chi può parlare'), [[tr('Side that led', 'Chi ha aperto'), 'lead'], [tr('Side that’s winning', 'Chi sta prendendo'), 'win']], r().who, v => { r().who = v as Rules['who']; }),
      LAB(tr('What may be said', 'Che cosa si può dire')), seg(tr('What may be said', 'Che cosa si può dire'), [[tr('Anything true', 'Tutto, se è vero'), true], [tr('Tournament', 'Da torneo'), false]], r().free, v => { r().free = v; }), h('p', { class: 'fine' }, tr('Tournament: only questions with a yes, no or number for an answer, and orders.', 'Da torneo: solo domande con risposta sì, no o un numero, e ordini.')),
      LAB(tr('Things said per turn', 'Frasi per turno')), seg(tr('Things said per turn', 'Frasi per turno'), [[tr('Two', 'Due'), 2], [tr('No limit', 'Senza limite'), 0]], r().limit, v => { r().limit = v as 0 | 2; }),
      toggle(tr('Hide the 7 of trumps', 'Tacere il 7 di trionfo'), tr('A player asked about sevens may leave it out', 'Chi risponde sui sette può non contarlo'), r().hide7, v => { r().hide7 = v; })),
    H(tr('Rules', 'Regole')), P(tr('These apply from your next new match.', 'Valgono dalla prossima partita nuova.')),
    LAB(tr('Match', 'Partita')), h('div', { class: 'radio', role: 'radiogroup', 'aria-label': tr('Match', 'Partita') }, ...MATCH.map(([text, v]) => h('button', { role: 'radio', 'aria-checked': r().match === v, 'data-match': v, on: () => { r().match = v; apply(); body.querySelectorAll<HTMLElement>('[data-match]').forEach(x => x.setAttribute('aria-checked', String(x.dataset.match === v))); } }, text))),
    LAB(tr('Turned-up card', 'La carta scoperta')), seg(tr('Turned-up card', 'La carta scoperta'), [[tr('Always scores', 'Vale sempre'), 'always'], [tr('Only 6 or more short', 'Solo se mancano 6'), 'six']], r().turned, v => { r().turned = v as Rules['turned']; }), h('p', { class: 'fine' }, tr('The second choice stops the dealer’s side from winning on a lucky card: it scores only if they are 6 or more points short of the target.', 'La seconda scelta evita vittorie per una carta fortunata: vale solo se a chi fa le carte mancano almeno 6 punti.')),
    toggle(tr('Dealing cards face up', 'Carte scoperte'), tr('The dealer may show the first card of a packet to an opponent, and must then do the same for the next player', 'Chi fa le carte può scoprire la prima carta a un avversario, e poi deve farlo anche al giocatore dopo'), r().faceUp, v => { r().faceUp = v; }),
    toggle(tr('Queen beats jack', 'La donna batte il fante'), tr('Genoese decks only', 'Solo con le carte genovesi'), r().queenHigh, v => { r().queenHigh = v; }),
    H(tr('All at once', 'Tutto insieme')), h('button', { class: 'big alt', on: () => { Object.assign(set, { talk: false, deck: 'napoletane1875', rules: { ...MANIGLIA } }); forget(); apply(); fill(); flash(tr('Set to Maniglia', 'Impostata la Maniglia')); } }, 'Maniglia'), h('p', { class: 'fine' }, tr('The mainland cousin, as played near Gaeta: Neapolitan cards, no talk, one game to 35.', 'La cugina del continente, come si gioca vicino a Gaeta: carte napoletane, non si parla, una partita a 35.')),
    h('button', { class: 'big alt', on: () => { Object.assign(set, { talk: true, rules: { ...DEFAULT_RULES } }); forget(); apply(); fill(); flash(tr('Back to the usual rules', 'Di nuovo le regole normali')); } }, tr('Usual rules', 'Regole normali')),
    H(tr('Updates', 'Aggiornamenti')), version()); };
  fill(); sheet(tr('Options', 'Opzioni'), body);
}
const forget = () => { if (game) { delete game.deck; delete game.talk; save(); } };
function flash(text: string) { const e = h('div', { class: 'flash', role: 'status' }, text); app.append(e); setTimeout(() => e.remove(), 1800); }
/** The order of the cards, in a suit of the deck in use. */
const orderStrip = (x: number) => h('div', { class: 'order' }, ...[9, 8, 7, 6, 5].map(r => h('div', {}, mini(x * 10 + r), h('b', {}, cap(rankName(r))), h('small', {}, pts(value(x * 10 + r))))), h('p', {}, tr('Then 6, 5, 4, 3 and 2, worth nothing. The Sardinians call them frilli.', 'Poi 6, 5, 4, 3 e 2, che non valgono niente: i frilli.')));
function rules() {
  sheet(tr('How to play', 'Come si gioca'),
    P(tr('You and Grazia, across the table, play against Bachisio and Gavino. Play goes anticlockwise.', 'Tu e Grazia, di fronte a te, giocate contro Bachisio e Gavino. Si gioca in senso antiorario.')),
    H(tr('The cards', 'Le carte')), P(tr('The 7 is the highest card in each suit. It is called the mariglia.', 'Il 7 è la carta più alta di ogni seme: è la mariglia.')), orderStrip(1),
    H(tr('The deal', 'La distribuzione')), P(tr('Everyone gets ten cards. The dealer’s last card is turned up: its suit is trumps, and beats the other three. If the card is worth points, the dealer’s side scores them at once.', 'Dieci carte a testa. L’ultima carta di chi le fa si scopre: il suo seme è il trionfo e batte gli altri tre. Se la carta vale punti, la coppia di chi fa le carte li segna subito.')),
    H(tr('Playing', 'Le prese')), UL(tr('Follow the suit that was led if you can.', 'Rispondi al seme giocato, se puoi.'), tr('If an opponent is winning the trick, beat them if you can.', 'Se sta prendendo un avversario, superalo se puoi.'), tr('If you have none of that suit and an opponent is winning, you must trump, if your trump would win.', 'Se non hai quel seme e sta prendendo un avversario, devi tagliare, se il tuo trionfo può vincere.'), tr('If your partner is winning, you needn’t beat or trump.', 'Se sta prendendo il tuo compagno, non devi superarlo né tagliare.')), P(tr('Whoever wins a trick leads the next. Tap a card you can’t play and the game tells you why.', 'Chi vince una presa gioca per primo la successiva. Se tocchi una carta che non puoi giocare, il gioco ti dice perché.')),
    H(tr('Talking', 'La parlata')), P(tr('Usually only the side that led the trick may talk, and only the player whose turn it is may begin. You can ask, tell or give an order. Everything must be true, and everyone hears it, your opponents too.', 'Di solito parla solo la coppia che ha aperto la presa, e comincia solo chi è di turno. Puoi chiedere, dire o ordinare. Tutto deve essere vero, e sentono tutti, anche gli avversari.')), P(tr('The two-things-per-turn limit is this app’s own, to keep the game moving. You can remove it in Options. Customs change from table to table.', 'Il limite di due frasi per turno è di quest’app, per non rallentare il gioco. Puoi toglierlo nelle Opzioni. Le usanze cambiano da un tavolo all’altro.')),
    H(tr('Scoring', 'I punti')), P(tr('Each trick is worth 1 point, plus the points on its cards: 70 in all. The side with more than 35 scores the difference. At 35 each, nobody scores.', 'Ogni presa vale 1 punto, più i punti delle carte: 70 in tutto. La coppia che supera 35 segna la differenza. Sul 35 pari non segna nessuno.')), P(tr('The first side to 35 wins the game, and two games win the match. Options has other lengths.', 'Vince la partita chi arriva a 35, e servono due partite su tre. Nelle Opzioni trovi altri formati.')),
    H(tr('At the table', 'Al tavolo')), UL(tr('Tap a card to lift it, and tap it again to play it.', 'Tocca una carta per alzarla, toccala di nuovo per giocarla.'), tr('Hold any face-up card to see it large.', 'Tieni premuta una carta scoperta per vederla in grande.'), tr('Tap the tricks you have won to see the last one.', 'Tocca le prese per rivedere l’ultima.')));
}
function credits() {
  const links = (...l: [string, string][]) => h('p', { class: 'src' }, ...l.map(([text, u]) => h('a', { href: u, target: '_blank', rel: 'noopener' }, text)));
  sheet(tr('Credits', 'Crediti'), P(tr('Free, with no ads, and not for sale. Found a mistake in the rules or the text?', 'Gratuita, senza pubblicità e non in vendita. Hai trovato un errore nelle regole o nei testi?')), links([tr('Tell us on GitHub', 'Scrivici su GitHub'), 'https://github.com/Mpenja/mariglia/issues']),
    H(tr('Rules', 'Regole')), P(tr('From the page at pagat.com by John McLeod, and Zach Smith’s 2020 article on Mariglia, retold in our own words. Smith learned the game with the help of Nicola Setta, /u/bainjio and Antonio Camarda.', 'Dalla pagina di John McLeod su pagat.com e dall’articolo di Zach Smith del 2020, raccontate con parole nostre. Smith ha imparato il gioco grazie a Nicola Setta, /u/bainjio e Antonio Camarda.')), links(['pagat.com', 'https://www.pagat.com/manille/mariglia.html']),
    ...DECKS.flatMap(d => [H(d.name), h('p', { lang: 'en' }, d.credit), links(...d.links)]),
    H(tr('Card backs, tables and sounds', 'Dorsi, tavoli e suoni')), P(tr('Drawn for this game, apart from Palazzo Reale and Scozzese, the backs of the two old packs, which keep their packs’ terms. The cards were recorded at a real table.', 'Disegnati per questo gioco, tranne Palazzo Reale e Scozzese, i dorsi dei due mazzi antichi, che ne seguono le condizioni. I suoni sono registrati a un vero tavolo.')),
    H(tr('Icon', 'Icona')), P(tr('A new drawing after the arms of the Province of Sassari. This app has no connection with the Province.', 'Un nuovo disegno ispirato allo stemma della Provincia di Sassari. Quest’app non ha alcun legame con la Provincia.')),
    H(tr('Code and typefaces', 'Codice e caratteri')), P(tr('The code is GPL-3.0. Goudy Bookletter 1911 and Alegreya Sans, SIL Open Font License.', 'Il codice è GPL-3.0. Goudy Bookletter 1911 e Alegreya Sans, SIL Open Font License.')), links([tr('Source code', 'Codice sorgente'), 'https://github.com/Mpenja/mariglia']));
}

// ───────── table ─────────
let board: HTMLElement, scoreEl: HTMLElement, coach: HTMLElement | null = null, bar2: HTMLElement, trumpEl: HTMLElement, tags: HTMLElement[] = [], els: HTMLElement[] = [], pileTags: HTMLElement[] = [];
let hint: Card = -1, pulse = false, busy = true, pick = -1, tray: HTMLElement | null = null;
/** The trick as drawn: it stays on the table a moment after the rules have cleared it. */
let shown: Played[] = [], won = -1;
const BASE = 200, GAP = 4; // every card is this tall, and is scaled into place
const refresh = () => { apply(); els.forEach((e, c) => { const i = e.querySelector('img')!; i.src = face(c); i.alt = cap(nameOf(c)); e.querySelector('.tab')!.replaceWith(tab(c)); }); board.style.setProperty('--w', `${BASE * aspect()}px`); layout(); };

function table(fresh: boolean) {
  run++; screen = 'table'; apply(); app.replaceChildren(); pick = -1; tray = null; coach = null; won = -1; stockNow = []; dealt = told = true; waitingFor = ''; hint = -1; pulse = false; const s = game!.s; shown = s.trick.slice();
  const btn = (label: string, d: string, on: () => void) => h('button', { 'aria-label': label, on }, icon(d) as unknown as Node);
  scoreEl = h('div', { class: 'score' }); board = h('div', { class: 'board' }); board.style.setProperty('--h', `${BASE}px`); board.style.setProperty('--w', `${BASE * aspect()}px`);
  app.append(h('div', { class: 'bar' }, btn(tr('Back to menu', 'Torna al menu'), '<path d="M15 5l-7 7 7 7"/>', home), scoreEl, btn(tr('Card order', 'Ordine delle carte'), '<path d="M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.500v.01M12 3a9 9 0 1 0 .01 0"/>', orderTray)));
  if (game!.guide) app.append(coach = h('div', { class: 'coach', role: 'status', 'aria-live': 'polite' }, tr('You and Grazia play against Bachisio and Gavino. Win tricks together, and count the points on the cards in them.', 'Tu e Grazia giocate contro Bachisio e Gavino. Fate prese insieme: contano i punti delle carte che contengono.')));
  app.append(board); board.addEventListener('click', e => { if (e.target === board) { if (pick >= 0) { pick = -1; layout(); } } });
  els = Array.from({ length: 40 }, (_, c) => { const e = h('div', { class: 'card', 'data-card': cardId(c) }, h('div', { class: 'bk' }), h('div', { class: 'fc' }, picture(c), tab(c))); hold(e, c); board.append(e); return e; });
  tags = NAMES.map(() => { const g = h('div', { class: 'tag' }); board.append(g); return g; });
  pileTags = [0, 1].map(i => { const g = h('button', { class: 'ptag', on: lastTray, 'aria-label': `${SIDES[i]}: ${tr('last trick', 'ultima presa')}` }); board.append(g); return g; });
  trumpEl = h('button', { class: 'trump', on: () => { const c = game!.s.turned; if (knownTrump()) zoom(c); } }); bar2 = h('div', { class: 'band' }); board.append(trumpEl, bar2);
  if (fresh || game!.opening) void dealIn(); else { layout(); if (game!.result) results(); else void loop(); }
}
const knownTrump = () => !game!.opening || dealt;
let dealt = true, told = true;
/** A tap picks a card. Holding it shows it large. */
function hold(e: HTMLElement, c: Card) {
  let t = 0, x = 0, y = 0, long = false; const stop = () => clearTimeout(t);
  e.addEventListener('pointerdown', ev => { long = false; x = ev.clientX; y = ev.clientY; stop(); if (e.classList.contains('up')) t = window.setTimeout(() => { long = true; zoom(c); }, 420); });
  e.addEventListener('pointermove', ev => { if (Math.hypot(ev.clientX - x, ev.clientY - y) > 12) stop(); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(k, stop);
  e.addEventListener('contextmenu', ev => ev.preventDefault()); e.addEventListener('click', () => { if (long) { long = false; return; } tap(c); });
}
function zoom(c: Card) {
  document.querySelector('.zoom')?.remove(); const close = () => { z.remove(); removeEventListener('keydown', esc); }, esc = (ev: KeyboardEvent) => { if (ev.key === 'Escape') close(); }; addEventListener('keydown', esc);
  const born = performance.now(), z = h('div', { class: 'veil zoom', role: 'dialog', 'aria-label': cap(nameOf(c)), on: () => { if (performance.now() - born > 350) close(); } }, h('div', {}, picture(c), h('b', {}, cap(nameOf(c))), h('span', {}, `${suit(c) === game?.s.trump && screen === 'table' ? tr('Trump, ', 'Trionfo, ') : ''}${value(c) ? pts(value(c)) : tr('worth no points', 'non vale punti')}`)));
  z.addEventListener('contextmenu', ev => ev.preventDefault()); app.append(z);
}
interface Geo { W: number; H: number; hh: number; handY: number; bandY: number; top: number; sh: number; cy: number; th: number; ty: number; by: number }
function geo(): Geo {
  const W = board.clientWidth, H = board.clientHeight, a = aspect(), rows = 2, hh = Math.min((W - 12 - GAP * 4) / 5 / a, H * 0.2), top = Math.min(H * 0.095, 66), sh = Math.min(H * 0.08, 54);
  const handY = H - rows * hh - (rows - 1) * GAP - 8, bandY = handY - 54, ty = top + 32, by = bandY - 4, th = Math.min((by - ty) * 0.42, W * 0.265 / a);
  return { W, H, hh, handY, bandY, top, sh, cy: (ty + by) / 2, th, ty, by };
}
const order = (l: Card[]) => { const t = game!.s.trump, by = [t, ...[0, 1, 2, 3].filter(x => x !== t)]; if (words.french) { const rest = by.slice(1), red = (x: number) => x < 2; rest.sort((a, b) => Number(red(a) === red(by[0]!)) - Number(red(b) === red(by[0]!))); if (rest.length === 3 && red(rest[0]!) === red(rest[1]!)) [rest[1], rest[2]] = [rest[2]!, rest[1]!]; by.splice(1, 3, ...rest); } return l.slice().sort((x, y) => by.indexOf(suit(x)) - by.indexOf(suit(y)) || y - x); };
/** Where a card in the trick lies: towards the player who played it. */
const spot = (g: Geo, p: Seat, th = g.th) => { const w = th * aspect(); return { x: g.W / 2 - w / 2 + [0, w * 0.98, 0, -w * 0.98][p]!, y: g.cy - th / 2 + [th * 0.5, 0, -th * 0.5, 0][p]! }; };
/** Finished tricks, by the side that took them. */
function piles(s: State): [Card[], Card[]] { const out: [Card[], Card[]] = [[], []]; for (let i = 0; i + 4 <= s.log.length; i += 4) { const t = s.log.slice(i, i + 4); out[sideOf(t[winnerOf(t, s.trump)]!.seat)].push(...t.map(x => x.card)); } return out; }
const myTurn = () => !busy && game!.s.turn === 0 && game!.s.phase === 'play' && !game!.s.pending;
/** Puts every card where the state says it is; the style sheet does the moving. */
let stockNow: Card[] = [];
function layout(delay?: (c: Card) => number) {
  const stock = stockNow;
  if (screen !== 'table') return;
  const g = geo(), s = game!.s, a = aspect(), mine = myTurn(), ok = mine ? legal(s.hands[0]!, s.trick, s.trump, 0) : [], done = new Set<Card>();
  const put = (c: Card, x: number, y: number, ht: number, up: boolean, zi: number) => {
    const e = els[c]!, my = up && s.hands[0]!.includes(c); done.add(c); e.style.transitionDelay = delay ? `${delay(c)}ms` : '0ms'; e.style.transform = `translate(${x}px,${y}px) scale(${ht / BASE})`; e.style.zIndex = String(zi);
    e.classList.toggle('up', up); e.setAttribute('aria-hidden', String(!up)); e.classList.toggle('mine', my); e.classList.toggle('pick', pick === c); e.classList.toggle('no', my && mine && !ok.includes(c)); e.classList.toggle('won', won === c); e.classList.toggle('good', my && mine && hint === c);
    if (my) { e.setAttribute('role', 'button'); e.setAttribute('tabindex', '0'); e.setAttribute('aria-label', cap(nameOf(c)) + (mine && !ok.includes(c) ? tr(', can’t be played', ', non si può giocare') : '')); } else { e.removeAttribute('role'); e.removeAttribute('tabindex'); e.removeAttribute('aria-label'); }
  };
  const cx = g.W / 2; stock.forEach((c, i) => put(c, cx - g.th * a / 2 - i * 0.15, g.cy - g.th / 2 - i * 0.2, g.th, false, i));
  const onTable = new Set(shown.map(x => x.card)), ps = piles(s), w0 = 34, tight = g.by - g.ty < 330, in0 = tight ? 48 : 8, px = [in0, g.W - (tight ? 66 : 8) - w0], py = [g.by - w0 / a - 2, g.ty - 2];
  ps.forEach((l, side) => l.forEach((c, i) => { if (!onTable.has(c)) put(c, px[side]! + (side ? -1 : 1) * Math.min(i, 30) * 0.25, py[side]! - Math.min(i, 30) * 0.15, w0 / a, false, i); }));
  shown.forEach((t, i) => { const p = spot(g, t.seat); put(t.card, p.x, p.y, g.th, true, 30 + i); });
  if (!stock.length) {
    const hand = order(s.hands[0]!), w = g.hh * a, cols = hand.length > 5 ? 5 : Math.max(hand.length, 1);
    hand.forEach((c, i) => { const r = hand.length > 5 ? Math.floor(i / 5) : 1, n = r ? hand.length - (hand.length > 5 ? 5 : 0) : 5, k = i - (hand.length > 5 ? r * 5 : 0), up = pick === c, z = up ? 1.1 : 1, inRow = Math.min(cols, n); put(c, Math.min(Math.max((g.W - inRow * w - (inRow - 1) * GAP) / 2 + k * (w + GAP) - w * (z - 1) / 2, 2), g.W - w * z - 2), g.handY + r * (g.hh + GAP) - (up ? (r ? g.hh * 0.14 : 4) : 0), g.hh * z, true, up ? 69 : 50 + i); });
    const m = s.hands[2]!, mw = g.top * a, room = g.W - 2 * (g.top * a + 58), st = Math.min(mw * 0.6, (room - mw) / 9); m.forEach((c, i) => put(c, cx - (mw + st * (m.length - 1)) / 2 + i * st, 6, g.top, false, 10 + i));
    for (const p of [1, 3]) { const l = s.hands[p]!, hi = g.by - g.ty - (tight ? 84 : 2 * (w0 / a + 24) + 34), d = Math.max(0, Math.min(g.sh * 0.34, (hi - g.sh) / 9)), y0 = g.cy - (g.sh + d * (l.length - 1)) / 2 + 14; l.forEach((c, i) => put(c, p === 1 ? g.W - g.sh * a - 6 : 6, y0 + i * d, g.sh, false, 10 + i)); }
  }
  els.forEach((e, c) => { e.style.visibility = done.has(c) ? '' : 'hidden'; });
  // names
  const side = (p: Seat) => { const l = s.hands[p]!, hi = g.by - g.ty - (tight ? 84 : 2 * (w0 / a + 24) + 34), d = Math.max(0, Math.min(g.sh * 0.34, (hi - g.sh) / 9)); return g.cy - (g.sh + d * Math.max(0, l.length - 1)) / 2 - 7; };
  const at: [number, number][] = [[0, 0], [g.W, side(1)], [cx, g.top + 9], [0, side(3)]];
  tags.forEach((e, i) => { e.className = `tag${s.turn === i && s.phase === 'play' && !stock.length ? ' on' : ''}`; e.style.visibility = i ? '' : 'hidden'; e.textContent = NAMES[i]! + (s.dealer === i ? tr(' (dealer)', ' (mazzo)') : ''); if (i % 2 && s.dealer === i) e.textContent = `${NAMES[i]}\n${tr('dealer', 'mazzo')}`; const half = e.offsetWidth / 2 + 5; e.style.left = `${Math.min(Math.max(at[i]![0], half), g.W - half)}px`; e.style.top = `${at[i]![1] - (i % 2 && s.dealer === i ? 18 : 0)}px`; });
  pileTags.forEach((e, i) => { const n = s.tricks[i as 0 | 1]; e.hidden = !n || !!stock.length; e.textContent = tr(`${n} trick${n === 1 ? '' : 's'}`, `${n} pres${n === 1 ? 'a' : 'e'}`); e.style.left = i ? '' : `${in0 - 2}px`; e.style.right = i ? `${tight ? 64 : 6}px` : ''; e.style.top = `${i ? py[1]! : py[0]! - 22}px`; e.style.height = `${w0 / a + 22}px`; e.dataset.side = String(i); });
  // trumps
  const tk = !stock.length || dealt; trumpEl.hidden = !tk; trumpEl.setAttribute('aria-label', `${tr('Trumps', 'Trionfo')}: ${suitName(s.trump)}`); trumpEl.replaceChildren(mini(s.turned), h('span', {}, h('small', {}, tr('Trumps', 'Trionfo')), cap(suitName(s.trump)))); trumpEl.style.setProperty('--mh', `${g.top}px`);
  scoreEl.replaceChildren(...SIDES.map((n, i) => h('span', {}, n, h('b', {}, String(s.totals[i as 0 | 1] - (game!.opening && !told && sideOf(s.dealer) === i && s.phase !== 'deal' ? s.turnedPts : 0))))), h('i', {}, `${tr('to', 'a')} ${target(s)}${s.rules.match.startsWith('bo3') ? ` · ${s.games[0]}–${s.games[1]}` : ''}`));
  band(g, stock.length > 0);
}
function band(g: Geo, dealing: boolean) {
  const s = game!.s; bar2.style.top = `${g.bandY}px`; if (dealing) return bar2.replaceChildren();
  const mine = myTurn(), known = (s.talk || s.rules.faceUp) && s.phase === 'play', kids: Kid[] = [];
  const who = s.dealer === 0 ? tr('Your turn (dealer)', 'Tocca a te (mazzo)') : tr('Your turn', 'Tocca a te');
  if (mine && pick >= 0) {
    const w = whyNot(pick, s.hands[0]!, s.trick, s.trump, 0);
    kids.push(h('span', { class: `what${w ? ' bad' : ''}`, role: 'status' }, w ? why(w) : cap(nameOf(pick))), w ? null : h('button', { class: 'main', 'data-act': 'play', on: () => void go(pick) }, tr('Play', 'Gioca')));
  } else kids.push(h('span', { class: `what${mine ? ' on' : ''}` }, mine ? who : ''), known ? h('button', { 'data-act': 'said', on: saidTray }, icon(ICONS.list) as unknown as Node, s.talk ? tr('Said so far', 'Già detto') : tr('Shown', 'Viste')) : null, mine && maySpeak(s) && sayings(s).length ? h('button', { class: `main${pulse ? ' pulse' : ''}`, 'data-act': 'talk', on: () => talkTray() }, icon(ICONS.talk) as unknown as Node, tr('Talk', 'Parla')) : null);
  bar2.replaceChildren(...kids.filter((x): x is Node => !!x));
}
function why(w: 'follow' | 'beat' | 'trump' | 'overtrump'): string {
  const s = game!.s, led = suitName(suit(s.trick[0]!.card)), best = s.trick[winnerOf(s.trick, s.trump)]!, who = NAMES[best.seat]!;
  return w === 'follow' ? tr(`Not that one: you have ${led}, so you must follow.`, `Non puoi: hai ${led}, devi rispondere.`) : w === 'beat' ? tr(`Not that one: ${who} is winning, and you can beat ${theCard(best.card)}.`, `Non puoi: prende ${who}, e tu puoi superare ${theCard(best.card)}.`)
    : w === 'trump' ? tr(`Not that one: ${who} is winning, so you must trump.`, `Non puoi: prende ${who}, devi tagliare.`) : tr(`Not that one: ${who} trumped, and you have a higher trump.`, `Non puoi: ${who} ha tagliato e hai un trionfo più alto.`);
}

// ── trays: paper that slides up over the hand
function openTray(title: string, cls: string, close: (() => void) | null, ...kids: Kid[]) {
  tray?.remove(); const back = document.activeElement as HTMLElement | null;
  const e: HTMLElement = h('div', { class: `tray ${cls}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('header', {}, h('h2', {}, title), close ? h('button', { 'data-close': '1', on: () => { shut(); close(); back?.focus?.({ preventScroll: true }); } }, tr('Close', 'Chiudi')) : null), ...kids); tray = e; app.append(e);
  if (!app.querySelector('.sheet')) (e.querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true }); return e;
}
const shut = () => { tray?.remove(); tray = null; if (waitingFor === 'answer') answerTray(); else if (waitingFor === 'face') faceTray(); };
let waitingFor: '' | 'answer' | 'face' = '';
const orderTray = () => openTray(tr('Card order', 'Ordine delle carte'), 'ord', () => {}, orderStrip(dealt ? game!.s.trump : 1), !dealt ? null : P(tr(`Trumps are ${suitName(game!.s.trump)}. A trump beats any card of another suit. Each trick is worth 1 point more.`, `Il trionfo è ${suitName(game!.s.trump)}: batte ogni carta degli altri semi. Ogni presa vale 1 punto in più.`)), h('button', { class: 'big alt', on: () => { shut(); rules(); } }, tr('How to play', 'Come si gioca')));
function lastTray() { const l = lastTrick(game!.s); if (!l.length) return; const w = l[winnerOf(l, game!.s.trump)]!.seat; openTray(tr('Last trick', 'Ultima presa'), 'last', () => {}, h('div', { class: 'four' }, ...l.map(x => h('div', { class: x.seat === w ? 'win' : '' }, mini(x.card), h('small', {}, NAMES[x.seat]!)))), P(tr(`${w ? `${NAMES[w]} took it` : 'You took it'}: ${pts(1 + l.reduce((a, x) => a + value(x.card), 0))}.`, `${w ? `L’ha presa ${NAMES[w]}` : 'L’hai presa tu'}: ${pts(1 + l.reduce((a, x) => a + value(x.card), 0))}.`))); }
function saidTray() {
  const s = game!.s, gone = new Set(s.log.map(x => x.card));
  const rows = [2, 1, 3, 0].map(p => {
    const up = [...new Set([...(p === s.dealer ? [s.turned] : []), ...s.shown[p]!])].filter(c => !gone.has(c)), l = holds(s, p).filter(x => !(x.k === 'have' && x.n < 1 && (gone.has(x.x) || s.log.some(y => y.card === x.x)))), told = up.filter(c => !l.some(x => x.k === 'have' && x.x === c));
    const o = s.said.filter(d => d.seat === p && d.say.t === 'order' && (d.say.k === 'charge' || d.at >= s.log.length - s.trick.length - 4)).at(-1), list = [...told.map(c => tr(`Has ${theCard(c)} (seen in the deal)`, `Ha ${theCard(c)} (vista nel dare le carte)`)), ...l.map(holdText), ...(o ? [tr(`Said “${sayText(o.say)}”`, `Ha detto «${sayText(o.say)}»`)] : [])];
    return h('div', { class: 'who' }, h('b', {}, NAMES[p]!), list.length ? h('ul', {}, ...list.map(x => h('li', {}, x))) : h('p', {}, tr('Nothing yet', 'Ancora niente')));
  });
  openTray(s.talk ? tr('Said so far', 'Già detto') : tr('Cards shown', 'Carte viste'), 'said', () => {}, h('div', { class: 'scroll' }, ...rows), h('p', { class: 'fine' }, tr('Counts go down as cards are played.', 'I numeri scendono via via che si gioca.')));
}
let talkTab: Say['t'] = 'ask';
function talkTray() {
  const s = game!.s, all = sayings(s); if (!all.length) return;
  const has = (t: Say['t']) => all.some(o => o.t === t), tabs = ([['ask', tr('Ask', 'Chiedi')], ['tell', tr('Tell', 'Di’')], ['order', tr('Order', 'Ordina')]] as [Say['t'], string][]).filter(([t]) => has(t)); if (!has(talkTab)) talkTab = tabs[0]![0];
  const chip = (y: Say, text: string, note = '', kid?: Node) => h('button', { class: 'chip', 'data-say': `${y.t}-${y.k}${'x' in y ? `-${y.k === 'have' ? cardId(y.x) : y.x}` : ''}`, 'aria-label': kid ? sayText(y) : undefined, on: () => { shut(); void say(y); } }, kid ?? null, text ? h('span', {}, text, note ? h('small', {}, note) : null) : null), body = h('div', { class: 'scroll' });
  const fill = () => {
    const of = all.filter(o => o.t === talkTab), k = (x: Say['k']) => of.filter(o => o.k === x), num = (o: Say) => (o as { x: number }).x, kids: Kid[] = [];
    if (talkTab === 'ask') kids.push(LAB(tr(`How many does ${NAMES[2]} have?`, `Quante ne ha ${NAMES[2]}?`)), h('div', { class: 'chips' }, ...k('count').map(o => chip(o, cap(suitName(num(o))) + (num(o) === s.trump ? tr(' (trumps)', ' (trionfo)') : ''))), ...k('rank').map(o => chip(o, cap(rankMany(num(o))))), ...k('points').map(o => chip(o, tr('Points', 'Punti')))),
      LAB(tr('Does she have this card?', 'Ha questa carta?')), h('div', { class: 'chips cards' }, ...k('have').filter(o => value(num(o)) > 0).sort((a, b) => rank(num(b)) - rank(num(a)) || num(a) - num(b)).map(o => chip(o, '', '', mini(num(o))))));
    else if (talkTab === 'tell') kids.push(LAB(tr('I have…', 'Ho…')), h('div', { class: 'chips cards' }, ...order(k('have').map(num)).map(c => chip({ t: 'tell', k: 'have', x: c }, '', '', mini(c)))), LAB(tr('How many I have', 'Quante ne ho')), h('div', { class: 'chips' }, ...k('count').map(o => { const n = s.hands[0]!.filter(c => suit(c) === num(o)).length; return chip(o, sayText(o, n).replace(/\.$/, '')); })));
    else kids.push(h('div', { class: 'chips tall' }, ...of.map(o => (o.k === 'lead' ? chip(o, sayText(o).replace(/\.$/, ''), num(o) === s.trump ? tr('Trumps', 'Trionfo') : '') : chip(o, ORDERS[o.k as 'win'].say.replace(/\.$/, ''), ORDERS[o.k as 'win'].what)))));
    body.replaceChildren(...kids.filter((x): x is Node => !!x));
  };
  const sg = tabs.length > 1 ? seg(tr('Kind', 'Tipo'), tabs.map(([t, n]) => [n, t] as [string, Say['t']]), talkTab, v => { talkTab = v; fill(); }) : null; fill();
  openTray(tr('Say to Grazia', 'Di’ a Grazia'), 'talk', () => {}, sg, body, h('p', { class: 'fine' }, tr(`Bachisio and Gavino will hear it too.${s.rules.limit ? ` ${s.rules.limit - s.spoke} left this turn.` : ''}`, `Sentono anche Bachisio e Gavino.${s.rules.limit ? ` Ancora ${s.rules.limit - s.spoke} per questo turno.` : ''}`)));
}
/** A speech bubble next to a player. */
async function bubble(p: Seat, text: string, ms = 1500) {
  const g = geo(), e = h('div', { class: `bubble b${p}`, role: 'status' }, text); e.style.top = `${[g.bandY - 6, g.cy - g.th * 0.2, g.top + 34, g.cy - g.th * 0.2][p]}px`; board.append(e); await wait(ms + text.length * 12); e.remove();
}
const aiAnswer = (s: State) => { const l = answers(s); return l[l.length > 1 && Math.random() < 0.5 ? 1 : 0]!; };
/** You say something, and hear the answer. */
async function say(y: Say) {
  const me = run, s = game!.s; if (!myTurn()) return; if (!sayings(s).some(o => JSON.stringify(o) === JSON.stringify(y))) return layout(); busy = true; pick = -1; speak(s, y); save(); layout(); const n = s.said.at(-1)?.ans; await bubble(0, sayText(y, n), 900); if (me !== run) return;
  if (s.pending) { const q = s.pending.say, ans = aiAnswer(s); reply(s, ans); save(); await bubble(2, answerText(q, ans), 1500); if (me !== run) return; }
  else if (y.t === 'order') { await bubble(2, tr('All right.', 'Va bene.'), 600); if (me !== run) return; }
  void loop();
}
/** Grazia has asked you something: the true answer is ready to be said. */
function answerTray() {
  const s = game!.s, q = s.pending!; waitingFor = 'answer'; const l = answers(s);
  const relevant = s.hands[0]!.filter(c => (q.say.k === 'count' ? suit(c) === q.say.x : q.say.k === 'rank' ? rank(c) === q.say.x : q.say.k === 'have' ? c === q.say.x : value(c) > 0));
  tray?.remove(); tray = null; openTray(tr('Grazia asks you', 'Grazia ti chiede'), 'ans', null, h('p', { class: 'ask' }, `“${sayText(q.say)}”`), relevant.length ? h('div', { class: 'chips cards' }, ...order(relevant).map(c => mini(c))) : null,
    ...l.map((n, i) => h('button', { class: `big${i ? ' alt' : ''}`, 'data-ans': n, on: () => { waitingFor = ''; shut(); reply(s, n); save(); const me = run; void bubble(0, answerText(q.say, n), 900).then(() => { if (me === run) void loop(); }); } }, answerText(q.say, n))), h('p', { class: 'fine' }, l.length > 1 ? tr('Your rules let you leave out the 7 of trumps.', 'Le tue regole ti permettono di tacere il 7 di trionfo.') : tr('Answers are always true.', 'Le risposte sono sempre vere.')));
}
/** You deal, and may turn cards up. `chosen` hears what you decide. */
let chosen: (yes: boolean) => void = () => {};
function faceTray() {
  const s = game!.s, q = askFaceUp(s); if (!q) return; waitingFor = 'face'; const [a, b] = q.to;
  const pickIt = (yes: boolean) => { waitingFor = ''; shut(); chosen(yes); };
  tray?.remove(); tray = null; openTray(tr('Deal face up?', 'Carta scoperta?'), 'face', null, P(tr(`Trumps are ${suitName(s.trump)}. ${q.round ? 'In this second packet, you' : 'You'} may turn up ${NAMES[a]}’s first card. ${b ? `Then ${NAMES[b]}` : 'Then you'} must get one face up too. A trump is followed by another.`, `Il trionfo è ${suitName(s.trump)}. ${q.round ? 'In questo secondo giro puoi' : 'Puoi'} scoprire la prima carta di ${NAMES[a]}. Poi va scoperta anche ${b ? `a ${NAMES[b]}` : 'a te'}. Dopo un trionfo se ne scopre un’altra.`)),
    h('button', { class: 'big', 'data-face': '1', on: () => pickIt(true) }, tr('Turn them up', 'Scopri')), h('button', { class: 'big alt', 'data-face': '0', on: () => pickIt(false) }, tr('Deal face down', 'Lascia coperte')));
}
/** The choices for dealing face up, before the cards go round. */
async function faceUp() {
  const me = run, s = game!.s;
  while (s.phase === 'deal') {
    const q = askFaceUp(s)!; let yes = Math.random() < 0.5; if (s.dealer === 0) { yes = await new Promise<boolean>(r => { chosen = r; faceTray(); }); if (me !== run) return; }
    dealFaceUp(s, yes); save(); if (!yes) continue;
    const e = h('div', { class: 'reveal', role: 'status' }, ...q.to.map(p => h('div', {}, h('b', {}, NAMES[p]!), h('span', {}, ...s.shown[p]!.map(c => mini(c)))))); board.append(e); sfx.card(); await wait(2600); e.remove(); if (me !== run) return;
  }
}

const STEP = 38;
async function dealIn() {
  const me = run, s = game!.s, l4 = [1, 2, 3, 4].map(i => (s.dealer + i) % 4); busy = true; dealt = told = false; stockNow = l4.flatMap(p => s.hands[p]!); layout(); await wait(380); if (me !== run) return;
  if (!set.fast && sfx.shuffle()) await wait(2250); if (me !== run) return;
  dealt = true; layout(); if (s.phase === 'deal') { await faceUp(); if (me !== run) return; }
  const at = [0, 5].flatMap(k => l4.flatMap(p => (p ? s.hands[p]! : order(s.hands[0]!)).slice(k, k + 5))); stockNow = [];
  layout(c => at.indexOf(c) * STEP); sfx.deal(40, STEP / 1000); await new Promise(r => setTimeout(r, 40 * STEP + 450)); if (me !== run) return;
  await turnedNews(); if (me !== run) return; game!.opening = false; save(); void loop();
}
/** Says what was turned up, and what it scored. */
async function turnedNews() {
  told = true; layout(); const s = game!.s, n = s.turnedPts, d = s.dealer, c = theCard(s.turned); await notice(cap(suitName(s.trump)), n ? tr(`${d ? `${NAMES[d]} turns` : 'You turn'} up ${c}: ${pts(n)} for ${SIDES[sideOf(d)]!.toLowerCase()}`, `${d ? `${NAMES[d]} scopre` : 'Scopri'} ${c}: ${pts(n)} a ${SIDES[sideOf(d)]!.toLowerCase()}`) : tr(`${d ? `${NAMES[d]} turns` : 'You turn'} up ${c}. These are trumps`, `${d ? `${NAMES[d]} scopre` : 'Scopri'} ${c}. È il trionfo`), 1900); if (n) sfx.chime();
}
async function notice(big: string, small: string, ms = 1500) { const e = h('div', { class: 'notice', role: 'status' }, h('b', {}, big), h('span', {}, small)); board.append(e); await wait(ms); e.remove(); }
function coachSays() {
  hint = -1; pulse = false; if (!coach) return; const s = game!.s; if (!myTurn()) { if (s.trick.length || s.phase !== 'play') return; coach.textContent = tr('Watch who takes the trick.', 'Guarda chi prende.'); return; }
  const t = tip(s); coach.textContent = t.text; hint = t.card ?? -1; pulse = !!t.talk;
}
/** Runs the computer's turns until something is needed from you. */
async function loop() {
  const me = run;
  for (;;) {
    const s = game!.s; busy = true; waitingFor = '';
    if (s.phase !== 'play' || !s.hands[s.turn]!.length) return endHand();
    if (s.pending) { layout(); if (partner(s.pending.seat) === 0) return answerTray(); const q = s.pending, n = aiAnswer(s); reply(s, n); save(); await bubble(partner(q.seat), answerText(q.say, n)); if (me !== run) return; continue; }
    if (s.turn === 0) { busy = false; coachSays(); layout(); return; }
    coachSays(); layout(); const from = performance.now(), t = await think(blind(s, s.turn), game!.guide && s.turn === 2 ? 'hard' : game!.level, set.fast ? 160 : 280); if (me !== run) return;
    await wait(Math.max(0, 480 - (performance.now() - from))); if (me !== run) return;
    if (t.say && maySpeak(s)) { const p = s.turn; speak(s, t.say); save(); await bubble(p, sayText(t.say, s.said.at(-1)?.ans), 1200); if (me !== run) return; continue; }
    await move(t.card); if (me !== run) return;
  }
}
async function move(c: Card) {
  const me = run, s = game!.s, p = s.turn; busy = true; pick = -1; if (tray?.classList.contains('talk')) shut(); const before = s.points.slice(), r = play(s, c); save();
  shown = r.won < 0 ? s.trick.slice() : lastTrick(s); layout(); sfx.card(); await wait(p ? 520 : 420); if (me !== run) return;
  if (r.won < 0) return;
  won = shown[winnerOf(shown, s.trump)]!.card; layout(); const sd = sideOf(r.won), n = s.points[sd] - before[sd]!, plus = h('div', { class: `plus s${sd}`, role: 'status', 'aria-label': tr(`${r.won ? NAMES[r.won] : 'You'} won ${pts(n)}`, `${r.won ? `${NAMES[r.won]} prende` : 'Prendi'} ${pts(n)}`) }, `+${n}`), g = geo(), at = spot(g, r.won); plus.style.left = `${at.x + g.th * aspect() / 2}px`; plus.style.top = `${at.y + g.th / 2}px`; board.append(plus);
  await wait(1050); plus.remove(); if (me !== run) return; won = -1; shown = []; layout(); sfx.take(); await wait(330);
}
async function go(c: Card) { if (!myTurn() || whyNot(c, game!.s.hands[0]!, game!.s.trick, game!.s.trump, 0)) return; const me = run; await move(c); if (me === run) void loop(); }
function tap(c: Card) {
  unlock(); const s = game!.s; if (!myTurn() || !s.hands[0]!.includes(c)) return;
  if (pick === c && !whyNot(c, s.hands[0]!, s.trick, s.trump, 0)) return void go(c);
  pick = c; if (whyNot(c, s.hands[0]!, s.trick, s.trump, 0)) { const e = els[c]!; e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); } layout();
}
async function endHand() {
  const me = run, s = game!.s; busy = true; layout();
  if (!game!.result) { game!.result = { score: s.phase === 'play' ? finishHand(s) : null }; save(); }
  await wait(450); if (me !== run) return; if (s.phase === 'matchOver') await ending(s.gameWinner === 0); if (me === run) results();
}
/** The match is over: this fills the screen, and only its own button leads on to the score card. */
function ending(win: boolean) {
  const s = game!.s, big = win ? tr('You two win!', 'Avete vinto!') : tr('They win', 'Hanno vinto loro'), bo3 = s.rules.match.startsWith('bo3'), n = bo3 ? s.games : s.totals;
  return new Promise<void>(done => {
    const go = h('button', { class: 'big go-on', disabled: '', on: () => { box.remove(); done(); } }, tr('See the points', 'Vedi i punti')) as HTMLButtonElement;
    const box = h('section', { class: `ending ${win ? 'win' : 'lose'}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': `${big}, ${n[0]} ${tr('to', 'a')} ${n[1]}` }); app.append(box); scene(box, win); if (win) sfx.bells([0.5, 1.1, 1.7]);
    box.append(h('div', { class: 'label' }, h('h1', {}, big), h('p', {}, bo3 ? tr(`Games: ${n[0]} to ${n[1]}`, `Partite: ${n[0]} a ${n[1]}`) : tr(`${n[0]} to ${n[1]}`, `${n[0]} a ${n[1]}`))), go); setTimeout(() => { go.disabled = false; go.focus({ preventScroll: true }); }, ENDING_MS);
  });
}
function results() {
  const s = game!.s, sc = game!.result!.score, bo3 = s.rules.match.startsWith('bo3'), w = s.gameWinner, d = sideOf(s.dealer), T = [s.totals[0], s.totals[1]], goal = bo3 && s.phase !== 'handOver' && s.rules.match === 'bo3d' && s.games[0] + s.games[1] === 3 ? 45 : bo3 ? (s.phase === 'handOver' ? target(s) : 35) : target(s);
  const row = (name: string, note: string, a: number | string, b: number | string, cls = '') => h('tr', { class: cls }, h('td', {}, name, note ? h('small', {}, note) : null), h('td', {}, String(a)), h('td', {}, String(b)));
  const title = s.phase === 'handOver' ? tr(`Hand ${s.handNo}`, `Mano ${s.handNo}`) : s.phase === 'gameOver' ? (w === 0 ? tr('You two win the game', 'La partita è vostra') : tr('They win the game', 'La partita è loro')) : w === 0 ? (bo3 ? tr('You two win the match!', 'Avete vinto voi!') : tr('You two win!', 'Avete vinto!')) : bo3 ? tr('They win the match', 'Hanno vinto loro') : tr('They win', 'Hanno vinto loro');
  const gain = sc ? sc.gain : [0, 0], side = gain[0] ? 0 : 1;
  const e = h('section', { class: 'sheet points', role: 'dialog', 'aria-label': tr('Score card', 'Segnapunti') }, h('header', {}, h('h1', {}, title)),
    h('table', {}, h('thead', {}, h('tr', {}, h('th', {}), ...SIDES.map(x => h('th', {}, x)))), h('tbody', {}, ...(sc ? [row(tr('Points on cards', 'Punti delle carte'), '', sc.cards[0], sc.cards[1]), row(tr('Tricks', 'Prese'), tr('1 point each', '1 punto ciascuna'), sc.tricks[0], sc.tricks[1]), row(tr('This hand', 'In questa mano'), tr('Always 70 between you', 'Sempre 70 in tutto'), sc.points[0], sc.points[1], 'sum'), row(tr('Scored', 'Segnati'), tr('Points over 35', 'I punti oltre 35'), gain[0] ? `+${gain[0]}` : '0', gain[1] ? `+${gain[1]}` : '0')] : []),
      row(tr('Turned-up card', 'Carta scoperta'), s.turnedPts || !value(s.turned) ? cap(theCard(s.turned)) : `${cap(theCard(s.turned))}. ${tr('Too close to the target to count', 'Troppo vicini alla fine per contarla')}`, d || !s.turnedPts ? 0 : `+${s.turnedPts}`, d && s.turnedPts ? `+${s.turnedPts}` : 0))),
    P(!sc ? tr('The turned-up card reached the target, so the game ended before any play.', 'La carta scoperta ha raggiunto il punteggio: partita finita prima di giocare.') : gain[0] || gain[1] ? (game!.guide ? tr(`${side ? 'They' : 'You two'} took ${sc.points[side as 0 | 1]} of the 70 points. Only what goes over 35 counts, so ${side ? 'they' : 'you'} score ${gain[side]}.`, `${side ? 'Hanno' : 'Avete'} preso ${sc.points[side as 0 | 1]} punti su 70. Conta solo ciò che supera 35: ${side ? 'segnano' : 'segnate'} ${gain[side]}.`) : '') : tr('35 each: nobody scores.', '35 pari: non segna nessuno.')),
    h('div', { class: 'race' }, ...SIDES.flatMap((n, i) => { const f = h('i'); f.style.width = `${Math.min(100, T[i]! / goal * 100)}%`; return [h('div', {}, h('b', {}, n), h('b', {}, `${T[i]} / ${goal}`)), h('span', { class: i ? 'them' : '' }, f)]; })),
    bo3 ? h('p', { class: 'games' }, tr(`Games won: ${s.games[0]} to ${s.games[1]}`, `Partite vinte: ${s.games[0]} a ${s.games[1]}`)) : null,
    h('button', { class: 'big', 'data-next': '1', on: () => { unlock(); const over = s.phase === 'matchOver'; game = over ? game!.deck ? { ...game!, s: newMatch(s.rules, Math.random, talkNow()), opening: true, result: null, guide: false, seen: false } : { s: newMatch(set.rules, Math.random, set.talk), opening: true, result: null, level: set.level } : { ...game!, opening: true, result: null, guide: false }; if (!over) startHand(s, Math.random, talkNow()); save(); table(true); } }, s.phase === 'handOver' ? tr('Next hand', 'Prossima mano') : s.phase === 'gameOver' ? tr('Next game', 'Prossima partita') : tr('Play again', 'Gioca ancora')), h('button', { class: 'big alt', on: () => { if (s.phase === 'matchOver') { game!.seen = true; save(); } home(); } }, 'Menu'));
  app.append(e); (e.querySelector('[data-next]') as HTMLElement).focus({ preventScroll: true });
}
addEventListener('resize', () => { if (screen === 'table') layout(); });
addEventListener('keydown', ev => { if (ev.key === 'Escape' && !app.querySelector('.veil')) (app.querySelector<HTMLElement>('.sheet .done') ?? app.querySelector<HTMLElement>('.tray [data-close]'))?.click(); });
addEventListener('keydown', ev => { const el = ev.target as HTMLElement; if ((ev.key === 'Enter' || ev.key === ' ') && el.classList?.contains('card')) { ev.preventDefault(); tap(card(el.dataset.card!)); } });
document.documentElement.lang = LANG; document.getElementById('rotate')!.textContent = tr('Turn your phone upright to play.', 'Gira il telefono in verticale per giocare.');
if (location.hash === '#test') (window as unknown as { mariglia: unknown }).mariglia = { get game() { return game; }, set game(g) { game = g; }, table, set, home, apply };
apply();
// a new version may take over on the title screen, or when checking in Options; at the table it waits until you leave or come back
keepFresh(() => screen === 'home' && !app.querySelector(`.sheet:not([aria-label="${tr('Options', 'Opzioni')}"])`), () => screen === 'table');
if (wasAtTable() && game) table(false); else home();
document.body.dataset.ready = '1';
