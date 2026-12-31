import { DEFAULT_RULES, card, dealFaceUp, finishHand, legal, newMatch, play, type Rules, type Say, type State } from '../src/engine';
import { answers, holds, maySpeak, obey, options, reply, speak } from '../src/talk';
import { cost, facts, guess, seen } from '../src/know';
import { holdText } from '../src/words';
import { rng } from './util';
const C = (t: string) => t.split(' ').filter(Boolean).map(card);
/** A state with these hands (seat 0 first). */
export const set = (hands: string[], trump: string, turn = 0, rules: Partial<Rules> = {}): State => {
  const s = newMatch({ ...DEFAULT_RULES, ...rules }, rng(1), true, undefined, 3); s.hands = hands.map(C); s.trump = 'dcsb'.indexOf(trump); s.turned = card(trump + '2'); s.turn = turn; s.phase = 'play'; s.shown = [[], [], [], []]; return s;
};
const ORDER = (k: string, x?: number) => ({ t: 'order', k, x }) as unknown as Say;

test('only the side that led may talk', () => {
  const s = set(['c2 d2', 'c3 d3', 'c4 d4', 'c5 d5'], 's'); expect(maySpeak(s)).toBe(true);
  play(s, card('c2')); expect(maySpeak(s)).toBe(false); expect(options(s)).toEqual([]); play(s, card('c3')); expect(maySpeak(s)).toBe(true); play(s, card('c4')); expect(maySpeak(s)).toBe(false);
});
test('or the side that is winning', () => {
  const s = set(['c2 d2', 'cA d3', 'c4 d4', 'c5 d5'], 's', 0, { who: 'win' }); expect(maySpeak(s)).toBe(true);
  play(s, card('c2')); expect(maySpeak(s)).toBe(false); play(s, card('cA')); expect(maySpeak(s)).toBe(false); play(s, card('c4')); expect(maySpeak(s)).toBe(true);
});
test('nobody talks when talk is off, and the limit holds', () => {
  const s = set(['c2 d2', 'c3 d3', 'c4 d4', 'c5 d5'], 's'); s.talk = false; expect(options(s)).toEqual([]); expect(() => speak(s, ORDER('win'))).toThrow();
  s.talk = true; speak(s, ORDER('win')); expect(maySpeak(s)).toBe(true); speak(s, ORDER('low')); expect(maySpeak(s)).toBe(false); s.rules.limit = 0; expect(maySpeak(s)).toBe(true);
});
test('a question waits for its answer, and nobody can play meanwhile', () => {
  const s = set(['c2 d2', 'c3 d3', 'c4 cA', 'c5 d5'], 's'); speak(s, { t: 'ask', k: 'count', x: 1 }); expect(s.pending?.seat).toBe(0); expect(() => play(s, card('c2'))).toThrow();
  expect(answers(s)).toEqual([2]); expect(() => reply(s, 1)).toThrow(); reply(s, 2); expect(s.said.at(-1)).toMatchObject({ seat: 0, ans: 2, at: 0 });
});
test('true answers of every kind', () => {
  const s = set(['c2 d2 d3 d4', 'c3 d5 d6 dL', 'cA c7 s7 bK', 'c5 b2 b3 b4'], 's', 0, { limit: 0 });
  const a = (k: string, x?: number) => { speak(s, { t: 'ask', k, x } as unknown as Say); const l = answers(s); reply(s, l[0]!); return l; };
  expect(a('count', 1)).toEqual([2]); expect(a('count', 0)).toEqual([0]); expect(a('rank', 9)).toEqual([2]); expect(a('have', card('cA'))).toEqual([1]); expect(a('have', card('b7'))).toEqual([0]); expect(a('points')).toEqual([4 + 5 + 5 + 3]);
  s.rules.hide7 = true; s.said = []; expect(a('rank', 9)).toEqual([2, 1]); expect(a('have', card('s7'))).toEqual([1]);
});
test('only true things can be told', () => {
  const s = set(['c2 d2', 'c3 d3', 'c4 d4', 'c5 d5'], 's'); const tells = options(s).filter(x => x.t === 'tell');
  for (const t of tells) if (t.k === 'have') expect(s.hands[0]).toContain(t.x); expect(() => speak(s, { t: 'tell', k: 'have', x: card('cA') })).toThrow();
  speak(s, { t: 'tell', k: 'count', x: 1 }); expect(s.said[0]!.ans).toBe(1); s.rules.free = false; expect(options(s).some(x => x.t === 'tell')).toBe(false); expect(options(s).some(x => x.t === 'ask')).toBe(true);
});
test('which orders can be given', () => {
  const s = set(['c2 d2', 'c3 d3', 'c4 d4', 'c5 d5'], 's'), ks = () => options(s).filter(x => x.t === 'order').map(x => x.k); expect(new Set(ks())).toEqual(new Set(['win', 'trump', 'load', 'low', 'charge']));
  play(s, card('c2')); play(s, card('c3')); expect(new Set(ks())).toEqual(new Set(['lead', 'charge']));
});
test('orders are obeyed when the rules allow it', () => {
  const at = (order: Say, hand: string, trick = 'c5', trump = 's') => { const s = set([`${trick} d2`, 'c2 d3', hand, 'b2 b3'], trump); speak(s, order); play(s, card(trick)); play(s, card('c2')); return obey(s, legal(s.hands[2]!, s.trick, s.trump, 2)).sort(); };
  expect(at(ORDER('win'), 'c3 cA cK')).toEqual(C('cA cK').sort()); expect(at(ORDER('low'), 'c3 cA cK')).toEqual(C('c3')); expect(at(ORDER('load'), 'c3 cA cK')).toEqual(C('cA')); expect(at(ORDER('trump'), 'd3 s4 s5')).toEqual(C('s4 s5')); expect(at(ORDER('trump'), 'c3 s4')).toEqual(C('c3')); expect(at(ORDER('win'), 'c3 c4')).toEqual(C('c3 c4').sort());
});
test('lead that suit next, but only if partner wins the trick', () => {
  const s = set(['c3 d2', 'c5 d5', 'c7 dA bA', 'c6 d6'], 's', 2); play(s, card('c7')); play(s, card('c6')); speak(s, ORDER('lead', 0)); play(s, card('c3')); play(s, card('c5'));
  expect(s.turn).toBe(2); expect(obey(s, legal(s.hands[2]!, s.trick, s.trump, 2))).toEqual(C('dA'));
});
test('in charge: partner returns your last suit, and leaves you the tricks you are winning', () => {
  const s = set(['cK c2 d2', 'c5 d5 d6', 'cA c3 b7', 'c6 d3 d4'], 's'); speak(s, ORDER('charge')); play(s, card('cK')); play(s, card('c5')); expect(obey(s, legal(s.hands[2]!, s.trick, s.trump, 2))).toEqual(C('c3'));
  s.trick = []; s.turn = 2; s.log.push({ seat: 2, card: card('cA') }, { seat: 3, card: card('c6') }); s.hands[2] = C('c3 b7'); expect(obey(s, s.hands[2]!)).toEqual(C('c3'));
});

