// The computer players. They get blind(), a copy of the game with everyone else's cards taken out, so they can't peek even by mistake.
import { type Card, type Played, type Say, type Seat, type State, beats, leader, legal, partner, rank, sideOf, suit, value, winnerOf } from './engine';
import { facts, imagine } from './know';
import { maySpeak, obey, options } from './talk';

export type Level = 'easy' | 'hard';
/** The game as one seat sees it: the other hands keep only their size. */
export const blind = (s: State, me: Seat): State => ({ ...s, hands: s.hands.map((h, p) => (p === me ? h.slice().sort((a, b) => a - b) : h.map(() => -1))) });

/** What it costs to let go of a card early: high cards win tricks later, and so do trumps. */
const keep = (c: Card, trump: number) => { const r = rank(c), t = suit(c) === trump; return (r === 9 ? 3.2 : r === 8 ? 2.4 : r === 7 ? 1 : r * 0.05) + (t ? 1.6 + r * 0.12 : 0); };

/** Who ends up with the trick once c is played, if the rest take it whenever they can (the rules mostly force them to). */
function outcome(hands: Card[][], trick: Played[], c: Card, seat: Seat, trump: number): Seat {
  let best: Played = trick.length ? trick[winnerOf(trick, trump)]! : { seat, card: c }; if (trick.length && beats(c, best.card, trump)) best = { seat, card: c };
  const led = suit(trick.length ? trick[0]!.card : c);
  for (let i = trick.length + 1, p = seat; i < 4; i++) {
    p = (p + 1) % 4; if (p % 2 === best.seat % 2) continue;
    let low = -1, has = false; for (const x of hands[p]!) if (suit(x) === led) { has = true; if (beats(x, best.card, trump) && (low < 0 || x < low)) low = x; }
    if (!has) for (const x of hands[p]!) if (beats(x, best.card, trump) && (low < 0 || x < low)) low = x;
    if (low >= 0) best = { seat: p, card: low };
  }
  return best.seat;
}
/** The quick player that finishes imagined deals. */
function brisk(hands: Card[][], trick: Played[], seat: Seat, trump: number): Card {
  const l = legal(hands[seat]!, trick, trump, seat); if (l.length === 1) return l[0]!;
  let pot = 1; for (const x of trick) pot += value(x.card);
  let b = l[0]!, bv = -1e9;
  for (const c of l) { const v = (outcome(hands, trick, c, seat, trump) % 2 === seat % 2 ? 1 : -1) * (pot + value(c)) - keep(c, trump); if (v > bv) { bv = v; b = c; } }
  return b;
}
/** Plays an imagined deal to its end after `first`. Returns the points still to come for the side of `seat`, less the other side's. */
function finish(hands: Card[][], trick0: Played[], seat: Seat, trump: number, first: Card): number {
  const h = hands.map(x => x.slice()); let trick = trick0.slice(), p = seat, c = first, sum = 0;
  for (;;) {
    h[p]!.splice(h[p]!.indexOf(c), 1); trick.push({ seat: p, card: c }); p = (p + 1) % 4;
    if (trick.length === 4) { p = trick[winnerOf(trick, trump)]!.seat; let v = 1; for (const x of trick) v += value(x.card); sum += p % 2 === seat % 2 ? v : -v; trick = []; if (!h[p]!.length) return sum; }
    c = brisk(h, trick, p, trump);
  }
}
interface Study { cards: Card[]; /** values[deal][card] */ values: number[][]; deals: Card[][][] }
function study(s: State, cards: Card[], rng: () => number, ms: number, max: number): Study {
  const me = s.turn, more = imagine(s, me, rng), end = performance.now() + ms, values: number[][] = [], deals: Card[][][] = [];
  while (values.length < max && (values.length < 8 || performance.now() < end)) { const g = more(); deals.push(g); values.push(cards.map(c => finish(g, s.trick, me, s.trump, c))); }
  return { cards, values, deals };
}
const best = (v: number[]) => v.indexOf(Math.max(...v));
const mean = (rows: number[][], n: number) => { const m = new Array<number>(n).fill(0); for (const r of rows) for (let i = 0; i < n; i++) m[i]! += r[i]!; return m.map(x => x / Math.max(1, rows.length)); };

