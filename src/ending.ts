// The end of a match: the Candelieri, the tall wooden candles that the guilds of Sassari carry through the city every 14 August to keep a
// vow. When you win they dance; when you lose they stand still. Nothing can be tapped until it has played.
import { sfx } from './sound';
export const ENDING_MS = 3000;
const K = '#3a1a1c', PA = '#efe0bd', OC = '#c98f2f', WI = '#7c1f2b', IN = '#27406b', GR = '#2f5a40';
const p = (d: string, f = 'none', s = K, w = 1) => `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const r = (x: number, y: number, w: number, h: number, f: string, s = K, sw = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
const c = (x: number, y: number, q: number, f: string, s = K, sw = 0.8) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
const many = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');
/** One candle, 0 at its foot, 300 tall. Ribbons hang from the capital. */
function candle(a: string, b: string, i: number): string {
  const ribbons = [-1, 1].map(m => many(6, k => { const x = m * (22 - k * 2), out = m * (70 - k * 8), y = -232, end = -58 - k * 13, f = k % 2 ? OC : k % 3 ? a : b; return `<g class="rb" style="--m:${m};--d:${k * 0.09 + i * 0.13}s">${p(`M${x} ${y}C${x + m * 26} ${y + 30} ${out} ${y + 70} ${out - m * 6} ${end}L${out + m * 7} ${end - 3}C${out + m * 12} ${y + 62} ${x + m * 36} ${y + 20} ${x + m * 5} ${y}Z`, f)}${p(`M${x + m * 3} ${y + 1}C${x + m * 31} ${y + 26} ${out + m * 6} ${y + 68} ${out} ${end - 6}`, 'none', PA, 0.7)}</g>`; })).join('');
  const shaft = r(-15, -226, 30, 190, PA) + many(5, k => p(`M${5 + k * 2.2} -224V-38`, 'none', K, 0.45)) + many(3, k => p(`M${-13 + k * 1.8} -224V-38`, 'none', K, 0.35))
    + many(3, k => { const y = -206 + k * 62; return r(-16.5, y, 33, 7, a) + many(5, z => c(-12 + z * 6, y + 3.5, 1.3, PA, 'none', 0)) + p(`M0 ${y + 14}L10 ${y + 32}L0 ${y + 50}L-10 ${y + 32}Z`, b) + p(`M0 ${y + 20}L6 ${y + 32}L0 ${y + 44}L-6 ${y + 32}Z`, OC, K, 0.7) + c(0, y + 32, 2, PA); });
  const top = p('M-30 -240H30L21 -226H-21Z', a) + p('M-33 -246H33V-240H-33Z', OC) + many(5, k => c(-24 + k * 12, -253, 4.6, k % 2 ? OC : PA) + c(-24 + k * 12, -253, 1.7, a, K, 0.5)) + many(5, k => { const g = (k - 2) * 17; return `<g transform="translate(${(k - 2) * 7} -256) rotate(${g})">${p('M0 0V-30')}<g class="fl" style="--d:${k * 0.11}s">${p('M.5 -30Q8 -28 15 -25Q8 -21 .5 -20Z', k % 2 ? b : a)}</g></g>`; });
  const foot = r(-24, -38, 48, 12, a) + r(-29, -26, 58, 12, OC) + many(7, k => p(`M${-24 + k * 8} -26V-14`, 'none', K, 0.6)) + p('M-62 -20H-29M29 -20H62', 'none', K, 5) + p('M-62 -20H-29M29 -20H62', 'none', OC, 3) + p('M-20 -14L-23 0M20 -14L23 0', 'none', K, 4);
  return ribbons + foot + shaft + top;
}
function houses(): string {
  let x = -10, s = ''; [[74, 150], [58, 118], [86, 172], [66, 134], [78, 158], [60, 126]].forEach(([w, t], i) => {
    const y = 560 - t!; s += r(x, y, w!, t!, '#e6d3aa', K, 0.8) + p(`M${x - 3} ${y}H${x + w! + 3}`, 'none', K, 2) + many(Math.floor(t! / 9), k => p(`M${x + w! - 12} ${y + 8 + k * 9}H${x + w! - 1}`, 'none', K, 0.35));
    for (let a = 0; a < 2; a++) for (let b = 0; b < Math.floor((t! - 30) / 44); b++) { const wx = x + 11 + a * (w! / 2 - 5), wy = y + 14 + b * 44; s += p(`M${wx} ${wy + 24}V${wy + 7}Q${wx + 7} ${wy - 3} ${wx + 14} ${wy + 7}V${wy + 24}Z`, i % 2 ? IN : GR, K, 0.8) + p(`M${wx - 3} ${wy + 25}H${wx + 17}`, 'none', K, 1.4); } x += w!;
  }); return s;
}
export function scene(box: HTMLElement, win: boolean) {
  const tp = document.createElement('template');
  tp.innerHTML = `<svg class="fill" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 760" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${r(-200, -200, 800, 1200, '#efe0bd', 'none', 0)}${many(34, i => p(`M-20 ${230 + i * 8.5}H410`, 'none', IN, 0.25 + i * 0.012))}${houses()}
    ${r(-20, 560, 430, 220, '#dcc391', K, 1)}${many(9, i => p(`M-20 ${574 + i * i * 2.4 + i * 4}H410`, 'none', K, 0.5))}${many(15, i => p(`M${195 + (i - 7) * 26} 560L${195 + (i - 7) * 74} 780`, 'none', K, 0.4))}
    ${([[82, 612, 0.84, IN, WI], [308, 612, 0.84, GR, OC], [195, 668, 1.12, WI, IN]] as const).map(([x, y, k, a, b], i) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="2" rx="58" ry="7" fill="${K}" opacity=".22"/><g class="cd c${i}">${candle(a, b, i)}</g></g>`).join('')}</svg>`;
  box.append(tp.content.firstElementChild!); if (!win) sfx.knock();
}
