import { tr } from './lang';
/** Seamless textures in public/tables. `edge` is the colour around and under them. */
export const TABLES: { id: string; name: string; note: string; edge: string }[] = [
  { id: 'pibiones', name: 'Pibiones', note: tr('Raised-grain weave', 'Tessuto a grani in rilievo'), edge: '#4a121b' },
  { id: 'orbace', name: 'Orbace', note: tr('Shepherds’ black wool', 'Lana nera dei pastori'), edge: '#17161a' },
  { id: 'pelosa', name: 'Pelosa', note: tr('The sea at Stintino', 'Il mare di Stintino'), edge: '#0f5661' },
  { id: 'saccargia', name: 'Saccargia', note: tr('Church stone in stripes', 'Pietra a fasce'), edge: '#2b2a2c' },
  { id: 'granito', name: 'Granito', note: tr('Pink granite', 'Granito rosa'), edge: '#5a3f3a' },
  { id: 'sughero', name: 'Sughero', note: tr('Cork of Gallura', 'Sughero di Gallura'), edge: '#4b3220' },
];
export const tableById = (id: string) => TABLES.find(t => t.id === id) ?? TABLES[0]!;
export const tableUrl = (id: string) => new URL(`${import.meta.env.BASE_URL}tables/${id}.webp`, document.baseURI).href;
