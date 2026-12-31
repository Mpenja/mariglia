// The rules of Mariglia. Cards are stored by strength, not by what is printed on them, so that every deck plays alike:
// a card is suit * 10 + rank, and rank runs from 0 (the 2) through the 6, the two lower court cards, the king and the ace to 9 (the 7).
export type Card = number;
/** You are 0. Play goes anticlockwise: 1 is on your right, 2 is your partner across the table, 3 is on your left. */
export type Seat = number;
export type Match = 'bo3' | 'bo3d' | '35' | '45' | '70' | '71';
export const MATCHES: Match[] = ['bo3', 'bo3d', '35', '45', '70', '71'];
export interface Rules {
  match: Match;
  /** Whether the dealer's turned-up card always scores, or only when that side is 6 or more points short of the target. */
  turned: 'always' | 'six';
  /** The dealer may turn cards up in the deal. */
  faceUp: boolean;
  /** Who may talk during a trick: the side that led it, or the side that is winning it. */
  who: 'lead' | 'win';
  /** Ask, tell and order; or, tournament style, only questions with short answers, and orders. */
  free: boolean;
  /** How many things may be said in a turn. 0 is no limit. */
  limit: 0 | 2;
  /** A player who is asked about sevens may leave out the 7 of trumps. */
  hide7: boolean;
  /** Genoese deck: the queen beats the jack. */
  queenHigh: boolean;
}
export const DEFAULT_RULES: Rules = { match: 'bo3', turned: 'always', faceUp: false, who: 'lead', free: true, limit: 2, hide7: false, queenHigh: false };
/** The mainland partnership game, as played near Gaeta. It is also played without talk. */
export const MANIGLIA: Rules = { ...DEFAULT_RULES, match: '35', turned: 'six' };

export const SUITS = 'dcsb', RANKS = '23456LHKA7';
export const suit = (c: Card) => Math.floor(c / 10), rank = (c: Card) => c % 10;
export const cardId = (c: Card) => SUITS[suit(c)]! + RANKS[rank(c)]!;
export const card = (id: string): Card => SUITS.indexOf(id[0]!) * 10 + RANKS.indexOf(id[1]!);
/** 7 is worth 5, ace 4, king 3, then 2 and 1. */
export const value = (c: Card) => Math.max(0, rank(c) - 4);
export const sideOf = (p: Seat): 0 | 1 => (p % 2) as 0 | 1;
export const partner = (p: Seat): Seat => (p + 2) % 4;
export const next = (p: Seat): Seat => (p + 1) % 4;

export interface Played { seat: Seat; card: Card }
/** Does a beat b, where b is winning the trick? */
export const beats = (a: Card, b: Card, trump: number) => (suit(a) === suit(b) ? a > b : suit(a) === trump);
export function winnerOf(trick: Played[], trump: number): number { let w = 0; for (let i = 1; i < trick.length; i++) if (beats(trick[i]!.card, trick[w]!.card, trump)) w = i; return w; }

export function legal(hand: Card[], trick: Played[], trump: number, seat: Seat): Card[] {
  if (!trick.length) return hand.slice();
  const led = suit(trick[0]!.card), best = trick[winnerOf(trick, trump)]!, theirs = sideOf(best.seat) !== sideOf(seat);
  const same = hand.filter(c => suit(c) === led), pool = same.length ? same : hand;
  if (theirs) { const up = pool.filter(c => beats(c, best.card, trump)); if (up.length) return up; }
  return pool;
}
export type Why = 'follow' | 'beat' | 'trump' | 'overtrump';
/** The rule that stops a card from being played, or null if nothing does. */
export function whyNot(c: Card, hand: Card[], trick: Played[], trump: number, seat: Seat): Why | null {
  if (legal(hand, trick, trump, seat).includes(c)) return null;
  const led = suit(trick[0]!.card); if (suit(c) !== led && hand.some(x => suit(x) === led)) return 'follow';
  if (hand.some(x => suit(x) === led)) return 'beat';
  return suit(trick[winnerOf(trick, trump)]!.card) === trump ? 'overtrump' : 'trump';
}

export type Say =
  | { t: 'ask'; k: 'count'; x: number } | { t: 'ask'; k: 'rank'; x: number } | { t: 'ask'; k: 'have'; x: Card } | { t: 'ask'; k: 'points' }
  | { t: 'tell'; k: 'have'; x: Card } | { t: 'tell'; k: 'count'; x: number }
  | { t: 'order'; k: 'win' | 'trump' | 'load' | 'low' | 'charge' } | { t: 'order'; k: 'lead'; x: number };
export interface Said { seat: Seat; say: Say; /** For a question: the partner's answer. For "I have ... hearts": how many. */ ans?: number; /** How many cards had been played when it was said. */ at: number }

export type Phase = 'deal' | 'play' | 'handOver' | 'gameOver' | 'matchOver';
export interface State {
  rules: Rules; phase: Phase; /** Is there any table talk in this hand? */ talk: boolean;
  handNo: number; dealer: Seat; turn: Seat; hands: Card[][];
  turned: Card; trump: number; /** What the turned card scored. */ turnedPts: number;
  trick: Played[]; /** Every card played this hand, in order, with the trick on the table at its end. */ log: Played[];
  tricks: [number, number]; /** Points taken this hand, tricks included. */ points: [number, number];
  totals: [number, number]; games: [number, number]; gameWinner: number;
  /** Cards that were dealt face up, for everyone to remember. */ shown: Card[][];
  /** The next question for the dealer, 0 to 3, when dealing face up. */ ask: number;
  said: Said[]; /** How many things the player whose turn it is has said in this turn. */ spoke: number;
  /** A question that is waiting for its answer. */ pending: { seat: Seat; say: Say } | null;
}

