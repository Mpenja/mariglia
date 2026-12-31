import { tr } from './lang';
// Drawn for this game, apart from the last two, which are the old packs' own backs. The first is the default.
export interface Back { id: string; name: string; note: string }
export const BACKS: Back[] = [
  { id: 'candelieri', name: 'Candelieri', note: tr('Sassari’s dancing candles', 'I ceri danzanti di Sassari') },
  { id: 'saccargia', name: 'Saccargia', note: tr('Inlay of the striped church', 'Tarsie della basilica') },
  { id: 'rosello', name: 'Rosello', note: tr('Sassari’s old fountain', 'L’antica fontana di Sassari') },
  { id: 'accoddi', name: 'Monte d’Accoddi', note: tr('The stepped altar', 'L’altare a gradoni') },
  { id: 'navicella', name: 'Navicella', note: tr('Bronze boat of the Nuragic age', 'La barchetta nuragica') },
  { id: 'nuraghe', name: 'Nuraghe', note: tr('Towers seen from above', 'Le torri viste dall’alto') },
  { id: 'corallo', name: 'Corallo', note: tr('Red coral of Alghero', 'Il corallo di Alghero') },
  { id: 'filigrana', name: 'Filigrana', note: tr('Gold buttons of festival dress', 'I bottoni d’oro della festa') },
  { id: 'mirto', name: 'Mirto', note: tr('Myrtle in berry', 'Il mirto con le bacche') },
  { id: 'tappeto', name: 'Tappeto', note: tr('A woven rug', 'Un tappeto tessuto') },
  { id: 'reale', name: 'Palazzo Reale', note: tr('The Neapolitan pack’s own', 'Il dorso del mazzo napoletano') },
  { id: 'scozzese', name: 'Scozzese', note: tr('The Genoese pack’s own', 'Il dorso del mazzo genovese') },
];
export const backUrl = (id: string) => new URL(`${import.meta.env.BASE_URL}backs/${id}.webp`, document.baseURI).href;
