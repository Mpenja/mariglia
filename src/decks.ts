import { type Card, rank, suit } from './engine';
import { tr } from './lang';
export interface Deck { id: string; name: string; note: string; french: boolean; aspect: number; /** The pictures already carry an index. */ index: boolean; credit: string; links: [string, string][] }
/** Restored packs first, then a modern version of each. */
export const DECKS: Deck[] = [
  { id: 'genovesi1875', name: tr('Genoese, 1875', 'Genovesi, 1875'), note: tr('Daveluy, Bruges. Restored', 'Daveluy, Bruges. Restaurate'), french: true, aspect: 500 / 765, index: false,
    credit: 'Printed by Daveluy, Bruges, about 1875 to 1880. Source gallica.bnf.fr / Bibliothèque nationale de France. Cleaned for this game; the 2s to 6s, which the pack never had, are rebuilt from its own suit marks and paper.', links: [['Gallica', 'https://gallica.bnf.fr/ark:/12148/btv1b10532624j.item']] },
  { id: 'sarde1810', name: tr('Sardinian, 1810', 'Sarde, 1810'), note: tr('Martínez de Castro. Restored', 'Martínez de Castro. Restaurate'), french: false, aspect: 600 / 924, index: false,
    credit: 'The pack that Sardinia made its own: engraved and published by José Martínez de Castro, Madrid, 1810. From the facsimile printed by Heraclio Fournier, Vitoria, scanned by Atlas de Naipes. Trimmed and toned to match for this game. With thanks to all three.', links: [['Atlas de Naipes', 'https://en.atlasdenaipes.com/2026/07/fournier-baraja-neoclasica-1810.html']] },
  { id: 'napoletane1875', name: tr('Neapolitan, by 1875', 'Napoletane, ante 1875'), note: tr('Pignalosa, Naples. Restored', 'Pignalosa, Napoli. Restaurate'), french: false, aspect: 500 / 819, index: false,
    credit: 'Printed by Luigi Pignalosa, Naples, before 1875. © The Trustees of the British Museum. Shared under a Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0) licence. Cut out, squared up and cleaned for this game; these versions are shared under the same licence.', links: [['British Museum', 'https://www.britishmuseum.org/collection/object/P_1875-1211-172-211'], ['CC BY-NC-SA 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/']] },
  { id: 'genovesi', name: tr('Genoese, modern', 'Genovesi moderne'), note: tr('Bright and clear', 'Vivaci e nitide'), french: true, aspect: 307 / 460, index: false,
    credit: 'Drawn by Abjiklam for the "Chkobba" set on Wikimedia Commons: court cards CC BY-SA 4.0, number cards CC0. Copied from the DuoArcade project.', links: [['Original cards', 'https://commons.wikimedia.org/wiki/Category:Chkobba'], ['DuoArcade', 'https://github.com/lajmiyoussef78-star/DuoArcade']] },
  { id: 'sarde', name: tr('Sardinian, modern', 'Sarde moderne'), note: tr('The classic figures', 'Le figure classiche'), french: false, aspect: 256 / 416, index: true,
    credit: 'By GattoFigaro, Wikimedia Commons, CC BY-SA 4.0. Cut and sharpened by the briscola-godot project (mvisosky).', links: [['Original scan', 'https://commons.wikimedia.org/wiki/File:Carte_sarde.jpg'], ['briscola-godot', 'https://github.com/mvisosky/briscola-godot']] },
  { id: 'napoletane', name: tr('Neapolitan, modern', 'Napoletane moderne'), note: tr('The deck everyone knows', 'Il mazzo che tutti conoscono'), french: false, aspect: 240 / 396, index: false,
    credit: 'Scan by Florixc, Wikimedia Commons, public domain. Cut into cards by the MLTavolo project.', links: [['Original scan', 'https://commons.wikimedia.org/wiki/File:Carte_napoletane_al_completo.jpg'], ['MLTavolo', 'https://github.com/marco90-cyber/mltavolo']] },
];
export const deckById = (id: string) => DECKS.find(d => d.id === id) ?? DECKS[0]!;
/** The picture for a card: files are named by suit and by the number printed, with jack 8, queen or horse 9 and king 10. */
export function fileOf(c: Card, french: boolean, queenHigh: boolean): string {
  const r = rank(c), n = r < 5 ? r + 2 : r === 7 ? 10 : r === 8 ? 1 : r === 9 ? 7 : french && !queenHigh ? (r === 5 ? 9 : 8) : r === 5 ? 8 : 9;
  return 'dcsb'[suit(c)]! + n;
}
