import { blind, choose, chat } from '../src/ai';
import { DEFAULT_RULES, card, dealFaceUp, finishHand, legal, newMatch, play, shuffled, sideOf, type Rules, type State } from '../src/engine';
import { imagine } from '../src/know';
import { answers, maySpeak, obey, options, reply, speak } from '../src/talk';
import { rng } from './util';
type L = 'easy' | 'hard';
/** Plays a hand by computer. Returns how far side 0 came out ahead. */
export function hand(deck: number[], dealer: number, lv: (p: number) => L, r: () => number, rules: Partial<Rules> = {}, talk = true, n = 24, stat?: { said: number }) {
  const s = newMatch({ ...DEFAULT_RULES, ...rules, match: '71' }, r, talk, deck, dealer); while (s.phase === 'deal') dealFaceUp(s, r() < 0.5);
  while (s.phase === 'play') {
    const p = s.turn, b = blind(s, p);
    while (maySpeak(s)) { const y = chat(blind(s, p), lv(p), r, 1e9, n); if (!y) break; speak(s, y); if (stat) stat.said++; if (s.pending) reply(s, answers(s)[0]!); }
    void b; const c = choose(blind(s, p), lv(p), r, 1e9, n); expect(obey(s, legal(s.hands[p]!, s.trick, s.trump, p))).toContain(c); if (play(s, c).last) finishHand(s);
  }
  return s.points[0] - s.points[1];
}
const duel = (n: number, talk: boolean, a: L = 'hard', b: L = 'easy', stat?: { said: number }) => {
  const r = rng(42); let sum = 0;
  for (let i = 0; i < n; i++) { const d = shuffled(40, r), dl = i % 4; sum += hand(d, dl, p => (sideOf(p) ? b : a), r, {}, talk, 24, stat) - hand(d, dl, p => (sideOf(p) ? a : b), r, {}, talk, 24, stat); }
  return sum / (2 * n);
};
const N = Number(process.env.DEALS ?? 100);
test('Hard outscores Easy, with talk and without', () => {
  const st = { said: 0 }, w = duel(N, true, 'hard', 'easy', st), o = duel(N, false); console.log(`points ahead per hand: with talk ${w.toFixed(1)}, without ${o.toFixed(1)}; things said per hand ${(st.said / 2 / N).toFixed(1)}`);
  expect(w).toBeGreaterThan(4); expect(o).toBeGreaterThan(4);
}, 900_000);
test('never looks at hidden cards', () => {
  const r = rng(6); let n = 0;
  for (let i = 0; i < 12; i++) {
    const s = newMatch({ ...DEFAULT_RULES, faceUp: i % 2 === 0 }, r); while (s.phase === 'deal') dealFaceUp(s, true);
    while (s.phase === 'play') {
      const p = s.turn, other: State = { ...s, hands: imagine(s, p, r)() }; if (JSON.stringify(other.hands) !== JSON.stringify(s.hands)) n++;
      for (const lv of ['easy', 'hard'] as const) { expect(choose(blind(other, p), lv, rng(i), 1e9, 12)).toBe(choose(blind(s, p), lv, rng(i), 1e9, 12)); expect(chat(blind(other, p), lv, rng(i), 1e9, 12)).toEqual(chat(blind(s, p), lv, rng(i), 1e9, 12)); }
      expect(blind(s, p).hands.flat().filter(c => c >= 0).sort()).toEqual(s.hands[p]!.slice().sort());
      const l = legal(s.hands[p]!, s.trick, s.trump, p); if (maySpeak(s)) { const o = options(s).filter(x => x.t === 'ask'); if (o.length) { speak(s, o[Math.floor(r() * o.length)]!); reply(s, answers(s)[0]!); } } play(s, l[Math.floor(r() * l.length)]!); if (!s.hands[s.turn]!.length) finishHand(s);
    }
  }
  expect(n).toBeGreaterThan(200);
}, 60_000);
test('thinks for under a second', () => { const s = newMatch(DEFAULT_RULES, rng(4)), t = performance.now(); chat(blind(s, s.turn), 'hard'); choose(blind(s, s.turn), 'hard'); expect(performance.now() - t).toBeLessThan(1000); });
test('plain good sense', () => {
  const s = newMatch(DEFAULT_RULES, rng(1), true, undefined, 3), C = (t: string) => t.split(' ').map(card);
  s.hands = [C('c7 d2'), C('c3 d3'), C('cA c2'), C('c4 d5')]; s.trump = 2; s.turned = card('s2'); s.log = Array.from({ length: 32 }, (_, i) => ({ seat: i % 4, card: 0 })); s.log = []; s.dealer = 3; s.turn = 0; s.phase = 'play'; s.shown = [[], [], [], []];
  play(s, card('c7')); play(s, card('c3')); expect(choose(blind(s, 2), 'hard', rng(2), 1e9, 20)).toBe(card('cA')); // points for a partner who can't be beaten
});
