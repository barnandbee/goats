const { chromium } = require('playwright');
const { read, beginCareer, setUpTeam, go, gameButton, playMatch } = require('./helpers.cjs');
// Run against the production build: npm run build && npx vite preview --port 4173, then: node scripts/test-save-load.cjs
const URL = process.env.GAME_URL || 'http://localhost:4173/goats/';
const results = [];
const check = (label, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  (' + detail + ')' : ''}`); };

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  let dialogAnswer = true; p.on('dialog', d => dialogAnswer ? d.accept() : d.dismiss());
  const today = async () => { await p.waitForTimeout(700); return (await read(p)).date.slice(0, 10); };
  const pending = () => p.locator('[data-continue="match"]').count();
  // Everything the player can see: header, home and herd
  const screens = async () => { let all = ''; for (const scr of ['home', 'herd', 'training', 'matches', 'club']) { await go(p, scr); all += await p.locator('header').innerText() + await p.locator('main').innerText(); } return all; };
  const row = (key) => p.locator(`[data-save-slot="${key}"]`);
  const AUTO = 'GHM_AUTOSAVE', MANUAL = 'GHM_SAVE';
  const clearOffers = async () => {
    for (let i = 0; i < 5; i++) {
      if (await p.locator('[data-modal="match"]').count()) break; // a match is waiting; offers stay behind it until it is played
      const decline = p.locator('[data-offer="decline"]'); const accept = p.locator('[data-offer="accept"]');
      if (await decline.count()) await decline.click(); else if (await accept.count()) await accept.click(); else break;
    }
  };
  const advance = async (n) => { for (let i = 0; i < n; i++) { if (await pending()) break; await clearOffers(); await go(p, 'herd', 'market'); await p.click('[data-next-day]'); await clearOffers(); } };
  const reloadToStart = async () => { await p.reload(); await p.waitForSelector('text=Begin career'); };

  await p.goto(URL);
  check('Fresh start shows no saves', await row(AUTO).count() === 0 && await row(MANUAL).count() === 0);

  // New game, setup, play 4 days without pressing Save
  await beginCareer(p); await setUpTeam(p);
  await advance(4);
  await go(p, 'club', 'game');
  check('About section says GHM2027', (await p.locator('main').innerText()).includes('GHM2027'));
  const fri = await screens();
  await p.waitForTimeout(800);

  await reloadToStart();
  check('Autosave offered after reload without pressing Save', (await row(AUTO).innerText()).includes('Fri 5 Mar 2027'));
  check('No manual save offered yet', await row(MANUAL).count() === 0);
  await row(AUTO).locator('button').click();
  await p.waitForSelector('header');
  check('Continue restores every screen exactly', await screens() === fri);
  check('Setup dialogs not shown again', await p.locator('[data-modal]').count() === 0);

  // Manual save on Friday, then play on and reload straight away (tests the save on page close)
  await gameButton(p, 'save');
  check('Manual save notification', await p.locator('text=Saved!').count() > 0);
  await advance(1);
  check('Saturday league match triggers on loaded game', await today() === '2027-03-06' && await pending() === 1);
  await reloadToStart();
  check('Autosave caught progress made just before reload', (await row(AUTO).innerText()).includes('Sat 6 Mar 2027'));
  check('Manual save still at Friday', (await row(MANUAL).innerText()).includes('Fri 5 Mar 2027'));

  await row(MANUAL).locator('button').click();
  check('Load from start screen gives manual save', await today() === '2027-03-05');
  await p.waitForTimeout(800);
  await reloadToStart();
  check('Autosave now follows the loaded game', (await row(AUTO).innerText()).includes('Fri 5 Mar 2027'));
  await row(AUTO).locator('button').click();
  await advance(1);
  await p.waitForTimeout(800);
  await reloadToStart();
  await row(AUTO).locator('button').click();
  check('Pending match restored from autosave', await pending() === 1);

  dialogAnswer = false; await gameButton(p, 'new');
  check('Cancelling New Game keeps the game', await p.locator('header').count() > 0);
  dialogAnswer = true; await gameButton(p, 'load');
  check('In-game Load gives manual save', await today() === '2027-03-05');

  // Save from an older version: missing sections, Wednesday Champions Bleat date
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_SAVE'));
    delete s.worldCup; delete s.nationalCup; delete s.assistantHerders; delete s.farm.inventory; delete s.league.hasRolledDiceThisSeason; delete s.finance; delete s.scouting; s.marketGoats.forEach(g => delete g.listing);
    s.championsBleat.nextMatchDate = '2027-03-10T12:00:00.000Z'; localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
  await gameButton(p, 'load');
  await screens(); await go(p, 'club', 'manager');
  await advance(1);
  check('Old-format save loads and plays', await today() === '2027-03-06');
  const older = await read(p); const purse = older.money;
  check('A save from before wages gets a market now and wages next season', older.marketGoats.length > 8 && older.marketGoats.every(g => g.listing.ask >= 0) && older.finance.startSeason === older.league.seasonNumber + 1 && older.news.some(n => n.message.includes('Transfers have changed')) && purse > 0);
  // A match that was waiting in an older save, from before opponents had line-ups
  await p.waitForTimeout(700);
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE')); delete s.competition.details.opponentRoster; s.matchHistory.forEach(m => delete m.report); s.goats.forEach(g => delete g.form); localStorage.setItem('GHM_AUTOSAVE', JSON.stringify(s)); });
  await p.reload(); await p.click(`[data-save-slot="${AUTO}"] button`); await playMatch(p); await p.waitForTimeout(700);
  check('A match waiting in an older save can be played', (await read(p)).matchHistory[0].report.rounds.length === 3);

  // Career from before the economy rework: keeps squad, money and trophies, moves to the new rules
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE'));
    delete s.rulesVersion; delete s.difficulty; delete s.finance; delete s.scouting; s.difficultyMultiplier = 1.8; s.money = 123456; s.trophyCabinet = [{ season: 1, name: 'Tin Pail', icon: '🏆' }];
    s.goats.forEach(g => { ['trainingIntensity', 'scoutKnowledge', 'potentialBias', 'weekGains', 'lastWeekGains', 'recovering', 'youth'].forEach(k => delete g[k]); });
    Object.assign(s.goats[s.goats.length - 1], { quality: 'wonderkid', value: 137280, age: 1 });
    Object.values(s.leagueTables).flat().forEach(t => { t.quality = 100; }); s.competition = null;
    localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
  await gameButton(p, 'load');
  await p.waitForTimeout(800);
  const conv = await p.evaluate(() => ({ before: JSON.parse(localStorage.getItem('GHM_SAVE')), after: JSON.parse(localStorage.getItem('GHM_AUTOSAVE')) }));
  const kid = conv.after.goats[conv.after.goats.length - 1];
  check('Old career keeps goats, stats, money and trophies', conv.after.money === 123456 && conv.after.trophyCabinet.length === 1 && conv.after.goats.length === conv.before.goats.length && conv.after.goats.every((g, i) => JSON.stringify(g.attributes) === JSON.stringify(conv.before.goats[i].attributes)));
  check('Old career moves to the new rules', conv.after.rulesVersion === 2 && conv.after.difficulty === 'steady' && !('difficultyMultiplier' in conv.after) && conv.after.leagueTables[5].every(t => t.quality < 30));
  check('Old wonder kid is revalued as a youngster', kid.value < 30000 && kid.quality !== 'wonderkid' && kid.youth === true, `$${kid.value}`);
  await screens(); await go(p, 'club', 'manager');
  await advance(3);
  check('Old career plays on after converting', await p.locator('header').count() > 0);

  // Save with duplicate team names (older versions could create these): loading must make them unique
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE')); const lvl = s.farm.leagueLevel;
    s.leagueTables[lvl][3].name = s.leagueTables[lvl][4].name; s.leagueTables[lvl === 1 ? 2 : 1][0].name = s.farm.name;
    localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
  await gameButton(p, 'load');
  await p.waitForTimeout(800);
  const names = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE')); return { all: Object.values(s.leagueTables).flat().map(t => t.name), farm: s.farm.name, own: s.leagueTables[s.farm.leagueLevel].filter(t => t.name === s.farm.name).length }; });
  check('Duplicate team names made unique on load', new Set(names.all).size === names.all.length && names.own === 1);

  await p.evaluate(() => localStorage.setItem('GHM_SAVE', '{not json'));
  await gameButton(p, 'load');
  check('Corrupt manual save shows error', await p.locator('text=could not be read').count() > 0);
  await p.evaluate(() => localStorage.removeItem('GHM_SAVE'));
  await gameButton(p, 'load');
  check('Missing manual save shows message', await p.locator('text=No saved game found').count() > 0);

  const p2 = await b.newPage(); p2.on('pageerror', e => errs.push(e.message));
  await p2.goto(URL); await p2.evaluate(() => localStorage.setItem('GHM_AUTOSAVE', '{not json')); await p2.reload();
  check('Corrupt autosave and no manual save: plain start screen', await p2.locator('text=Begin career').count() > 0 && await p2.locator('[data-save-slot]').count() === 0);

  check('No page errors', errs.length === 0, errs.join('; '));
  console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
  await b.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();
