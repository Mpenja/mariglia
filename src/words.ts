// Names of cards and everything said at the table, in both languages. What a card is called depends on the deck in use.
import { type Card, type Say, type Seat, partner, rank, suit } from './engine';
import { type Hold } from './talk';
import { LANG, tr } from './lang';
export const deck = { french: true, queenHigh: false };
export const NAMES = [tr('You', 'Tu'), 'Bachisio', 'Grazia', 'Gavino'], SIDES = [tr('Us', 'Noi'), tr('Them', 'Loro')];
const FR = tr(['diamonds', 'hearts', 'spades', 'clubs'], ['quadri', 'cuori', 'picche', 'fiori']), LA = tr(['coins', 'cups', 'swords', 'batons'], ['denari', 'coppe', 'spade', 'bastoni']);
export const suitName = (x: number) => (deck.french ? FR : LA)[x]!;
/** Is the lowest court card the queen (Genoese), rather than the jack? */
const queenLow = () => deck.french && !deck.queenHigh;
type Court = 'jack' | 'queen' | 'horse';
const court = (r: number): Court => (r === 5 ? (queenLow() ? 'queen' : 'jack') : !deck.french ? 'horse' : queenLow() ? 'jack' : 'queen');
const ONE = tr({ jack: 'jack', queen: 'queen', horse: 'horse' }, { jack: 'fante', queen: 'donna', horse: 'cavallo' }), MANY = tr({ jack: 'jacks', queen: 'queens', horse: 'horses' }, { jack: 'fanti', queen: 'donne', horse: 'cavalli' });
export const rankName = (r: number): string => (r < 5 ? String(r + 2) : r === 9 ? '7' : r === 8 ? tr('ace', 'asso') : r === 7 ? tr('king', 're') : ONE[court(r)]);
export const rankMany = (r: number): string => (r === 9 ? tr('sevens', 'sette') : r === 8 ? tr('aces', 'assi') : r === 7 ? tr('kings', 're') : MANY[court(r)]);
/** The letter in the corner. */
export const corner = (c: Card): string => { const r = rank(c); return r < 5 ? String(r + 2) : r === 9 ? '7' : r === 8 ? 'A' : r === 7 ? tr('K', 'R') : tr({ jack: 'J', queen: 'Q', horse: 'H' }, { jack: 'F', queen: 'D', horse: 'C' })[court(r)]; };
export const nameOf = (c: Card) => `${rankName(rank(c))} ${tr('of', 'di')} ${suitName(suit(c))}`;
/** With its article: "the ace of spades", "l’asso di picche". */
export const theCard = (c: Card) => { const r = rank(c); return LANG === 'en' ? `the ${nameOf(c)}` : `${r === 8 ? 'l’' : (r === 5 || r === 6) && court(r) === 'queen' ? 'la ' : 'il '}${nameOf(c)}`; };
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const pts = (n: number) => tr(`${n} point${n === 1 ? '' : 's'}`, `${n} punt${n === 1 ? 'o' : 'i'}`);
const ofSuit = (n: number, x: number) => tr(`${n} ${n === 1 ? suitName(x).replace(/s$/, '') : suitName(x)}`, `${n} cart${n === 1 ? 'a' : 'e'} di ${suitName(x)}`);
const ofRank = (n: number, r: number) => `${n} ${n === 1 ? (r === 9 ? tr('seven', 'sette') : rankName(r)) : rankMany(r)}`;

