// Lets the computer think in the background, so that the cards keep moving smoothly meanwhile.
import { type Level, chat, choose } from './ai';
import type { Card, Say, State } from './engine';
export interface Turn { say: Say | null; card: Card }
interface Job { done: (t: Turn) => void; here: () => Turn }
let worker: Worker | null = null, broken = false, n = 0;
const waiting = new Map<number, Job>();
const fail = () => { broken = true; worker?.terminate(); worker = null; for (const [k, w] of waiting) { waiting.delete(k); w.done(w.here()); } };
function start() {
  if (worker || broken) return worker;
  try { worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e: MessageEvent<Turn & { id: number }>) => { waiting.get(e.data.id)?.done(e.data); waiting.delete(e.data.id); }; worker.onerror = fail; } catch { broken = true; }
  return worker;
}
/** What the player whose turn it is does next: says something, or plays a card. Pass it blind(), so that nothing secret is handed over. */
export function think(s: State, level: Level, ms: number): Promise<Turn> {
  const here = () => { const say = chat(s, level, Math.random, ms / 2); return { say, card: say ? -1 : choose(s, level, Math.random, ms / 2) }; }, w = start();
  if (!w) return new Promise(r => setTimeout(() => r(here()), 30));
  return new Promise(done => { const id = ++n; waiting.set(id, { done, here }); w.postMessage({ id, s, level, ms }); });
}
