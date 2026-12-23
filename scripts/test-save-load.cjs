const { chromium } = require('playwright');
// Run against the production build: npm run build && npx vite preview --port 4173, then: node scripts/test-save-load.cjs
const URL = process.env.GAME_URL || 'http://localhost:4173/goats/';
const results = [];
const check = (label, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  (' + detail + ')' : ''}`); };

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  let dialogAnswer = true; p.on('dialog', d => dialogAnswer ? d.accept() : d.dismiss());
  const header = async () => (await p.locator('header').innerText()).replace(/\s*\n+\s*/g, ' | ');
  const row = (key) => p.locator(`[data-save-slot="${key}"]`);
  const AUTO = 'GHM_AUTOSAVE', MANUAL = 'GHM_SAVE';
  const clearModals = async () => {
    for (let i = 0; i < 5; i++) {
      if (await p.locator('text=Tactics Board').count()) break; // a match is waiting; offers stay behind it until it is played
      if (await p.locator('button:has-text("Decline")').count()) { await p.click('button:has-text("Decline")'); continue; }
      if (await p.locator('button:has-text("Acknowledge")').count()) { await p.click('button:has-text("Acknowledge")'); continue; }
      break;
    }
  };
  const advance = async (n) => { for (let i = 0; i < n; i++) { if (!await p.locator('header button:has-text("Advance Day")').count()) break; await p.click('header button'); await clearModals(); } };
  const reloadToStart = async () => { await p.reload(); await p.waitForSelector('text=Begin Career'); };

  await p.goto(URL);
  check('Fresh start shows no saves', await row(AUTO).count() === 0 && await row(MANUAL).count() === 0);

  // New game, setup, play 4 days without pressing Save
  await p.fill('input[placeholder="Enter name..."]', 'Tester');
  await p.locator('form h3').first().click();
  await p.locator('form .md\\:grid-cols-5 > div').first().click();
  await p.click('button[type=submit]');
  for (let i = 0; i < 3; i++) await p.locator('button:has-text("Vanguard")').first().click();
  await p.click('button:has-text("Lock In Formation")');
  await p.locator('.fixed .cursor-pointer').first().click();
  await p.click('button:has-text("Confirm Captain")');
  await advance(4);
  check('Sidebar logo says GHM2027', (await p.locator('aside').innerText()).includes('GHM2027'));
  await p.click('aside button:has-text("My Herd")');
  const fri = { header: await header(), herd: await p.locator('main').innerText() };
  await p.waitForTimeout(800);

  await reloadToStart();
  check('Autosave offered after reload without pressing Save', (await row(AUTO).innerText()).includes('Fri Mar 05 2027'));
  check('No manual save offered yet', await row(MANUAL).count() === 0);
  await row(AUTO).locator('button').click();
  await p.waitForSelector('header');
  await p.click('aside button:has-text("My Herd")');
  check('Continue restores header exactly', await header() === fri.header, await header());
  check('Continue restores herd exactly', await p.locator('main').innerText() === fri.herd);
  check('Setup modals not shown again', await p.locator('text=Tactical Setup').count() + await p.locator('text=Confirm Captain').count() === 0);

  // Manual save on Friday, then play on and reload straight away (tests the save on page close)
  await p.click('aside button:has-text("Save")');
  check('Manual save notification', await p.locator('text=Saved!').count() > 0);
  await advance(1);
  check('Saturday league match triggers on loaded game', (await header()).includes('Sat Mar 06 2027') && (await header()).includes('Match Pending'));
  await reloadToStart();
  check('Autosave caught progress made just before reload', (await row(AUTO).innerText()).includes('Sat Mar 06 2027'));
  check('Manual save still at Friday', (await row(MANUAL).innerText()).includes('Fri Mar 05 2027'));

  await row(MANUAL).locator('button').click();
  check('Load from start screen gives manual save', (await header()).includes('Fri Mar 05 2027'));
  await p.waitForTimeout(800);
  await reloadToStart();
  check('Autosave now follows the loaded game', (await row(AUTO).innerText()).includes('Fri Mar 05 2027'));
  await row(AUTO).locator('button').click();
  await advance(1);
  await p.waitForTimeout(800);
  await reloadToStart();
  await row(AUTO).locator('button').click();
  check('Pending match restored from autosave', (await header()).includes('Match Pending'));

  dialogAnswer = false; await p.locator('aside button:has-text("New")').dispatchEvent('click');
  check('Cancelling New Game keeps the game', await p.locator('header').count() > 0);
  dialogAnswer = true; await p.locator('aside button:has-text("Load")').dispatchEvent('click');
  check('In-game Load gives manual save', (await header()).includes('Fri Mar 05 2027'));

  // Save from an older version: missing sections, Wednesday Champions Bleat date
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_SAVE'));
    delete s.worldCup; delete s.nationalCup; delete s.assistantHerders; delete s.farm.inventory; delete s.league.hasRolledDiceThisSeason;
    s.championsBleat.nextMatchDate = '2027-03-10T12:00:00.000Z'; localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
  await p.locator('aside button:has-text("Load")').dispatchEvent('click');
  for (const scr of ['Competitions', 'Pastures', 'Manager Profile', 'Dashboard']) await p.click(`aside button:has-text("${scr}")`);
  await advance(1);
  check('Old-format save loads and plays', (await header()).includes('Sat Mar 06 2027'));

  // Career from before the economy rework: keeps squad, money and trophies, moves to the new rules
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE'));
    delete s.rulesVersion; delete s.difficulty; s.difficultyMultiplier = 1.8; s.money = 123456; s.trophyCabinet = [{ season: 1, name: 'Tin Pail', icon: '🏆' }];
    s.goats.forEach(g => { ['trainingIntensity', 'scoutKnowledge', 'potentialBias', 'weekGains', 'lastWeekGains', 'recovering', 'youth'].forEach(k => delete g[k]); });
    Object.assign(s.goats[s.goats.length - 1], { quality: 'wonderkid', value: 137280, age: 1 });
    Object.values(s.leagueTables).flat().forEach(t => { t.quality = 100; }); s.competition = null;
    localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
  await p.locator('aside button:has-text("Load")').dispatchEvent('click');
  await p.waitForTimeout(800);
  const conv = await p.evaluate(() => ({ before: JSON.parse(localStorage.getItem('GHM_SAVE')), after: JSON.parse(localStorage.getItem('GHM_AUTOSAVE')) }));
  const kid = conv.after.goats[conv.after.goats.length - 1];
  check('Old career keeps goats, stats, money and trophies', conv.after.money === 123456 && conv.after.trophyCabinet.length === 1 && conv.after.goats.length === conv.before.goats.length && conv.after.goats.every((g, i) => JSON.stringify(g.attributes) === JSON.stringify(conv.before.goats[i].attributes)));
  check('Old career moves to the new rules', conv.after.rulesVersion === 2 && conv.after.difficulty === 'steady' && !('difficultyMultiplier' in conv.after) && conv.after.leagueTables[5].every(t => t.quality < 30));
  check('Old wonder kid is revalued as a youngster', kid.value < 30000 && kid.quality !== 'wonderkid' && kid.youth === true, `$${kid.value}`);
  for (const scr of ['My Herd', 'Pastures', 'Goat Market', 'Manager Profile', 'Dashboard']) await p.click(`aside button:has-text("${scr}")`);
  await advance(3);
  check('Old career plays on after converting', await p.locator('header').count() > 0);

  // Save with duplicate team names (older versions could create these): loading must make them unique
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE')); const lvl = s.farm.leagueLevel;
    s.leagueTables[lvl][3].name = s.leagueTables[lvl][4].name; s.leagueTables[lvl === 1 ? 2 : 1][0].name = s.farm.name;
    localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
  await p.locator('aside button:has-text("Load")').dispatchEvent('click');
  await p.waitForTimeout(800);
  const names = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE')); return { all: Object.values(s.leagueTables).flat().map(t => t.name), farm: s.farm.name, own: s.leagueTables[s.farm.leagueLevel].filter(t => t.name === s.farm.name).length }; });
  check('Duplicate team names made unique on load', new Set(names.all).size === names.all.length && names.own === 1);

  await p.evaluate(() => localStorage.setItem('GHM_SAVE', '{not json'));
  await p.locator('aside button:has-text("Load")').dispatchEvent('click');
  check('Corrupt manual save shows error', await p.locator('text=could not be read').count() > 0);
  await p.evaluate(() => localStorage.removeItem('GHM_SAVE'));
  await p.locator('aside button:has-text("Load")').dispatchEvent('click');
  check('Missing manual save shows message', await p.locator('text=No saved game found').count() > 0);

  const p2 = await b.newPage(); p2.on('pageerror', e => errs.push(e.message));
  await p2.goto(URL); await p2.evaluate(() => localStorage.setItem('GHM_AUTOSAVE', '{not json')); await p2.reload();
  check('Corrupt autosave and no manual save: plain start screen', await p2.locator('text=Begin Career').count() > 0 && await p2.locator('[data-save-slot]').count() === 0);

  check('No page errors', errs.length === 0, errs.join('; '));
  console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
  await b.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();