/** Something said aloud, as the speaker says it. */
export function sayText(y: Say, ans?: number): string {
  if (y.t === 'ask') return y.k === 'count' ? tr(`How many ${suitName(y.x)}?`, `Quante carte di ${suitName(y.x)} hai?`) : y.k === 'rank' ? tr(`How many ${rankMany(y.x)}?`, `Quant${(y.x === 5 || y.x === 6) && court(y.x) === 'queen' ? 'e' : 'i'} ${rankMany(y.x)} hai?`) : y.k === 'have' ? tr(`Do you have ${theCard(y.x)}?`, `Hai ${theCard(y.x)}?`) : tr('How many points do you hold?', 'Quanti punti hai in mano?');
  if (y.t === 'tell') return y.k === 'have' ? tr(`I have ${theCard(y.x)}.`, `Ho ${theCard(y.x)}.`) : ans ? tr(`I have ${ofSuit(ans, y.x)}.`, `Ho ${ofSuit(ans, y.x)}.`) : tr(`I’m out of ${suitName(y.x)}.`, `Non ho ${suitName(y.x)}.`);
  return y.k === 'lead' ? tr(`Lead ${suitName(y.x)} next.`, `Poi gioca ${suitName(y.x)}.`) : ORDERS[y.k].say;
}
/** The partner's answer to a question. */
export const answerText = (y: Say, n: number): string => (y.k === 'have' ? (n ? tr('Yes, I do.', 'Sì, ce l’ho.') : tr('No, I don’t.', 'No.')) : y.k === 'points' ? (n ? `${cap(pts(n))}.` : tr('No points.', 'Neanche un punto.')) : n ? `${cap(y.k === 'count' ? ofSuit(n, y.x) : ofRank(n, (y as { x: number }).x))}.` : y.k === 'count' ? tr(`No ${suitName(y.x)}.`, `Niente ${suitName(y.x)}.`) : tr('None.', y.k === 'rank' && (y.x === 5 || y.x === 6) && court(y.x) === 'queen' ? 'Nessuna.' : 'Nessuno.'));
export const ORDERS: Record<'win' | 'trump' | 'load' | 'low' | 'charge', { say: string; what: string }> = {
  win: { say: tr('Win it!', 'Prendi!'), what: tr('Take this trick if you can', 'Fai questa presa, se puoi') },
  trump: { say: tr('Trump it!', 'Taglia!'), what: tr('Play a trump, if the rules let you', 'Gioca un trionfo, se le regole lo permettono') },
  load: { say: tr('Give me points!', 'Carica!'), what: tr('Play your most valuable card', 'Gioca la carta che vale di più') },
  low: { say: tr('Play low!', 'Liscio!'), what: tr('Play your lowest card', 'Gioca la carta più bassa') },
  charge: { say: tr('I’m in charge.', 'Comando io.'), what: tr('For the rest of the hand: return the suits I lead, and leave me the tricks I’m winning', 'Fino alla fine della mano: rigioca i semi con cui apro e lasciami le prese che sto vincendo') },
};
/** What is known about a player's hand, brought up to date. */
export function holdText(h: Hold): string {
  const n = Math.max(0, h.n);
  if (h.k === 'have') return n ? tr(`Has ${theCard(h.x)}`, `Ha ${theCard(h.x)}`) : tr(`Doesn’t have ${theCard(h.x)}`, `Non ha ${theCard(h.x)}`);
  if (h.k === 'points') return tr(`${cap(pts(n))} left in hand`, `${cap(pts(n))} ancora in mano`);
  if (h.k === 'count') return n ? tr(`${ofSuit(n, h.x)} left`, `Ancora ${ofSuit(n, h.x)}`) : tr(`Out of ${suitName(h.x)}`, `Niente più ${suitName(h.x)}`);
  if ('maybe' in h && h.maybe === 'was' && h.n >= 0) return n ? tr(`${n} or ${n + 1} sevens left`, `Ancora ${n} o ${n + 1} sette`) : tr('At most 1 seven left', 'Al massimo ancora un sette');
  return (n ? tr(`${ofRank(n, h.x)} left`, `Ancora ${ofRank(n, h.x)}`) : tr(`No ${rankMany(h.x)} left`, `Niente ${rankMany(h.x)}`)) + ('maybe' in h && h.maybe === 'top' ? tr(', perhaps not counting the 7 of trumps', ', forse senza contare il 7 di trionfo') : '');
}
export const mateOf = (p: Seat) => NAMES[partner(p)]!;
