// The guided first hand: an arranged deal, and a coach who explains each choice from what is on the table.
import { blind, choose } from './ai';
import { type Card, type State, beats, card, legal, sideOf, suit, value, winnerOf } from './engine';
import { tr } from './lang';
import { NAMES, pts, suitName, theCard } from './words';
const HANDS = ['c3 c5 cH sA s5 d7 d4 d2 bK b6', 'cK c6 c4 cL s6 sL dK dL b2 b3', 'c7 c2 sK s2 dA d3 d6 bA b4 bH', 'cA s7 sH s3 dH d5 b5 bL b7 s4'].map(h => h.split(' ').map(card));
/** Gavino deals, so you lead, and the 4 of spades is turned up. */
export const GUIDE_DEALER = 3;
export const guideDeck = (talk = true): Card[] => {
  const d = [0, 5].flatMap(k => HANDS.flatMap(h => h.slice(k, k + 5))); if (talk) return d;
  // without talk Grazia holds the king of that first suit, a card worth giving you, and Bachisio the ace
  const a = card('dA'), k = card('dK'); return d.map(c => (c === a ? k : c === k ? a : c));
};
export const SEVEN = card('c7'), LOW = card('c3');
export interface Tip { text: string; /** A card worth playing. */ card?: Card; /** Point at the Talk button. */ talk?: boolean }
export function tip(s: State): Tip {
  const me = 0, asked = s.said.some(d => d.seat === me && d.say.t === 'ask'), l = legal(s.hands[me]!, s.trick, s.trump, me), trump = suitName(s.trump);
  if (!s.log.length && !s.talk) return { card: card('d7'), text: tr(`You lead, and nobody talks: the cards must speak for you. In every suit the 7, the maniglia, is highest. Lead your 7 of ${suitName(0)}. Grazia will see you winning, and can add points.`, `Apri tu, e non si parla: parlano le carte. In ogni seme la più alta è il 7, la maniglia. Gioca il 7 di ${suitName(0)}: Grazia vedrà che prendi tu e potrà caricare.`) };
  if (!s.log.length) {
    const h = suitName(1), knows = s.said.some(d => d.say.k === 'have' && d.say.t === 'ask' && d.say.x === SEVEN);
    if (!asked) return { talk: true, text: tr(`You lead. In every suit the 7 is highest, then the ace and the king. You could win a trick through Grazia, but does she have the 7 of ${h}? Tap Talk and ask her.`, `Cominci tu. In ogni seme la carta più alta è il 7, poi l’asso e il re. Potresti vincere una presa con Grazia, ma avrà il 7 di ${h}? Tocca Parla e chiediglielo.`) };
    return { card: LOW, text: knows ? tr(`She has it, and now everyone knows. Lead your 3 of ${h}: Bachisio must beat it if he can, and then Grazia’s 7 takes everything.`, `Ce l’ha, e ora lo sanno tutti. Gioca il 3 di ${h}: Bachisio deve superarlo se può, poi il 7 di Grazia prende tutto.`) : tr(`Good to know. Now try leading your 3 of ${h}: Bachisio must beat it if he can, and Grazia may have something better.`, `Buono a sapersi. Ora prova il 3 di ${h}: Bachisio deve superarlo se può, e Grazia può avere di meglio.`) };
  }
  const c = choose(blind(s, me), 'hard', Math.random, 120, 80), good = tr(`A good choice: ${theCard(c)}.`, `Una buona scelta: ${theCard(c)}.`);
  if (!s.trick.length) return { card: c, text: `${s.log.length < 12 ? tr('You two won that trick, and each trick is worth 1 point plus its cards. The winner leads', 'La presa è vostra: vale 1 punto più quello delle carte. Chi la vince gioca per primo') + (s.talk ? tr(', and may talk first.', ', e può parlare.') : tr('. With no talk, a high lead tells Grazia to give you points, and a low one asks her to win.', '. Senza parlare, una carta alta dice a Grazia di caricare, una bassa le chiede di prendere.')) : tr('You lead.', 'Apri tu.')} ${good}` };
  const best = s.trick[winnerOf(s.trick, s.trump)]!, who = NAMES[best.seat]!, led = suit(s.trick[0]!.card), can = s.hands[me]!.some(x => suit(x) === led);
  if (l.length === 1) return { card: c, text: tr(`${who} is winning. The rules leave you only one card.`, `Sta prendendo ${who}. Le regole ti lasciano una sola carta.`) };
  if (sideOf(best.seat) === 0) return { card: c, text: tr(`${who} is winning, so you needn’t beat her. This is the moment to give her points. ${good}`, `Sta prendendo ${who}, quindi non devi superarla. È il momento di caricare. ${good}`) };
  const up = l.some(x => beats(x, best.card, s.trump));
  if (up) return { card: c, text: can ? tr(`${who} is winning with ${theCard(best.card)}. You must beat it, because you can. ${good}`, `${who} sta prendendo con ${theCard(best.card)}. Puoi superarlo, quindi devi. ${good}`) : tr(`You have no ${suitName(led)} and ${who} is winning, so you must play a trump: ${trump}. ${good}`, `Non hai ${suitName(led)} e sta prendendo ${who}: devi tagliare con ${trump}. ${good}`) };
  return { card: c, text: `${tr(`${who} is winning and you can’t beat ${theCard(best.card)}, so give away as little as you can.`, `Sta prendendo ${who} e non puoi superare ${theCard(best.card)}: lascia il meno possibile.`)} ${good}${value(c) ? ` ${tr(`It costs ${pts(value(c))}.`, `Costa ${pts(value(c))}.`)}` : ''}` };
}
