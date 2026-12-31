import { type Level, chat, choose } from './ai';
import type { State } from './engine';
self.onmessage = (e: MessageEvent<{ id: number; s: State; level: Level; ms: number }>) => {
  const { id, s, level, ms } = e.data, say = chat(s, level, Math.random, ms);
  (self as unknown as { postMessage(x: unknown): void }).postMessage({ id, say, card: say ? -1 : choose(s, level, Math.random, ms) });
};