/** Plays random legal cards and says random things. */
function wander(s: State, r: () => number, each: (s: State) => void) {
  while (s.phase === 'deal') dealFaceUp(s, r() < 0.5);
  while (s.phase === 'play') {
    while (r() < 0.6 && maySpeak(s)) { const o = options(s); if (!o.length) break; const before = s.turn; speak(s, o[Math.floor(r() * o.length)]!); if (s.pending) { const a = answers(s); reply(s, a[Math.floor(r() * a.length)]!); } expect(s.turn).toBe(before); }
    each(s); const l = legal(s.hands[s.turn]!, s.trick, s.trump, s.turn), o = obey(s, l); expect(o.length).toBeGreaterThan(0); o.forEach(c => expect(l).toContain(c));
    if (play(s, l[Math.floor(r() * l.length)]!).last) finishHand(s);
  }
}
const variants: Partial<Rules>[] = [{}, { who: 'win', limit: 0 }, { hide7: true, faceUp: true }, { free: false, limit: 0 }];
test('over random hands, what has been said and shown always fits the real cards', () => {
  const r = rng(5); let said = 0;
  for (let i = 0; i < 300; i++) { const s = newMatch({ ...DEFAULT_RULES, ...variants[i % 4] }, r); wander(s, r, x => { for (let me = 0; me < 4; me++) { const f = facts(x, me); for (let p = 0; p < 4; p++) if (p !== me) expect(cost(f, p, x.hands[p]!)).toBe(0); } }); said += s.said.length; }
  expect(said).toBeGreaterThan(1500);
});
test('counts go down as cards are played', () => {
  const s = set(['c2 d2', 'c3 d3', 'c4 cA', 'c5 d5'], 's'); speak(s, { t: 'ask', k: 'count', x: 1 }); reply(s, 2); play(s, card('c2')); play(s, card('c3')); play(s, card('c4')); expect(holds(s, 2).find(h => h.k === 'count' && h.x === 1)?.n).toBe(1);
});
test('play gives cards away: not following, not beating, not trumping', () => {
  const s = set(['cK d2 d3', 'c4 d5 d6', 'c3 b7 b6', 'd4 b2 b3'], 's'); for (const c of ['cK', 'c4', 'c3', 'd4']) play(s, card(c)); const f = facts(s, 0);
  expect(f.no[1]![card('cA')]).toBe(true); expect(f.no[1]![card('c7')]).toBe(true); expect(f.no[1]![card('c5')]).toBeFalsy(); expect(f.no[2]![card('cA')]).toBeFalsy(); expect(f.no[3]![card('c5')]).toBe(true); expect(f.no[3]![card('s2')]).toBe(true);
});
test('imagined deals fit everything that is known', () => {
  const r = rng(8); let n = 0, good = 0;
  for (let i = 0; i < 60; i++) { const s = newMatch({ ...DEFAULT_RULES, ...variants[i % 4] }, r); wander(s, r, x => {
    const me = x.turn, f = facts(x, me), g = guess(x, me, r); expect(g[me]).toEqual(x.hands[me]); g.forEach((h, p) => expect(h.length).toBe(x.hands[p]!.length)); expect(new Set([...g.flat(), ...seen(x)]).size).toBe(40); n++; if ([0, 1, 2, 3].every(p => p === me || cost(f, p, g[p]!) === 0)) good++;
  }); }
  expect(good / n).toBeGreaterThan(0.98);
});
test('being in charge doesn’t cancel another order given in the same turn', () => {
  const s = set(['d7 c2', 'd4 c3', 'd3 dA', 'd5 c4'], 's'); speak(s, ORDER('load')); speak(s, ORDER('charge')); play(s, card('d7')); play(s, card('d4')); expect(obey(s, legal(s.hands[2]!, s.trick, s.trump, 2))).toEqual(C('dA'));
});
test('Said so far never claims a wrong number of sevens when the 7 of trumps was kept quiet', () => {
  for (const [hand, ans, text] of [['s7 c7', 1, 'At most 1 seven left'], ['s7 c7 d7', 2, '1 or 2 sevens left'], ['s7 c4', 0, 'No sevens left']] as const) {
    const s = set(['c2 d2', 'c3 d3', hand, 'c5 d5'], 's', 0, { hide7: true }); speak(s, { t: 'ask', k: 'rank', x: 9 }); reply(s, ans); s.log.push({ seat: 2, card: card('s7') }); expect(holdText(holds(s, 2)[0]!)).toBe(text);
  }
});
