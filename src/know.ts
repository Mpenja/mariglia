// What a seat can work out from its own cards, the cards played, the cards shown in the deal and what was said aloud, and deals that fit it.
import { type Card, type Played, type Seat, type State, beats, rank, sideOf, suit, value, winnerOf } from './engine';
import { type Hold, holds } from './talk';

export interface Facts { /** Cards a seat can't have. */ no: boolean[][]; /** Cards a seat certainly has. */ has: Card[][]; say: Hold[][]; top7: Card }
/** Cards everyone has seen played. */
export const seen = (s: State): Card[] => s.log.map(x => x.card);

export function facts(s: State, me: Seat): Facts {
  const no = [0, 1, 2, 3].map(() => new Array<boolean>(40).fill(false)), gone = new Set(seen(s)), has: Card[][] = [[], [], [], []];
  if (!gone.has(s.turned)) has[s.dealer]!.push(s.turned);
  s.shown.forEach((l, p) => l.forEach(c => { if (!gone.has(c) && !has[p]!.includes(c)) has[p]!.push(c); }));
  // what each play gives away
  for (let i = 0; i < s.log.length; i += 4) {
    const t = s.log.slice(i, i + 4);
    for (let j = 1; j < t.length; j++) {
      const { seat, card: c } = t[j]!, led = suit(t[0]!.card), before: Played[] = t.slice(0, j), best = before[winnerOf(before, s.trump)]!, n = no[seat]!;
      if (suit(c) !== led) for (let x = led * 10; x < led * 10 + 10; x++) n[x] = true;
      if (sideOf(best.seat) !== sideOf(seat) && !beats(c, best.card, s.trump)) for (let x = 0; x < 40; x++) if (beats(x, best.card, s.trump) && (suit(c) !== led || suit(x) === led)) n[x] = true;
    }
  }
  const say = [0, 1, 2, 3].map(p => (p === me ? [] : holds(s, p)));
  say.forEach((l, p) => l.forEach(h => { if (h.k === 'have') { if (h.n > 0) { if (!has[p]!.includes(h.x)) has[p]!.push(h.x); } else if (!gone.has(h.x)) no[p]![h.x] = true; } else if (h.k === 'count' && !h.n) for (let x = h.x * 10; x < h.x * 10 + 10; x++) no[p]![x] = true; }));
  // cards known to be in one hand are in no other
  for (const c of s.hands[me]!) for (let p = 0; p < 4; p++) if (p !== me) no[p]![c] = true;
  has.forEach((l, p) => l.forEach(c => { for (let q = 0; q < 4; q++) if (q !== p) no[q]![c] = true; }));
  return { no, has, say: say.map(l => l.filter(h => h.k !== 'have')), top7: s.trump * 10 + 9 };
}
/** How far a hand is from fitting what is known about that player. 0 is a perfect fit. */
export function cost(f: Facts, p: Seat, hand: Card[]): number {
  let v = 0; const no = f.no[p]!; for (const c of hand) if (no[c]) v += 3;
  for (const c of f.has[p]!) if (!hand.includes(c)) v += 3;
  for (const h of f.say[p]!) {
    let n = 0;
    if (h.k === 'count') { for (const c of hand) if (suit(c) === h.x) n++; v += Math.abs(n - h.n); }
    else if (h.k === 'points') { for (const c of hand) n += value(c); v += Math.min(3, Math.abs(n - h.n)); }
    else { for (const c of hand) if (rank(c) === h.x) n++; if (n !== h.n && !(h.k === 'rank' && n - 1 === h.n && (h.maybe === 'was' || (h.maybe === 'top' && hand.includes(f.top7))))) v += Math.abs(n - h.n); }
  }
  return v;
}
/** Imagines deals that fit what `me` knows. Each call gives another one. Only the sizes of the other hands are ever looked at. */
export function imagine(s: State, me: Seat, rng: () => number): () => Card[][] {
  const f = facts(s, me), known = new Set([...seen(s), ...s.hands[me]!]), size = s.hands.map(h => h.length), g: Card[][] = [[], [], [], []]; g[me] = s.hands[me]!.slice();
  const others = [0, 1, 2, 3].filter(p => p !== me), fixed = new Set<Card>();
  for (const p of others) for (const c of f.has[p]!) { g[p]!.push(c); fixed.add(c); }
  const pool: Card[] = []; for (let c = 0; c < 40; c++) if (!known.has(c) && !fixed.has(c)) pool.push(c);
  for (let i = pool.length; i > 1;) { const j = Math.floor(rng() * i--); [pool[i], pool[j]] = [pool[j]!, pool[i]!]; }
  for (const p of others) while (g[p]!.length < size[p]!) g[p]!.push(pool.pop()!);
  const slots: [Seat, number][] = []; for (const p of others) for (let i = f.has[p]!.length; i < size[p]!; i++) slots.push([p, i]);
  const now = [0, 0, 0, 0]; for (const p of others) now[p] = cost(f, p, g[p]!);
  const swap = (heat: number) => {
    const [p, i] = slots[Math.floor(rng() * slots.length)]!, [q, j] = slots[Math.floor(rng() * slots.length)]!; if (p === q) return;
    const a = g[p]![i]!, b = g[q]![j]!; if (f.no[p]![b] && !f.no[p]![a]) return; if (f.no[q]![a] && !f.no[q]![b]) return;
    g[p]![i] = b; g[q]![j] = a; const x = cost(f, p, g[p]!), y = cost(f, q, g[q]!), d = x + y - now[p]! - now[q]!;
    if (d <= 0 || (heat && rng() < Math.exp(-d / heat))) { now[p] = x; now[q] = y; } else { g[p]![i] = a; g[q]![j] = b; }
  };
  const total = () => now[0]! + now[1]! + now[2]! + now[3]!;
  let first = true;
  return () => {
    if (slots.length > 1) {
      const n = first ? 120 : 50; first = false; for (let i = 0; i < n; i++) swap(total() ? 0.6 : 0);
      if (f.say.some(l => l.length)) for (let i = 0; i < 24; i++) swap(0.5); // steps through deals that don't fit, to reach others that do
      for (let i = 0; total() && i < 1500; i++) swap(0.35 * (1 - i / 1500));
    }
    return g.map(h => h.slice());
  };
}
export const guess = (s: State, me: Seat, rng: () => number): Card[][] => imagine(s, me, rng)();
