import { blind, choose } from '../src/ai';
import { DEFAULT_RULES, MANIGLIA, card, newMatch, play } from '../src/engine';
import { fileOf } from '../src/decks';
import { GUIDE_DEALER, LOW, SEVEN, guideDeck, tip } from '../src/guide';
import { answers, reply, speak } from '../src/talk';
import { rng } from './util';
test('the arranged deal is a whole pack', () => { const d = guideDeck(); expect(new Set(d).size).toBe(40); expect(new Set(guideDeck(false)).size).toBe(40); const s = newMatch(DEFAULT_RULES, rng(1), true, d, GUIDE_DEALER); expect(s.turn).toBe(0); expect(s.turned).toBe(card('s4')); expect(s.totals).toEqual([0, 0]); });
test('asking and leading low wins the first trick with Grazia’s 7', () => {
  for (const lv of ['easy', 'hard'] as const) for (let i = 0; i < 12; i++) {
    const r = rng(i), s = newMatch(DEFAULT_RULES, r, true, guideDeck(), GUIDE_DEALER); expect(tip(s).talk).toBe(true);
    speak(s, { t: 'ask', k: 'have', x: SEVEN }); expect(answers(s)).toEqual([1]); reply(s, 1); expect(tip(s).card).toBe(LOW); play(s, LOW); play(s, choose(blind(s, 1), lv, r, 1e9, 10)); play(s, choose(blind(s, 2), lv, r, 1e9, 10)); expect(play(s, choose(blind(s, 3), lv, r, 1e9, 10)).won).toBe(2); expect(s.points[0]).toBeGreaterThanOrEqual(10);
  }
});
test('the Maniglia lesson: no talk, and leading the 7 wins the first trick with Grazia’s king on it', () => {
  for (let i = 0; i < 25; i++) {
    const r = rng(i), s = newMatch(MANIGLIA, r, false, guideDeck(false), GUIDE_DEALER), t = tip(s); expect(s.talk).toBe(false); expect(t.talk).toBeFalsy(); expect(t.card).toBe(card('d7')); expect(t.text).not.toMatch(/Talk|ask her/);
    play(s, t.card!); play(s, choose(blind(s, 1), i % 2 ? 'easy' : 'hard', r, 1e9, 40)); const g = choose(blind(s, 2), 'hard', r, 1e9, 60); expect(g).toBe(card('dK')); play(s, g); expect(play(s, choose(blind(s, 3), 'easy', r)).won).toBe(0); expect(s.points[0]).toBeGreaterThanOrEqual(9); expect(tip(s).text).not.toMatch(/may talk/);
  }
});
test('every tip suggests a legal card', () => { const r = rng(4); for (let i = 0; i < 20; i++) { const s = newMatch(DEFAULT_RULES, r, false); while (s.hands[s.turn]!.length) { let c; if (s.turn === 0 && s.log.length) { const t = tip(s); expect(t.text.length).toBeGreaterThan(20); c = t.card!; } else c = choose(blind(s, s.turn), 'easy', r); play(s, c); } } });
test('each deck shows its own court cards', () => {
  const f = (id: string, fr: boolean, q = false) => fileOf(card(id), fr, q); expect(['c7', 'cA', 'cK', 'cH', 'cL', 'c6', 'c2'].map(x => f(x, true))).toEqual(['c7', 'c1', 'c10', 'c8', 'c9', 'c6', 'c2']); expect([f('cH', true, true), f('cL', true, true)]).toEqual(['c9', 'c8']); expect([f('cH', false), f('cL', false)]).toEqual(['c9', 'c8']);
  for (const fr of [true, false]) for (const q of [true, false]) expect(new Set(Array.from({ length: 40 }, (_, c) => fileOf(c, fr, q))).size).toBe(40);
});
