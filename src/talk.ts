// Table talk: who may speak, what can be said, the true answers, and what an order asks of a partner.
import { type Card, type Say, type Seat, type State, beats, leader, partner, rank, sideOf, suit, value, winnerOf } from './engine';

/** May the player whose turn it is say something now? */
export function maySpeak(s: State): boolean {
  if (s.phase !== 'play' || !s.talk || s.pending || (s.rules.limit && s.spoke >= s.rules.limit)) return false;
  const right = s.rules.who === 'win' && s.trick.length ? s.trick[winnerOf(s.trick, s.trump)]!.seat : leader(s);
  return sideOf(right) === sideOf(s.turn);
}
const same = (a: Say, b: Say) => a.t === b.t && a.k === b.k && (a as { x?: number }).x === (b as { x?: number }).x;
/** Everything that can truthfully be said now. */
export function options(s: State): Say[] {
  if (!maySpeak(s)) return [];
  const me = s.turn, mate = partner(me), hand = s.hands[me]!, out: Say[] = [], gone = new Set(s.log.map(x => x.card)), played = s.trick.some(x => x.seat === mate);
  if (s.log.length < 40 - 4 || !played) {
    for (let x = 0; x < 4; x++) out.push({ t: 'ask', k: 'count', x });
    for (let x = 9; x > 4; x--) out.push({ t: 'ask', k: 'rank', x });
    for (let x = 0; x < 40; x++) if (!gone.has(x) && !hand.includes(x)) out.push({ t: 'ask', k: 'have', x });
    out.push({ t: 'ask', k: 'points' });
  }
  if (s.rules.free) { for (const x of hand) out.push({ t: 'tell', k: 'have', x }); for (let x = 0; x < 4; x++) out.push({ t: 'tell', k: 'count', x }); }
  if (!played) for (const k of ['win', 'trump', 'load', 'low'] as const) out.push({ t: 'order', k });
  else if (hand.length > 1) for (let x = 0; x < 4; x++) out.push({ t: 'order', k: 'lead', x });
  if (hand.length > 1) out.push({ t: 'order', k: 'charge' });
  return out.filter(o => !s.said.some(d => d.seat === me && d.at === s.log.length && same(d.say, o)));
}
const count = (hand: Card[], say: Say): number => (say.k === 'count' ? hand.filter(c => suit(c) === say.x).length : say.k === 'rank' ? hand.filter(c => rank(c) === say.x).length : say.k === 'have' ? Number(hand.includes(say.x)) : hand.reduce((a, c) => a + value(c), 0));
/** What the player who was asked may answer: the truth, or, where the rules allow it, the truth without the 7 of trumps. */
export function answers(s: State): number[] {
  const { seat, say } = s.pending!, hand = s.hands[partner(seat)]!, n = count(hand, say);
  return s.rules.hide7 && say.k === 'rank' && say.x === 9 && hand.includes(s.trump * 10 + 9) ? [n, n - 1] : [n];
}
export function speak(s: State, say: Say) {
  if (!options(s).some(o => same(o, say))) throw new Error('cannot say that');
  s.spoke++; if (say.t === 'ask') s.pending = { seat: s.turn, say };
  else s.said.push({ seat: s.turn, say, at: s.log.length, ...(say.t === 'tell' && say.k === 'count' ? { ans: count(s.hands[s.turn]!, say) } : {}) });
}
export function reply(s: State, ans: number) {
  if (!s.pending || !answers(s).includes(ans)) throw new Error('not true'); s.said.push({ ...s.pending, ans, at: s.log.length }); s.pending = null;
}

export type Hold = { k: 'count' | 'rank' | 'have'; x: number; n: number; /** Sevens, when the 7 of trumps could be kept quiet: there may be one more than was said, namely that one if it is still to come. */ maybe?: 'top' | 'was' } | { k: 'points'; x: -1; n: number };
/** What has been said aloud about a player's cards, brought up to date with the cards played since. The newest comes last. */
export function holds(s: State, p: Seat): Hold[] {
  const out: Hold[] = [];
  for (const d of s.said) {
    if (d.say.t === 'order' || (d.say.t === 'ask' ? partner(d.seat) : d.seat) !== p) continue;
    const since = s.log.slice(d.at).filter(x => x.seat === p).map(x => x.card), k = d.say.k as Hold['k'], x = k === 'points' ? -1 : (d.say as { x: number }).x;
    let n = d.say.t === 'tell' && k === 'have' ? 1 : d.ans!; const maybe = k === 'rank' && x === 9 && s.rules.hide7 && d.say.t === 'ask';
    if (maybe) { // which 7 was left out, if any, shows once the 7 of trumps is seen
      const top = s.trump * 10 + 9; n -= since.filter(c => rank(c) === 9).length;
      if (since.includes(top)) { out.push({ k: 'rank', x, n, maybe: 'was' }); continue; }
      if (!s.log.some(y => y.card === top)) { out.push({ k: 'rank', x, n, maybe: 'top' }); continue; }
    } else n -= count(since, d.say);
    out.push({ k, x, n } as Hold);
  }
  return out.filter((h, i) => !out.slice(i + 1).some(o => o.k === h.k && o.x === h.x));
}

/** Of the cards a player may play, those that do what the partner asked. If none can, the order asks nothing. */
export function obey(s: State, cards: Card[]): Card[] {
  const me = s.turn, mate = partner(me), now = s.log.length, start = now - s.trick.length;
  const some = (l: Card[]) => (l.length ? l : null), best = s.trick.length ? s.trick[winnerOf(s.trick, s.trump)]! : null;
  let standing = false;
  for (let i = s.said.length; i--;) {
    const d = s.said[i]!, y = d.say; if (d.seat !== mate || y.t !== 'order' || (standing && y.k === 'charge')) continue;
    let l: Card[] | null = null;
    if (y.k === 'charge') {
      if (best) { if (best.seat === mate && cards.some(c => !beats(c, best.card, s.trump))) l = cards.filter(c => !beats(c, best.card, s.trump)); }
      else { let j = s.log.length - 4; for (; j >= 0 && s.log[j]!.seat !== mate; j -= 4); if (j >= 0) l = some(cards.filter(c => suit(c) === suit(s.log[j]!.card))); }
      if (l) cards = l; standing = true; continue; // it holds all hand, alongside any order for this one trick
    }
    if (y.k === 'lead') { if (d.at >= start - 4 && d.at < start && !s.trick.length) l = some(cards.filter(c => suit(c) === y.x)); }
    else if (d.at >= start) {
      const top = Math.max(...cards.map(value)), low = Math.min(...cards.map(c => rank(c)));
      l = some(y.k === 'win' ? cards.filter(c => !best || beats(c, best.card, s.trump)) : y.k === 'trump' ? cards.filter(c => suit(c) === s.trump) : y.k === 'load' ? cards.filter(c => value(c) === top) : cards.filter(c => rank(c) === low));
    }
    if (l) return l;
  }
  return cards;
}
