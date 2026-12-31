import { MATCHES, DEFAULT_RULES, askFaceUp, beats, card, cardId, dealFaceUp, finishHand, legal, newMatch, play, rank, scoreHand, startHand, suit, target, value, whyNot, winnerOf, type Card, type Rules, type State } from '../src/engine';
import { rng } from './util';
const C = (t: string) => t.split(' ').filter(Boolean).map(card);
const names = (l: Card[]) => l.map(cardId).sort().join(' ');
/** A hand in progress: you are seat 0, and the cards in `trick` were played by the seats before you. */
const spot = (hand: string, trick: string, trump: string, seat = 0) => {
  const t = C(trick); return { hand: C(hand), trick: t.map((c, i) => ({ seat: (seat - t.length + i + 8) % 4, card: c })), trump: 'dcsb'.indexOf(trump), seat };
};
const can = (hand: string, trick: string, trump: string) => { const x = spot(hand, trick, trump); return names(legal(x.hand, x.trick, x.trump, x.seat)); };
const why = (c: string, hand: string, trick: string, trump: string) => { const x = spot(hand, trick, trump); return whyNot(card(c), x.hand, x.trick, x.trump, x.seat); };

test('the 7 is highest, then ace, king, second court, lowest court, 6 to 2', () => {
  const order = C('d7 dA dK dH dL d6 d5 d4 d3 d2'); expect(order.map(rank)).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
  expect(order.map(value)).toEqual([5, 4, 3, 2, 1, 0, 0, 0, 0, 0]);
  expect(Array.from({ length: 40 }, (_, c) => value(c)).reduce((a, b) => a + b) + 10).toBe(70);
  for (let c = 0; c < 40; c++) expect(card(cardId(c))).toBe(c);
});
test('winning a trick', () => {
  const w = (t: string, tr: string) => winnerOf(C(t).map((c, i) => ({ seat: i, card: c })), 'dcsb'.indexOf(tr));
  expect(w('cA c7 cK c2', 'd')).toBe(1); expect(w('cA d2 c7 d3', 'd')).toBe(3); expect(w('c2 s7 sA bK', 'd')).toBe(0); expect(beats(card('c3'), card('c2'), 1)).toBe(true);
});
describe('following', () => {
  test('any card may be led', () => expect(can('c7 d2', '', 's')).toBe(names(C('c7 d2'))));
  test('follow suit', () => expect(can('c2 c3 d7', 'cK', 's')).toBe(names(C('c2 c3'))));
  test('beat an opponent who is winning', () => { expect(can('c2 cA c7 d7', 'cK', 's')).toBe(names(C('cA c7'))); expect(why('c2', 'c2 cA', 'cK', 's')).toBe('beat'); expect(why('d7', 'c2 d7', 'cK', 's')).toBe('follow'); });
  test('free when partner is winning', () => expect(can('c2 cA c7 d7', 'cK c3', 's')).toBe(names(C('c2 cA c7'))));
  test('beat again when the second player went over partner', () => expect(can('c2 cA c7', 'c3 cK', 's')).toBe(names(C('cA c7'))));
  test('no need to beat a trump when following a plain suit', () => expect(can('c2 cA c7 s7', 'cK c3 s2', 's')).toBe(names(C('c2 cA c7'))));
  test('must trump an opponent', () => { expect(can('d2 s3 sA', 'cK', 's')).toBe(names(C('s3 sA'))); expect(why('d2', 'd2 s3', 'cK', 's')).toBe('trump'); });
  test('must overtrump', () => { expect(can('d2 s3 sA', 'c2 cK s5', 's')).toBe(names(C('sA'))); expect(why('s3', 'd2 s3 sA', 'c2 cK s5', 's')).toBe('overtrump'); });
  test('no need to undertrump', () => expect(can('d2 s3', 'c2 cK s5', 's')).toBe(names(C('d2 s3'))));
  test('no need to trump partner', () => expect(can('d2 s3', 'cK c2', 's')).toBe(names(C('d2 s3'))));
  test('trumps led: beat if you can', () => { expect(can('s2 sA d7', 'sK', 's')).toBe(names(C('sA'))); expect(can('s2 d7', 'sK', 's')).toBe('s2'); });
  test('nothing to follow with and no trumps', () => expect(can('d2 b7', 'cK', 's')).toBe(names(C('d2 b7'))));
});
test('the turned card scores its value at once for the dealer, and sets trumps', () => {
  for (let i = 0; i < 200; i++) { const s = newMatch(DEFAULT_RULES, rng(i)); expect(s.hands.map(h => h.length)).toEqual([10, 10, 10, 10]); expect(new Set(s.hands.flat()).size).toBe(40);
    expect(s.hands[s.dealer]).toContain(s.turned); expect(s.trump).toBe(suit(s.turned)); expect(s.totals[s.dealer % 2]).toBe(value(s.turned)); expect(s.totals[1 - s.dealer % 2]).toBe(0); expect(s.turn).toBe((s.dealer + 1) % 4); }
});
/** Deals until the turned card is worth n. */
const dealt = (rules: Partial<Rules>, totals: [number, number], n: number, games: [number, number] = [0, 0]) => { for (let i = 0; ; i++) { const s = newMatch({ ...DEFAULT_RULES, ...rules }, rng(i)); s.totals = [...totals]; s.games = [...games]; s.dealer = 3; s.phase = 'handOver'; startHand(s, rng(i + 5000)); if (value(s.turned) === n) return s; } };
test('a turned card can end the game before any play', () => {
  const s = dealt({}, [31, 10], 5); expect(s.dealer).toBe(0); expect(s.phase).toBe('gameOver'); expect(s.gameWinner).toBe(0); expect(s.games).toEqual([1, 0]);
});
test('with the limit, the turned card scores only when 6 or more short', () => {
  expect(dealt({ turned: 'six' }, [30, 0], 3).totals[0]).toBe(30); expect(dealt({ turned: 'six' }, [29, 0], 3).totals[0]).toBe(32); expect(dealt({}, [30, 0], 3).totals[0]).toBe(33);
});
const over = (rules: Partial<Rules>, totals: [number, number], games: [number, number], mine: number) => {
  const s = newMatch({ ...DEFAULT_RULES, ...rules }, rng(1)); s.totals = totals; s.games = games; s.phase = 'play'; s.hands = [[], [], [], []]; s.trick = [];
  s.points = [mine, 70 - mine]; const r = finishHand(s); return { s, r };
};
test('only the difference over 35 counts', () => { expect(over({}, [3, 4], [0, 0], 42).s.totals).toEqual([10, 4]); expect(over({}, [3, 4], [0, 0], 35).s.totals).toEqual([3, 4]); expect(over({}, [3, 4], [0, 0], 20).s.totals).toEqual([3, 19]); });
test('match formats', () => {
  const s = over({}, [30, 4], [0, 0], 40).s; expect(s.phase).toBe('gameOver'); expect(s.games).toEqual([1, 0]);
  startHand(s, rng(2)); expect(s.phase).not.toBe('gameOver'); expect(s.totals[0] + s.totals[1]).toBe(value(s.turned));
  expect(over({}, [30, 4], [1, 0], 40).s.phase).toBe('matchOver'); expect(over({}, [30, 4], [1, 1], 40).s.phase).toBe('matchOver');
  expect(over({ match: 'bo3d' }, [30, 4], [1, 1], 40).s.phase).toBe('handOver'); expect(over({ match: 'bo3d' }, [30, 4], [1, 0], 40).s.phase).toBe('matchOver');
  for (const [m, n] of [['35', 35], ['45', 45], ['70', 70], ['71', 71]] as const) { expect(over({ match: m }, [n - 6, 0], [0, 0], 40).s.phase).toBe('handOver'); expect(over({ match: m }, [n - 5, 0], [0, 0], 40).s.phase).toBe('matchOver'); }
});
test('dealing face up', () => {
  let seen = 0;
  for (let i = 0; i < 400; i++) {
    const s = newMatch({ ...DEFAULT_RULES, faceUp: true }, rng(i)); const r = rng(i + 9); let n = 0;
    while (s.phase === 'deal') { const q = askFaceUp(s)!; expect(q.to[0] % 2).not.toBe(s.dealer % 2); expect(q.to[1]).toBe((q.to[0] + 1) % 4); dealFaceUp(s, r() < 0.6); expect(++n).toBeLessThan(5); }
    s.shown.forEach((l, p) => { l.forEach(c => expect(s.hands[p]).toContain(c)); if (l.length) { seen++; expect(l.slice(0, -1).every(c => suit(c) === s.trump)).toBe(true); expect(l.length === 5 || suit(l.at(-1)!) !== s.trump).toBe(true); } });
    expect(!!s.shown[(s.dealer + 1) % 4]!.length).toBe(!!s.shown[(s.dealer + 2) % 4]!.length);
  }
  expect(seen).toBeGreaterThan(500);
});
test('10,000 random hands over every combination of rules', () => {
  const combos: Rules[] = []; for (const match of MATCHES) for (const turned of ['always', 'six'] as const) for (const faceUp of [false, true]) for (const who of ['lead', 'win'] as const) for (const free of [true, false]) for (const limit of [2, 0] as const) for (const hide7 of [false, true]) for (const queenHigh of [false, true]) combos.push({ match, turned, faceUp, who, free, limit, hide7, queenHigh });
  const r = rng(77); let hands = 0, most = 0; const live: (State | null)[] = combos.map(() => null);
  for (let k = 0; hands < 10_000; k = (k + 1) % combos.length) {
    let s = live[k]; if (!s || s.phase === 'matchOver') s = live[k] = newMatch(combos[k]!, r); else startHand(s, r);
    while (s.phase === 'deal') dealFaceUp(s, r() < 0.5); if (s.phase !== 'play') continue;
    const before = s.totals.slice(), dealerSide = s.dealer % 2; let tricks = 0;
    while (s.phase === 'play') { const l = legal(s.hands[s.turn]!, s.trick, s.trump, s.turn); expect(l.length).toBeGreaterThan(0); const x = play(s, l[Math.floor(r() * l.length)]!); if (x.won >= 0) tricks++; if (x.last) finishHand(s); }
    expect(tricks).toBe(10); expect(s.points[0] + s.points[1]).toBe(70); expect(scoreHand(s).gain[0] + scoreHand(s).gain[1]).toBe(Math.abs(s.points[0] - 35)); expect(s.totals[0]! + s.totals[1]!).toBe(before[0]! + before[1]! + Math.abs(s.points[0] - 35));
    most = Math.max(most, Math.abs(s.points[0] - 35) + (s.points[dealerSide]! > 35 ? value(s.turned) : 0)); if (s.phase === 'gameOver' || s.phase === 'matchOver') expect(Math.max(...s.totals)).toBeGreaterThanOrEqual(target({ ...s, games: s.gameWinner === 0 ? [s.games[0] - 1, s.games[1]] : [s.games[0], s.games[1] - 1] }));
    hands++;
  }
  expect(most).toBeLessThanOrEqual(40);
}, 60_000);
test('an illegal card is refused', () => { const s = newMatch(DEFAULT_RULES, rng(3)); const other = s.hands[(s.turn + 1) % 4]![0]!; expect(() => play(s, other)).toThrow(); });