export const target = (s: Pick<State, 'rules' | 'games'>): number => { const m = s.rules.match; return m === 'bo3' ? 35 : m === 'bo3d' ? (s.games[0] && s.games[1] ? 45 : 35) : Number(m); };
export function shuffled(n: number, rng: () => number): Card[] { const d = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [d[i], d[j]] = [d[j]!, d[i]!]; } return d; }

export function newMatch(rules: Rules, rng: () => number, talk = true, deck?: Card[], dealer = Math.floor(rng() * 4)): State {
  const s = { rules: { ...rules }, handNo: 0, dealer: (dealer + 3) % 4, totals: [0, 0], games: [0, 0], gameWinner: -1, phase: 'handOver' } as unknown as State;
  startHand(s, rng, talk, deck); return s;
}
/** Deals the next hand. After a finished game the scores start again, and the deal keeps passing. */
export function startHand(s: State, rng: () => number, talk = true, deck = shuffled(40, rng)) {
  if (s.phase === 'gameOver') s.totals = [0, 0];
  s.dealer = next(s.dealer); s.turn = next(s.dealer); s.handNo++; s.talk = talk; s.gameWinner = -1;
  // two rounds of five each, the dealer last; hands stay in the order they were dealt
  s.hands = [[], [], [], []]; for (let i = 0; i < 40; i++) s.hands[(s.dealer + 1 + Math.floor(i / 5)) % 4]!.push(deck[i]!);
  s.turned = deck[39]!; s.trump = suit(s.turned);
  Object.assign(s, { trick: [], log: [], tricks: [0, 0], points: [0, 0], shown: [[], [], [], []], said: [], spoke: 0, pending: null, ask: 0 });
  s.phase = s.rules.faceUp ? 'deal' : 'play'; if (s.phase === 'play') turnUp(s);
}
/** The turned card scores, and may win the game on the spot. */
function turnUp(s: State) {
  const side = sideOf(s.dealer), goal = target(s); s.phase = 'play';
  s.turnedPts = s.rules.turned === 'six' && goal - s.totals[side] < 6 ? 0 : value(s.turned);
  s.totals[side] += s.turnedPts; settle(s);
}
/** Ends the game, or the match, if a side has reached the target. */
function settle(s: State) {
  const goal = target(s), w = s.totals[0] >= goal ? 0 : s.totals[1] >= goal ? 1 : -1; if (w < 0) return;
  s.gameWinner = w; s.games[w as 0 | 1]++; s.phase = s.rules.match.startsWith('bo3') && s.games[w as 0 | 1] < 2 ? 'gameOver' : 'matchOver';
}

/** Dealing face up: in each round of five the dealer may show a card to an opponent, and must then do the same for the next player.
 *  Nobody is dealt to face up twice. Returns the next choice, or null when there is none left. */
export function askFaceUp(s: State): { round: number; to: [Seat, Seat] } | null {
  for (; s.ask < 4; s.ask++) { const a = (s.dealer + 1 + (s.ask % 2) * 2) % 4; if (!s.shown[a]!.length) return { round: Math.floor(s.ask / 2), to: [a, next(a)] }; }
  return null;
}
/** Answers that choice. A trump is followed by another face-up card, until one isn't a trump or the five run out. */
export function dealFaceUp(s: State, yes: boolean) {
  const q = askFaceUp(s); if (!q) throw new Error('nothing to choose');
  if (yes) for (const p of q.to) for (const c of s.hands[p]!.slice(q.round * 5, q.round * 5 + 5)) { s.shown[p]!.push(c); if (suit(c) !== s.trump) break; }
  s.ask++; if (!askFaceUp(s)) turnUp(s);
}

/** Plays a card for the player whose turn it is. */
export function play(s: State, c: Card): { /** Who took the trick, or -1 if it goes on. */ won: number; last: boolean } {
  const p = s.turn, hand = s.hands[p]!;
  if (s.phase !== 'play' || s.pending || !hand.includes(c) || whyNot(c, hand, s.trick, s.trump, p)) throw new Error(`illegal: ${cardId(c)}`);
  hand.splice(hand.indexOf(c), 1);
  s.trick.push({ seat: p, card: c }); s.log.push({ seat: p, card: c }); s.spoke = 0;
  if (s.trick.length < 4) { s.turn = next(p); return { won: -1, last: false }; }
  const w = s.trick[winnerOf(s.trick, s.trump)]!.seat, side = sideOf(w);
  s.tricks[side]++; s.points[side] += 1 + s.trick.reduce((a, x) => a + value(x.card), 0); s.turn = w; s.trick = [];
  return { won: w, last: !hand.length };
}
export interface HandScore { cards: [number, number]; tricks: [number, number]; points: [number, number]; gain: [number, number] }
export const scoreHand = (s: State): HandScore => ({ cards: [s.points[0] - s.tricks[0], s.points[1] - s.tricks[1]], tricks: [...s.tricks], points: [...s.points], gain: [Math.max(0, s.points[0] - 35), Math.max(0, s.points[1] - 35)] });
/** After the tenth trick: the side with more than 35 scores the difference. */
export function finishHand(s: State): HandScore { const r = scoreHand(s); s.totals[0] += r.gain[0]; s.totals[1] += r.gain[1]; s.phase = 'handOver'; settle(s); return r; }
/** The trick being played, or an empty one: who leads it. */
export const leader = (s: State): Seat => (s.trick[0] ? s.trick[0].seat : s.turn);
/** The last finished trick. */
export const lastTrick = (s: State): Played[] => { const n = s.log.length - s.trick.length; return s.log.slice(Math.max(0, n - 4), n); };
