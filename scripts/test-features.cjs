const { chromium } = require('playwright');
const { read, settle, beginCareer, setUpTeam, go, gameButton } = require('./helpers.cjs');
// Checks individual features that the playtest bot can't judge on its own.
// Run against the production build: npm run build && npx vite preview --port 4173, then: node scripts/test-features.cjs
const URL = process.env.GAME_URL || 'http://localhost:4173/goats/';
const results = [];
const check = (label, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  (' + detail + ')' : ''}`); };

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const save = () => read(p);
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await beginCareer(p, { name: 'Feature Test' }); await setUpTeam(p);
  await p.waitForTimeout(700);

  // Rival teams never share a name with each other or with the player's club
  for (const herd of [0, 2]) {
    const page = await b.newPage(); page.on('pageerror', e => errs.push(e.message));
    await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload();
    await beginCareer(page, { name: 'Names', club: herd });
    await page.waitForTimeout(700);
    const names = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('GHM_AUTOSAVE')).leagueTables).flat().map(t => t.name));
    check(`New game (starting club ${herd + 1}): all ${names.length} team names unique`, new Set(names).size === names.length);
    await page.close();
  }

  // Dice of Destiny: force a double 1 and check the target goat gets +1 to every attribute
  await go(p, 'club', 'manager');
  await p.click('[data-dice]');
  const sel = p.locator('[data-modal="dice"] select');
  const goatName = (await sel.locator('option').nth(1).innerText()).split(' (')[0];
  await sel.selectOption({ index: 1 });
  const before = (await save()).goats.find(g => g.name === goatName).attributes;
  await p.evaluate(() => { window.__random = Math.random; Math.random = () => 0.1; });
  await p.locator('[data-modal="dice"] button', { hasText: 'Roll dice' }).click();
  await p.waitForTimeout(5600);
  await p.evaluate(() => { Math.random = window.__random; });
  await p.waitForTimeout(700);
  const s = await save();
  const after = s.goats.find(g => g.name === goatName).attributes;
  check('Dice double 1 gives the goat +1 to all attributes', Object.keys(before).every(k => after[k] === before[k] + 1));
  check('Dice result is reported in the news', s.news[0].message.includes('SUCCESS') && s.news[0].message.includes(goatName), s.news[0].message);

  // New rules: difficulty is fixed at career start, training plans stick, quick sales pay 60%, potential is only an estimate
  const page = await b.newPage(); page.on('pageerror', e => errs.push(e.message));
  await page.goto(URL); await beginCareer(page, { name: 'Rules', club: 4, difficulty: 'Long Haul' }); await setUpTeam(page);
  await settle(page);
  let r = await read(page);
  check('Chosen difficulty is saved', r.difficulty === 'long');
  const kids = r.goats.filter(g => g.youth);
  check('Career starts with 2-3 cheap youngsters', kids.length >= 2 && kids.length <= 3 && kids.every(k => k.value < 30000), kids.map(k => `$${k.value}`).join(', '));
  await go(page, 'training');
  const card = page.locator('[data-train]').first(); const trained = await card.getAttribute('data-train');
  await card.locator('select').selectOption('sprintPaddock'); await card.locator('[data-option="intense"]').click();
  await settle(page); r = await read(page);
  check('Training focus and intensity are kept', r.goats.some(g => g.name === trained && g.trainingFocus === 'sprintPaddock' && g.trainingIntensity === 'intense'));
  await go(page, 'herd');
  await page.locator('[data-goat] button').first().click();
  const soldName = await page.locator('[data-goat-page]').getAttribute('data-goat-page');
  const sold = r.goats.find(g => g.name === soldName);
  await page.click('[data-sell]'); await settle(page);
  check('One tap on Sell does not sell the goat', (await read(page)).goats.length === r.goats.length);
  await page.click('[data-sell]'); await settle(page);
  const paid = (await read(page)).money - r.money;
  check('Selling straight away pays 60% of value', paid === Math.round(sold.value * 0.6), `$${sold.value} goat sold for $${paid}`);
  await page.locator('[data-goat^="Lil\'"] button').first().click();
  check('Goat page shows all nine match stats and a potential estimate', await page.locator('[data-stat-wheel] text').count() === 9 && /potential, still being scouted/.test(await page.locator('[data-goat-page]').innerText()));

  // Continue: plays on until something needs the player, and always stops for a match
  await page.click('[data-back]'); await go(page, 'home');
  let stops = 0; const start = new Date((await read(page)).date);
  while (stops < 12 && !await page.locator('[data-modal="match"]').count()) {
    if (await page.locator('[data-offer]').count()) { await page.locator('[data-offer]').first().click(); continue; }
    await page.click('[data-continue]'); stops++;
  }
  await settle(page); r = await read(page);
  check('Continue reaches the first match and stops there', r.competition?.stage === 'select' && new Date(r.date).getUTCDay() === 6 && new Date(r.date) - start <= 5 * 864e5, `${stops} taps`);
  await page.click('[data-modal="match"] [aria-label="Close"]');
  check('A waiting match can be reopened with Play match', await page.locator('[data-continue="match"]').count() === 1);
  await page.click('[data-continue]');
  check('Continue does not skip a waiting match', await page.locator('[data-modal="match"]').count() === 1 && (await read(page)).date === r.date);
  await page.close();

  // Team rename (unlocks after 100 matches): refuses an existing team's name, accepts a new one
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE')); s.record.totalMatches = 100; localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
  p.on('dialog', d => d.accept());
  await gameButton(p, 'load');
  await go(p, 'club', 'manager');
  const rival = (await save()).leagueTables[1].find(t => t.name !== 'Elderflower Meadows').name;
  const rename = async (name) => {
    await p.click('[data-rename="club"]');
    await p.fill('[data-rename-input="club"]', name);
    await p.locator('main button', { hasText: 'Save' }).first().click();
    await p.waitForTimeout(700);
  };
  await rename(rival);
  check('Renaming the club to a rival team\'s name is refused', (await save()).farm.name === 'Elderflower Meadows' && await p.locator('text=is already the name of another team').count() > 0);
  await rename('Test Valley Goats');
  const renamed = await save();
  check('Renaming to a new name works everywhere', renamed.farm.name === 'Test Valley Goats' && renamed.leagueTables[renamed.farm.leagueLevel].some(t => t.name === 'Test Valley Goats'));

  // Top O' The World: awarded for each Goat World Cup trophy (including wins in older saves)
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE')); delete s.record.managerAwards["Top O' The World"];
    s.trophyCabinet.push({ season: 5, name: 'World Cup Winner', icon: '🌍' }); localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
  await gameButton(p, 'load');
  await p.waitForTimeout(700);
  let w = await save();
  check("World Cup win unlocks Top O' The World", w.record.managerAwards["Top O' The World"] === 1 && w.news.some(n => n.message.includes("Top O' The World Award unlocked")));
  await go(p, 'club', 'awards');
  check("Award shown with its icon and description", /🌍[\s\S]*Top O' The World[\s\S]*Won the Goat World Cup/.test(await p.locator('[data-award="Top O\' The World"]').innerText()));
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE')); s.trophyCabinet.push({ season: 9, name: 'World Cup Winner', icon: '🌍' }); localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
  await gameButton(p, 'load');
  await p.waitForTimeout(700);
  w = await save();
  check("Second World Cup win counts it twice", w.record.managerAwards["Top O' The World"] === 2);

  // Play a World Cup final with very strong goats: match news (champions message, award) must be at the top of the feed
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE'));
    s.goats.forEach(g => Object.keys(g.attributes).forEach(k => g.attributes[k] = 500));
    s.trophyCabinet = s.trophyCabinet.filter(t => t.name !== 'World Cup Winner'); delete s.record.managerAwards["Top O' The World"];
    for (let i = 0; i < 20; i++) s.news.push({ message: `old news ${i}`, type: 'good' });
    const next = new Date(s.date); next.setUTCDate(next.getUTCDate() + 1); while ([3, 6].includes(next.getUTCDay())) next.setUTCDate(next.getUTCDate() + 1);
    s.date = new Date(next.getTime() - 864e5).toISOString();
    s.nationalCup.isActive = false; s.competition = null; s.rivalOffer = null; s.sponsorshipOffer = null; s.activeSponsor = 'Test';
    s.worldCup = { isActive: true, playerCountry: 'Wales Snowdonia', playerSquadIds: s.goats.slice(0, 4).map(g => g.id), stage: 'knockout', currentRound: 'Final', groups: null, bracket: [], nextMatchDate: next.toISOString(), nextOpponent: 'Brazil Pantanal' };
    localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
  await gameButton(p, 'load');
  await p.click('[data-continue]');
  for (let i = 0; i < 3; i++) await p.locator('[data-roster] [aria-pressed="false"]:not([disabled])').first().click();
  await p.click('[data-start]');
  await p.click('[data-modal="result"] button');
  await p.waitForTimeout(700);
  w = await save();
  const top = w.news.slice(0, 5).map(n => n.message);
  check('Winning the World Cup final gives the trophy and award', w.trophyCabinet.some(t => t.name === 'World Cup Winner') && w.record.managerAwards["Top O' The World"] === 1);
  check('Match news appears at the top of the feed', top.some(m => m.includes('GOAT WORLD CUP CHAMPIONS')) && top.some(m => m.includes("Top O' The World")) && !top.some(m => m.startsWith('old news')), top.join(' / '));

  check('No page errors', errs.length === 0, errs.join('; '));
  console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
  await b.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();
