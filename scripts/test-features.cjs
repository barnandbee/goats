const { chromium } = require('playwright');
// Checks individual features that the playtest bot can't judge on its own.
// Run against the production build: npm run build && npx vite preview --port 4173, then: node scripts/test-features.cjs
const URL = process.env.GAME_URL || 'http://localhost:4173/goats/';
const results = [];
const check = (label, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  (' + detail + ')' : ''}`); };

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('GHM_AUTOSAVE')));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.fill('input[placeholder="Enter name..."]', 'Feature Test');
  await p.locator('form h3').first().click(); await p.locator('form .md\\:grid-cols-5 > div').first().click();
  await p.click('button[type=submit]');
  for (let i = 0; i < 3; i++) await p.locator('button:has-text("Vanguard")').first().click();
  await p.click('button:has-text("Lock In Formation")');
  await p.locator('.fixed .cursor-pointer').first().click(); await p.click('button:has-text("Confirm Captain")');
  await p.waitForTimeout(700);

  // Rival teams never share a name with each other or with the player's club
  for (const herd of [0, 2]) {
    const page = await b.newPage(); page.on('pageerror', e => errs.push(e.message));
    await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload();
    await page.fill('input[placeholder="Enter name..."]', 'Names'); await page.locator('form h3').first().click();
    await page.locator('form .md\\:grid-cols-5 > div').nth(herd).click(); await page.click('button[type=submit]');
    await page.waitForTimeout(700);
    const names = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('GHM_AUTOSAVE')).leagueTables).flat().map(t => t.name));
    check(`New game (starting club ${herd + 1}): all ${names.length} team names unique`, new Set(names).size === names.length);
    await page.close();
  }

  // Dice of Destiny: force a double 1 and check the target goat gets +1 to every attribute
  await p.click('aside button:has-text("Manager Profile")');
  await p.locator('main button', { hasText: /roll dice/i }).click();
  const sel = p.locator('.fixed select');
  const goatName = (await sel.locator('option').nth(1).innerText()).split(' (')[0];
  await sel.selectOption({ index: 1 });
  const before = (await save()).goats.find(g => g.name === goatName).attributes;
  await p.evaluate(() => { window.__random = Math.random; Math.random = () => 0.1; });
  await p.locator('.fixed button', { hasText: 'Roll Dice' }).click();
  await p.waitForTimeout(5600);
  await p.evaluate(() => { Math.random = window.__random; });
  await p.waitForTimeout(700);
  const s = await save();
  const after = s.goats.find(g => g.name === goatName).attributes;
  check('Dice double 1 gives the goat +1 to all attributes', Object.keys(before).every(k => after[k] === before[k] + 1));
  check('Dice result is reported in the news', s.news[0].message.includes('SUCCESS') && s.news[0].message.includes(goatName), s.news[0].message);

  // New rules: difficulty is fixed at career start, training plans stick, quick sales pay 60%, potential is only an estimate
  const page = await b.newPage(); page.on('pageerror', e => errs.push(e.message));
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('GHM_AUTOSAVE')));
  await page.goto(URL); await page.fill('input[placeholder="Enter name..."]', 'Rules'); await page.locator('form h3').first().click();
  await page.click('[data-difficulty] button:has-text("Long Haul")');
  await page.locator('form .md\\:grid-cols-5 > div').nth(4).click(); await page.click('button[type=submit]');
  for (let i = 0; i < 3; i++) await page.locator('button:has-text("Vanguard")').first().click();
  await page.click('button:has-text("Lock In Formation")');
  await page.locator('.fixed .cursor-pointer').first().click(); await page.click('button:has-text("Confirm Captain")');
  await page.waitForTimeout(700);
  let r = await read();
  check('Chosen difficulty is saved', r.difficulty === 'long');
  const kids = r.goats.filter(g => g.youth);
  check('Career starts with 2-3 cheap youngsters', kids.length >= 2 && kids.length <= 3 && kids.every(k => k.value < 30000), kids.map(k => `$${k.value}`).join(', '));
  await page.click('aside button:has-text("Pastures")');
  await page.selectOption('main tbody tr:first-child select >> nth=0', 'sprintPaddock');
  await page.selectOption('main tbody tr:first-child select >> nth=1', 'intense');
  await page.waitForTimeout(700); r = await read();
  check('Training focus and intensity are kept', r.goats[0].trainingFocus === 'sprintPaddock' && r.goats[0].trainingIntensity === 'intense');
  await page.click('aside button:has-text("My Herd")');
  const soldName = (await page.locator('main tbody tr:first-child td:first-child button').textContent()).trim();
  const sold = r.goats.find(g => soldName.startsWith(g.name));
  await page.click('main tbody tr:first-child button:has-text("Sell $")');
  await page.waitForTimeout(700);
  const paid = (await read()).money - r.money;
  check('Selling straight away pays 60% of value', paid === Math.round(sold.value * 0.6), `$${sold.value} goat sold for $${paid}`);
  await page.locator('main tbody button:has-text("Lil\'")').first().click();
  check('Goat profile shows a potential estimate', await page.locator('.fixed:has-text("Potential (estimate)")').count() > 0);
  await page.close();

  // Team rename (unlocks after 100 matches): refuses an existing team's name, accepts a new one
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE')); s.record.totalMatches = 100; localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
  p.on('dialog', d => d.accept());
  await p.locator('aside button:has-text("Load")').dispatchEvent('click');
  await p.click('aside button:has-text("Manager Profile")');
  const rival = (await save()).leagueTables[1].find(t => t.name !== 'Elderflower Meadows').name;
  const rename = async (name) => {
    await p.locator('main button', { hasText: /^Rename$/ }).last().click();
    await p.locator('main input[type=text]').fill(name);
    await p.locator('main button', { hasText: 'Save' }).click();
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
  await p.locator('aside button:has-text("Load")').dispatchEvent('click');
  await p.waitForTimeout(700);
  let w = await save();
  check("World Cup win unlocks Top O' The World", w.record.managerAwards["Top O' The World"] === 1 && w.news.some(n => n.message.includes("Top O' The World Award unlocked")));
  await p.click('aside button:has-text("Manager Profile")');
  check("Award shown on Manager Profile with its icon", await p.locator('main div', { hasText: /^🌍Top O' The World$/ }).count() > 0);
  await p.click('aside button:has-text("About")');
  check("Award listed on the About screen", (await p.locator('main').innerText()).includes("Top O' The World"));
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE')); s.trophyCabinet.push({ season: 9, name: 'World Cup Winner', icon: '🌍' }); localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
  await p.locator('aside button:has-text("Load")').dispatchEvent('click');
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
  await p.locator('aside button:has-text("Load")').dispatchEvent('click');
  await p.click('header button');
  for (let i = 0; i < 3; i++) { await p.locator('.fixed h3:text("Your Roster") + div > div').nth(i).click(); await p.locator('.fixed button.border-dashed').first().click(); }
  await p.click('button:has-text("Start Match")');
  await p.click('.fixed button:has-text("Continue")');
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
