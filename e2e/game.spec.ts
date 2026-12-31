import { expect, test, type Page } from '@playwright/test';
const shot = (p: Page, n: string) => p.screenshot({ path: `shots/${n}.png` });
const IT = { ask: 'Chiedi', cards: 'Carte', options: 'Opzioni', rules: 'Regole', credits: 'Crediti', start: 'Gioca', done: 'Fine', cont: /Continua/, talk: /Si parla/ }, EN = { ask: 'Ask', cards: 'Cards', options: 'Options', rules: 'How to play', credits: 'Credits', start: 'New match', done: 'Done', cont: /Continue/, talk: /Table talk/ };
const state = (p: Page) => p.evaluate(() => { const g = (window as any).mariglia.game; return { phase: g.s.phase, hand: g.s.hands[0].length, result: !!g.result, points: g.s.points }; });
const lesson = async (p: Page, which = 'mariglia') => { await p.getByRole('button', { name: /Play a guided hand/ }).click(); await p.locator(`[data-game=${which}]`).click(); };
const seen = new Set<string>();
const once = async (p: Page, n: string) => { if (seen.has(n)) return; seen.add(n); await p.waitForTimeout(420); await shot(p, n); };
/** Does whatever the game asks, by tapping, the way a person would. Stops at the score card. */
async function playHand(p: Page, name: string, talk = true) {
  let played = 0, said = 0;
  for (let i = 0; i < 4000; i++) {
    if (await p.locator('.sheet.points').count()) return { played, said };
    if (await p.locator('.go-on:not([disabled])').count()) { await once(p, `${name}-ending`); await p.locator('.go-on').click(); continue; }
    if (await p.locator('[data-face]').count()) { await once(p, `${name}-face`); await p.locator('[data-face="1"]').click(); continue; }
    if (await p.locator('.reveal').count()) await once(p, `${name}-reveal`);
    if (await p.locator('.plus').count() && !seen.has(`${name}-won`)) { seen.add(`${name}-won`); await shot(p, `${name}-won`); }
    if (await p.locator('.notice').count() && !seen.has(`${name}-notice`)) { seen.add(`${name}-notice`); await p.waitForTimeout(200); await shot(p, `${name}-notice`); }
    if (await p.locator('[data-ans]').count()) { await once(p, `${name}-answer`); await p.locator('[data-ans]').first().click(); continue; }
    if (talk && played % 3 === 1 && await p.locator('[data-act=talk]').count() && said < 6) { await p.locator('[data-act=talk]').click({ timeout: 1500 }).catch(() => {}); if (await p.locator('.chip').count()) { const c = p.locator('.chip'); await once(p, `${name}-talk`); await c.nth(said % await c.count()).click(); said++; } continue; }
    const n = await p.locator('.card.mine').count(), ok = p.locator('.card.mine:not(.no)');
    if (n && await p.locator('.what.on').count()) {
      for (const b of await p.locator('.card.mine').evaluateAll(l => l.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.bottom, r.width]; }))) { const v = p.viewportSize()!; expect(b[0]).toBeGreaterThanOrEqual(0); expect(b[1]).toBeLessThanOrEqual(v.width + 0.5); expect(b[2]).toBeLessThanOrEqual(v.height + 0.5); expect(b[3]).toBeGreaterThan(44); }
      if (await p.locator('.card.mine.no').count() && !seen.has(`${name}-why`)) { await p.locator('.card.mine.no').first().click(); await expect(p.locator('.what.bad')).toBeVisible(); await once(p, `${name}-why`); }
      if (n === 6) await once(p, `${name}-mid`);
      await ok.nth(i % await ok.count()).click({ timeout: 1500 }).catch(() => {}); const play = p.locator('[data-act=play]'); if (await play.count()) { await play.click({ timeout: 1500 }).then(() => played++, () => {}); }
    }
    await p.waitForTimeout(70);
  }
  throw new Error('the hand never ended');
}
for (const [name, width, height, locale] of [['iphone', 393, 852, 'en-US'], ['safari', 390, 664, 'it-IT'], ['small', 360, 600, 'en-US'], ['small-it', 360, 600, 'it-IT']] as const) test(`a whole match on ${name}`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width, height }, locale, deviceScaleFactor: 2, hasTouch: true, baseURL: 'http://127.0.0.1:4173' }), p = await ctx.newPage(), T = locale === 'it-IT' ? IT : EN, errors: string[] = [];
  p.on('pageerror', e => errors.push(String(e))); p.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  await p.goto('/#test'); await p.waitForTimeout(500); await shot(p, `${name}-home`); expect(await p.evaluate(() => { const e = document.querySelector('.home')!; return e.scrollHeight - e.clientHeight; })).toBeLessThanOrEqual(1);
  for (const s of [T.cards, T.options, T.rules, T.credits]) { await p.locator('.pole').getByText(s, { exact: true }).click(); await p.waitForTimeout(350); await shot(p, `${name}-page-${s.replace(/ /g, '')}`); expect(await p.evaluate(() => document.querySelector('.sheet')!.scrollWidth <= innerWidth)).toBe(true); if (s === T.options) await p.getByRole('switch').nth(1).click(); await p.getByRole('button', { name: T.done, exact: true }).click(); }
  await p.getByRole('button', { name: T.start, exact: true }).click(); let hands = 0;
  for (; hands < 40; hands++) {
    const r = await playHand(p, name); const s = await state(p); if (s.points[0] + s.points[1]) { expect(r.played).toBe(10); expect(s.points[0] + s.points[1]).toBe(70); } await p.waitForTimeout(200); await once(p, `${name}-score`);
    if (s.phase === 'matchOver') break; await p.locator('[data-next]').click();
    if (hands === 0) { // closed in the middle of a hand, it carries on where it was
      await p.waitForSelector('.what.on, [data-ans], .sheet.points', { timeout: 60_000 }); const at = await p.evaluate(() => localStorage.getItem('mariglia:game')); await p.reload(); await p.getByRole('button', { name: T.cont }).click(); await p.waitForSelector('.what.on, [data-ans], .sheet.points'); expect(await p.evaluate(() => localStorage.getItem('mariglia:game'))).toBe(at);
    }
    if (hands === 1 && height > 800) await p.evaluate(() => { const g = (window as any).mariglia.game; g.s.games = [1, 1]; });
    if (hands >= 1) await p.evaluate(() => { const g = (window as any).mariglia.game; if (g.s.phase === 'play') { g.s.games = [1, 1]; g.s.totals = [Math.max(28, g.s.totals[0]), Math.max(28, g.s.totals[1])]; } }); // hurries the match along
  }
  expect(hands).toBeLessThan(40); await expect(p.locator('.sheet.points')).toBeVisible(); expect(errors).toEqual([]); await ctx.close();
});
test('the guided hand, from the question to the score', async ({ page: p }) => {
  await p.goto('/#test'); await lesson(p); await p.waitForSelector('[data-act=talk]', { timeout: 30_000 }); await expect(p.locator('.coach')).toContainText('Tap Talk'); await once(p, 'guide-1');
  await p.locator('[data-act=talk]').click(); await p.locator('[data-say=ask-have-c7]').click(); await expect(p.locator('.bubble')).toContainText('Yes, I do', { timeout: 6000 }); await expect(p.locator('.coach')).toContainText('She has it', { timeout: 6000 }); await expect(p.locator('.card.good')).toHaveAttribute('data-card', 'c3'); await once(p, 'guide-2');
  await p.locator('[data-act=said]').click(); await expect(p.locator('.tray')).toContainText('Has the 7 of hearts'); await once(p, 'guide-said'); await p.getByRole('button', { name: 'Close' }).click();
  await p.locator('.card.good').click(); await p.locator('.card.good, .card.pick').first().click(); await p.waitForSelector('.plus', { timeout: 20_000 }); expect((await state(p)).points[0]).toBeGreaterThanOrEqual(10); await playHand(p, 'guide', false); await once(p, 'guide-score');
});
test('hold a card to see it large, without playing it', async ({ page: p }) => {
  await p.goto('/#test'); await p.evaluate(() => { (window as any).mariglia.set.fast = true; }); await lesson(p); await p.waitForSelector('.what.on', { timeout: 30_000 }); await p.waitForTimeout(500);
  const b = (await p.locator('[data-card=bK]').boundingBox())!; await p.mouse.move(b.x + 30, b.y + 40); await p.mouse.down(); await p.waitForTimeout(600); await expect(p.locator('.zoom')).toContainText('King of clubs'); await p.mouse.up(); await p.waitForTimeout(100); await expect(p.locator('.zoom')).toBeVisible(); await once(p, 'zoom'); await p.waitForTimeout(300); await p.locator('.zoom').click(); await expect(p.locator('.zoom')).toHaveCount(0); expect((await state(p)).hand).toBe(10); await expect(p.locator('.card.pick')).toHaveCount(0);
});
test('face-up dealing, no talk, and every deck and table', async ({ page: p }) => {
  await p.goto('/#test'); await p.evaluate(() => { const m = (window as any).mariglia; m.set.fast = true; m.set.rules.faceUp = true; m.set.rules.hide7 = true; m.apply(); });
  for (let i = 0; i < 12 && !seen.has('faceup-face'); i++) { await p.evaluate(() => (window as any).mariglia.home()); await p.getByRole('button', { name: 'New match' }).click(); if (await p.getByRole('button', { name: 'Start again' }).count()) await p.getByRole('button', { name: 'Start again' }).click(); if (await p.evaluate(() => (window as any).mariglia.game.s.dealer) !== 0) continue; await playHand(p, 'faceup'); await once(p, 'faceup-score'); }
  expect(seen.has('faceup-reveal')).toBe(true);
  await p.evaluate(() => { const m = (window as any).mariglia; m.set.rules.faceUp = false; m.set.talk = false; m.apply(); m.game = null; m.home(); }); await p.getByRole('button', { name: 'New match' }).click(); await p.waitForSelector('.what.on, .sheet.points', { timeout: 40_000 }); await expect(p.locator('[data-act=talk], [data-act=said]')).toHaveCount(0); expect(await p.evaluate(() => (window as any).mariglia.game.s.said.length)).toBe(0);
  for (const [d, t] of [['sarde1810', 'orbace'], ['napoletane1875', 'pelosa'], ['genovesi', 'saccargia'], ['sarde', 'granito'], ['napoletane', 'sughero']]) { await p.evaluate(([a, b]) => { const m = (window as any).mariglia; m.set.deck = a; m.set.table = b; m.apply(); m.table(false); }, [d, t]); await p.waitForTimeout(700); await shot(p, `deck-${d}`); expect(await p.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('.fc img')].every(i => i.naturalWidth > 0))).toBe(true); }
});
test('works offline', async ({ page: p, context }) => {
  await p.goto('/'); await p.evaluate(async () => { await navigator.serviceWorker.ready; }); await p.waitForTimeout(500); await context.setOffline(true); await p.reload(); await p.getByRole('button', { name: 'New match' }).click(); await p.waitForSelector('.what.on, [data-ans], .sheet.points', { timeout: 60_000 });
  expect(await p.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('.fc img')].filter(i => i.naturalWidth > 0).length)).toBe(40);
});
test('after the review: a finished match waits to be seen, presets, stale talk, and screen readers', async ({ page: p }) => {
  await p.goto('/#test'); await p.evaluate(() => { const m = (window as any).mariglia; m.set.fast = true; m.apply(); });
  // presets keep the talk options in step
  await p.getByRole('button', { name: 'Options' }).click(); await p.getByRole('switch', { name: /Table talk/ }).click(); await expect(p.locator('.mute')).toHaveCount(1); await p.getByRole('button', { name: 'Usual rules' }).click(); await expect(p.locator('.mute')).toHaveCount(0); await p.getByRole('button', { name: 'Maniglia', exact: true }).click(); await expect(p.locator('.mute')).toHaveCount(1); await p.getByRole('button', { name: 'Usual rules' }).click();
  await p.keyboard.press('Escape'); await expect(p.locator('.sheet')).toHaveCount(0);
  await p.evaluate(() => { const m = (window as any).mariglia; m.set.deck = 'genovesi1875'; m.apply(); }); await lesson(p); await p.waitForSelector('.what.on', { timeout: 30_000 });
  expect(await p.evaluate(() => getComputedStyle(document.querySelector('.card.up .tab')!).display)).toBe('none'); // no corner letters unless asked for
  // face-down cards say nothing
  expect(await p.evaluate(() => [...document.querySelectorAll('.card')].filter(e => !e.classList.contains('up') && e.getAttribute('aria-hidden') !== 'true').length)).toBe(0);
  // playing with the Talk tray open closes it
  await p.locator('[data-act=talk]').click(); await expect(p.locator('.tray')).toBeVisible(); await p.evaluate(() => { const c = document.querySelector<HTMLElement>('[data-card=c3]')!; c.click(); c.click(); }); await p.waitForTimeout(200); await expect(p.locator('.tray.talk')).toHaveCount(0);
  // left at the very end, the match is still there to be seen, until its score card has been closed
  await p.evaluate(() => { const m = (window as any).mariglia, s = m.game.s; m.home(); s.phase = 'matchOver'; s.gameWinner = 0; s.games = [2, 0]; s.totals = [37, 9]; m.game.result = { score: null }; m.game.opening = false; m.home(); });
  await p.getByRole('button', { name: /Continue/ }).click(); await expect(p.locator('.sheet.points')).toBeVisible(); await p.getByRole('button', { name: 'Menu', exact: true }).click(); await expect(p.getByRole('button', { name: /Continue/ })).toHaveCount(0);
});
test('winning', async ({ page: p }) => {
  await p.goto('/#test'); await p.evaluate(() => { const m = (window as any).mariglia; m.set.fast = true; }); await lesson(p); await p.waitForSelector('.what.on', { timeout: 30_000 });
  await p.evaluate(() => { const m = (window as any).mariglia, s = m.game.s; m.home(); s.phase = 'matchOver'; s.gameWinner = 0; s.games = [2, 1]; s.totals = [37, 9]; m.table(false); }); await p.waitForSelector('.ending'); await p.waitForTimeout(1350); await shot(p, 'win'); await p.waitForSelector('.go-on:not([disabled])'); await p.locator('.go-on').click(); await expect(p.locator('.sheet.points')).toContainText('You two win the match'); await shot(p, 'win-score');
});
test('the Maniglia lesson brings its own cards and rules, and gives yours back', async ({ page: p }) => {
  await p.goto('/#test'); await p.evaluate(() => { const m = (window as any).mariglia; m.set.fast = true; m.set.deck = 'sarde1810'; m.apply(); }); await p.getByRole('button', { name: /Play a guided hand/ }).click(); await p.waitForTimeout(400); await shot(p, 'choose'); expect(await p.evaluate(() => { const n = document.querySelector('.note')!; return n.scrollWidth <= n.clientWidth; })).toBe(true);
  await p.locator('[data-game=maniglia]').click(); await p.waitForSelector('.what.on', { timeout: 30_000 }); await expect(p.locator('.coach')).toContainText('nobody talks'); await expect(p.locator('[data-act=talk], [data-act=said]')).toHaveCount(0); expect(await p.locator('.card.up img').first().getAttribute('src')).toContain('napoletane1875'); await once(p, 'maniglia-1');
  await playHand(p, 'maniglia'); await p.locator('[data-next]').click(); await p.waitForTimeout(500); expect(await p.evaluate(() => { const g = (window as any).mariglia.game; return [g.s.talk, g.s.rules.match, g.s.rules.turned]; })).toEqual([false, '35', 'six']); expect(await p.locator('.card img').first().getAttribute('src')).toContain('napoletane1875');
  await p.getByRole('button', { name: 'Back to menu' }).click(); expect(await p.evaluate(() => (window as any).mariglia.set.deck)).toBe('sarde1810'); expect(await p.locator('.crown img').first().getAttribute('src')).toContain('sarde1810');
  await p.getByRole('button', { name: 'Guided hand', exact: true }).click(); await p.locator('[data-game=mariglia]').click(); await p.getByRole('button', { name: 'Start again' }).click(); await p.waitForSelector('[data-act=talk]', { timeout: 30_000 }); expect(await p.locator('.card.up img').first().getAttribute('src')).toContain('genovesi1875');
});