/** Easy looks at the trick on the table and often misjudges it. It remembers nothing. */
function easy(s: State, cards: Card[], rng: () => number): Card {
  let pot = 1, b = cards[0]!, bv = -1e9; for (const x of s.trick) pot += value(x.card);
  const now = s.trick.length ? s.trick[winnerOf(s.trick, s.trump)]! : null;
  for (const c of cards) {
    const mine = now ? beats(c, now.card, s.trump) || sideOf(now.seat) === sideOf(s.turn) : rank(c) === 9;
    const v = (mine ? 1 : -1) * (pot + value(c)) * (s.trick.length === 3 ? 1 : 0.6) - keep(c, s.trump) + (rng() - 0.5) * 4; if (v > bv) { bv = v; b = c; }
  }
  return b;
}
/** The cards a seat will choose from: legal ones, and those that do as the partner asked. */
export const choice = (s: State) => obey(s, legal(s.hands[s.turn]!, s.trick, s.trump, s.turn));
export function choose(s: State, level: Level, rng: () => number = Math.random, ms = 260, max = 240): Card {
  let cards = choice(s); if (cards.length === 1) return cards[0]!;
  // having just asked for points, it leads the winner it had in mind
  if (!s.trick.length && s.said.some(d => d.seat === s.turn && d.at === s.log.length && d.say.k === 'load')) { const w = cards.filter(c => sure(s, c)); if (w.length) cards = w; }
  if (level === 'easy') return easy(s, cards, rng);
  const t = study(s, cards, rng, ms, max); return cards[best(mean(t.values, cards.length))]!;
}

/** Would this lead certainly win the trick? */
function sure(s: State, c: Card): boolean {
  const out = (x: Card) => !s.log.some(l => l.card === x) && !s.hands[s.turn]!.includes(x), f = facts(s, s.turn), foe = [(s.turn + 1) % 4, (s.turn + 3) % 4];
  for (let x = 0; x < 40; x++) if (beats(x, c, s.trump) && out(x) && foe.some(p => !f.no[p]![x])) return false;
  return true;
}
const told = (hand: Card[], say: Say): number => (say.k === 'count' ? hand.filter(c => suit(c) === say.x).length : say.k === 'rank' ? hand.filter(c => rank(c) === say.x).length : say.k === 'have' ? Number(hand.includes(say.x)) : hand.reduce((a, c) => a + value(c), 0));
/** Points a question must be expected to gain before it is worth letting the opponents hear the answer. */
const WORTH = 1.1;
/** What the player whose turn it is says next, or null for nothing. Easy answers and obeys, but never starts. */
export function chat(s: State, level: Level, rng: () => number = Math.random, ms = 300, max = 240): Say | null {
  if (level === 'easy' || !maySpeak(s)) return null;
  const me = s.turn, mate = partner(me), all = options(s), cards = choice(s), mine = s.said.filter(d => d.seat === me), gone = new Set(s.log.map(x => x.card));
  const top = (x: number) => { let c = x * 10 + 9; while (gone.has(c)) c--; return c; };
  // partner has played: if they are taking this trick, a suit where I hold the highest card is worth asking for
  if (s.trick.length && s.trick.some(x => x.seat === mate)) {
    if (s.trick[winnerOf(s.trick, s.trump)]!.seat === mate && !mine.some(d => d.say.k === 'lead' && d.at > s.log.length - 9)) {
      const x = [0, 1, 2, 3].filter(q => q !== s.trump && s.hands[me]!.includes(top(q)) && rank(top(q)) >= 8 && (value(top(q)) || 0) > 0).sort((a, b) => value(top(b)) - value(top(a)))[0];
      if (x !== undefined && s.trick.length === 3) return all.find(o => o.t === 'order' && o.k === 'lead' && o.x === x) ?? null;
    }
  }
  if (!s.trick.length && s.hands[mate]!.length > 1 && !mine.some(d => d.at === s.log.length) && rng() < 0.6) {
    const w = cards.filter(c => value(c) && sure(s, c)); if (w.length && w.includes(choose(s, level, rng, ms / 2, max))) return all.find(o => o.k === 'load') ?? null;
  }
  if (mine.filter(d => d.say.t === 'ask').length >= 3 || cards.length < 2 || leader(s) !== me && s.trick.length > 2) return null;
  const asks = all.filter(o => o.t === 'ask' && (o.k !== 'have' || (rank(o.x) >= 8 && o.x === top(suit(o.x)))) && !(o.k === 'rank' && o.x < 8) && !mine.some(d => d.say.t === 'ask' && d.say.k === o.k && (d.say as { x?: number }).x === (o as { x?: number }).x));
  if (!asks.length) return null;
  const t = study(s, cards, rng, ms, max), n = cards.length, half = Math.floor(t.values.length / 2), a = t.values.slice(0, half), b = t.values.slice(half), plain = best(mean(a, n)), base = mean(b, n)[plain]!;
  let pick: Say | null = null, gain = WORTH;
  for (const q of asks) { // choose a card for each answer on half of the deals, and see on the other half what that is worth
    const by = new Map<number, number[][]>(); a.forEach((v, i) => { const k = told(t.deals[i]![mate]!, q); by.set(k, [...(by.get(k) ?? []), v]); });
    const plan = new Map([...by].map(([k, l]) => [k, l.length < 4 ? plain : best(mean(l, n))]));
    if (new Set(plan.values()).size < 2) continue; // whatever the answer, the same card
    let sum = 0; b.forEach((v, i) => { sum += v[plan.get(told(t.deals[half + i]![mate]!, q)) ?? plain]!; }); const g = sum / b.length - base; if (g > gain) { gain = g; pick = q; }
  }
  return pick;
}
