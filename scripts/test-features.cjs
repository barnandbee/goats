const { chromium } = require('playwright');
const { read, settle, beginCareer, setUpTeam, go, gameButton, playMatch } = require('./helpers.cjs');
// Checks individual features that the playtest bot can't judge on its own.
// Run against the production build: npm run build && npx vite preview --port 4173, then: node scripts/test-features.cjs
const URL = process.env.GAME_URL || 'http://localhost:4173/goats/';
const results = [];
const check = (label, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  (' + detail + ')' : ''}`); };

const setDial = (p, amount) => p.locator('[data-dial] input').evaluate((el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }, amount);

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

  // Match day: line-up, team talk, three live rounds with decisions, report
  const live = async () => (await read(page)).competition.live;
  const names = r.competition.details.opponentRoster.map(g => g.name); const eye = r.herder.stats.scouting;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('[data-option="report"]');
  const reportText = await page.locator('[data-opponent-report]').innerText();
  check('Opponent report shows their goats and holds back what scouting has not found', names.every(n => reportText.includes(n)) && (eye >= 6 || (/Scouting eye 6/.test(reportText) && !/Their best/.test(await page.locator('[data-rounds]').innerText()))));
  await page.click('[data-option="lineup"]');
  for (let i = 0; i < 3; i++) await page.locator('[data-roster] [aria-pressed="false"]:not([disabled])').first().click();
  check('No opponent shares a name with your goats', !names.some(n => r.goats.some(g => g.name === n)));
  check('Three goats can be picked by hand', await page.locator('[data-roster] [aria-pressed="true"]').count() === 3);
  await page.click('[data-to-talk]'); await page.click('[data-talk="calm"]'); await page.click('[data-start]');
  await page.waitForTimeout(3300);
  check('Commentary arrives line by line', await page.locator('[data-commentary] li').count() >= 2 && await page.locator('[data-commentary] li').count() < 8);
  await settle(page); const first = await live();
  check('Round one is saved while it is being played', first.phase === 'playing' && first.rounds.length === 1 && first.talk === 'calm');
  await page.reload(); await page.click('[data-save-slot] button');
  check('A reload goes back to the same match', await page.locator('[data-modal="live"]').count() === 1 && JSON.stringify((await live()).rounds) === JSON.stringify(first.rounds));
  await page.click('[data-skip-round]');
  await page.locator('[data-swap]').first().click(); const sub = await page.locator('[data-sub]').first().getAttribute('data-sub');
  await page.locator('[data-sub]').first().click();
  check('Only one swap is allowed before a round', await page.locator('[data-swap]').count() === 0 && await page.locator('[data-undo-swap]').count() === 1);
  await page.click('[data-approach] [data-option="hard"]'); await page.click('[data-next-round]'); await settle(page);
  const second = await live();
  check('The swap and the approach count in round two', second.rounds[1].approach === 'hard' && second.rounds[1].mine.some(g => g.name === sub) && second.off.length === 1);
  await page.click('[data-skip-round]');
  check('A goat that came off cannot come back', (await page.locator('[data-swap]').first().click(), await page.locator('[data-sub]').evaluateAll((els, off) => els.every(e => e.dataset.sub !== off), r.goats.find(g => g.id === second.off[0]).name)));
  await page.click('[data-next-round]'); await page.click('[data-skip-round]');
  const board = await page.locator('[data-score]').allInnerTexts(); await page.click('[data-to-report]');
  check('The report has the same score as the match', JSON.stringify(await page.locator('[data-modal="result"] [data-score]').allInnerTexts()) === JSON.stringify(board), board.join(' to '));
  await settle(page); const played = await read(page); const mark = played.matchHistory[0].report;
  check('Everyone who played gets a rating, a tired body and a place in the report', mark.mine.length === 4 && mark.mine.every(g => { const now = played.goats.find(x => x.name === g.name); return now.form[0] === g.rating && now.condition < r.goats.find(x => x.name === g.name).condition; }));
  check('Round scores add up to the result', mark.rounds.reduce((t, x) => t + x[0], 0) === played.matchHistory[0].pScore && String(played.matchHistory[0].pScore) === board[0]);
  await page.click('[data-modal="result"] button');
  if (await page.locator('[data-offer]').count()) await page.locator('[data-offer]').first().click();
  await go(page, 'matches'); await page.locator('[data-past-match]').first().click();
  check('A past result opens its report', /Goat of the match/.test(await page.locator('[data-modal="past-match"]').innerText()));
  await page.click('[data-modal="past-match"] [aria-label="Close"]');
  await page.close();

  // Transfers: windows, haggling, refusals, wages, debt, scouting trips
  const m = await b.newPage({ viewport: { width: 390, height: 844 } }); m.on('pageerror', e => errs.push(e.message)); m.on('dialog', d => d.accept());
  const now = async () => { await settle(m); return read(m); };
  const load = async (change) => { await settle(m); await m.evaluate(`(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE')); (${change})(s); localStorage.setItem('GHM_SAVE', JSON.stringify(s)); })()`); await gameButton(m, 'load'); return now(); };
  const listed = (s, id) => s.marketGoats.find(g => g.id === id);
  const openBid = async (goat) => { await go(m, 'home'); await go(m, 'herd', 'market'); if (goat.listing.kind === 'star') await m.click('[data-option="star"]'); await m.locator(`main [data-goat="${goat.name}"] [data-buy]`).click(); };
  await m.goto(URL); await beginCareer(m, { name: 'Dealer', club: 3, portrait: 'duck' }); await setUpTeam(m);
  let t = await load((s) => { s.money = 500000; s.sponsorshipOffer = null; s.rivalOffer = null; s.marketGoats.filter(g => g.listing.kind === 'sale').forEach((g, i) => { g.name = `Lot ${i}`; g.listing = { ...g.listing, mood: 'fair', ask: 20000, floor: 16340, patience: 3 }; }); const top = s.marketGoats.find(g => g.listing.kind === 'star'); top.name = 'Too Good'; Object.keys(top.attributes).forEach(k => { top.attributes[k] = 49; }); });
  const lots = t.marketGoats.filter(g => g.listing.kind === 'sale');
  await go(m, 'herd', 'market');
  check('The first transfer window is open, with goats from named clubs', await m.locator('[data-window="open"]').count() === 1 && lots.length >= 5 && lots.every(g => g.listing.club) && /Fri 12 Mar/.test(await m.locator('[data-window]').innerText()));
  await m.click('[data-option="star"]');
  check('A star far above the club will not join', await m.locator('[data-goat="Too Good"] [data-buy]').isDisabled() && /wants a bigger club/.test(await m.locator('[data-goat="Too Good"]').innerText()));
  await openBid(lots[0]);
  const bidTo = async (amount) => { await setDial(m, amount); await m.click('[data-bid]'); };
  await bidTo(14000); t = await now(); const after1 = listed(t, lots[0].id).listing;
  check('A low bid is countered and costs patience', after1.patience === 2 && after1.ask === 18200 && t.money === 500000 && await m.locator('[data-said]').count() === 1, `${after1.said}`);
  check('What the seller would really take is never shown', !/16,3/.test(await m.locator('[data-modal]').innerText()));
  await m.reload(); await m.locator('[data-save-slot] button').first().click(); t = await now();
  check('Reloading does not reset the haggling', JSON.stringify(listed(t, lots[0].id).listing) === JSON.stringify(after1));
  await openBid(lots[0]); await bidTo(16500); t = await now();
  const signing = t.goats.find(g => g.name === 'Lot 0');
  check('A fair bid is accepted and only that much is paid', !!signing && t.money === 500000 - 16500 && !listed(t, lots[0].id) && t.finance.season.bought === 16500);
  const has = (s, name) => s.record.managerAwards[name] === 1 && s.news.some(n => n.message.includes(name));
  check('Paying less than the asking price earns Wheely Negative', has(t, 'Wheely Negative') && !t.record.managerAwards['Plucked from Obscurity?']);
  await openBid(lots[1]); await bidTo(10000); await bidTo(10000); t = await now();
  check('Two insulting bids end the talks', listed(t, lots[1].id).listing.off === true && /Talks are off/.test(await m.locator('[data-modal="bid"]').innerText()));
  await m.click('[data-modal="bid"] [aria-label="Close"]');
  await go(m, 'herd', 'mine'); await m.locator(`[data-goat="Lot 0"] button`).first().click();
  check('A new signing cannot be put up for bids in the same window', await m.locator('[data-for-sale]').count() === 0 && await m.locator('[data-sell]').count() === 1);
  await m.click('[data-back]'); const other = t.goats.find(g => g.name !== 'Lot 0');
  await m.locator(`[data-goat="${other.name}"] button`).first().click(); await m.click('[data-for-sale="no"]'); t = await now();
  check('A goat can be put up for bids', t.goats.find(g => g.id === other.id).forSale === true);

  // A rival bid: ask for more than they started with, inside what they would pay
  t = await load((s) => { const goat = s.goats[0]; s.rivalOffer = { type: 'cash', goat, rivalName: 'Test Rivals', price: 5000, max: 6000, patience: 2, said: null }; });
  const asking = t.goats[0]; const purse = t.money;
  await m.click('[data-ask-more]'); await setDial(m, 6000); await m.click('[data-ask-send]'); t = await now();
  check('Asking a buyer for more can raise the price', t.money === purse + 6000 && !t.goats.some(g => g.id === asking.id) && t.rivalOffer === null);

  check('Talking a buyer up earns Wheely Dealy', has(t, 'Wheely Dealy'));
  t = await load((s) => { delete s.record.managerAwards['Wheely Dealy']; s.rivalOffer = { type: 'cash', goat: s.goats[0], rivalName: 'Test Rivals', price: 5000, max: 5000, patience: 2, said: null }; });
  await m.click('[data-offer="accept"]'); t = await now();
  check('Taking the first bid does not earn it', !t.record.managerAwards['Wheely Dealy']);

  // Payday, debt and the board
  t = await load((s) => { s.money = 100000; s.rivalOffer = null; });
  const monday = async () => { for (let i = 0; i < 40; i++) { if (await m.locator('[data-modal="match"]').count()) { await playMatch(m); continue; } if (await m.locator('[data-offer]').count()) { await m.locator('[data-offer]').first().click(); continue; } if (await m.locator('[data-modal]').count()) { await m.locator('[data-modal] button').last().click(); continue; } await go(m, 'herd', 'market'); await m.click('[data-next-day]'); const s = await now(); if (new Date(s.date).getUTCDay() === 1) return s; } };
  t = await monday();
  check('Wages are paid on Monday and shown in the accounts', t.finance.season.wages > 0 && t.finance.season.shop > 0 && t.finance.debtWeeks === 0, `$${t.finance.season.wages} wages`);
  await load((s) => { s.money = -50000; s.finance.debtWeeks = 2; s.rivalOffer = null; s.sponsorshipOffer = null; s.competition = null; const d = new Date(s.date); d.setUTCDate(d.getUTCDate() - 1); s.date = d.toISOString(); });
  await m.click('[data-continue]'); t = await now(); const herd = t.goats.length;
  check('Three Mondays in debt and the board sells a goat', t.rivalOffer?.debt === true && await m.locator('[data-offer="decline"]').count() === 0 && t.finance.debtWeeks === 0);
  await m.click('[data-offer="accept"]'); t = await now();
  check('The money from that sale reaches the club', t.goats.length === herd - 1 && t.money > -50000 - t.finance.season.wages);

  // Scouts, and the market once the window shuts
  await load((s) => { s.money = 200000; s.rivalOffer = null; });
  await go(m, 'herd', 'market'); await m.click('[data-option="scout"]'); await m.click('[data-send="villages"]'); t = await now();
  check('Sending a scout costs money and takes time', t.money < 200000 && t.scouting.trip.days === 9 && await m.locator('[data-trip="villages"]').count() === 1);
  check('Sending a scout earns Scout and About', has(t, 'Scout and About'));
  await load((s) => { s.scouting.trip.days = 1; s.rivalOffer = null; s.competition = null; });
  await m.click('[data-continue]'); t = await now();
  check('The scout comes back with goats and Continue stops for it', t.scouting.trip === null && t.scouting.finds.length >= 2 && t.scouting.finds.every(g => g.listing.kind === 'scout' && g.age <= 2));
  t = await load((s) => { s.rivalOffer = null; s.sponsorshipOffer = null; s.competition = null; s.money = 900000; s.league.status = 'active'; s.leagueTables[s.farm.leagueLevel].forEach(x => { x.P = 0; }); });
  const found = t.scouting.finds[0]; await go(m, 'home'); await go(m, 'herd', 'market'); await m.click('[data-option="scout"]'); await m.locator(`main [data-goat="${found.name}"] [data-buy]`).first().click(); await m.click('[data-pay-asking]'); t = await now();
  check('Signing a scouted goat earns Plucked from Obscurity?', has(t, 'Plucked from Obscurity?'));
  await go(m, 'club', 'awards');
  check('The new awards have their own pictures', await m.locator('[data-award="Plucked from Obscurity?"] img').evaluate(i => i.complete && i.naturalWidth === 24) && new Set(await m.locator('[data-award] img').evaluateAll(l => l.map(i => i.src))).size === await m.locator('[data-award]').count());

  // Manager's picture, kit colour and stat colours
  await go(m, 'club', 'manager');
  check('The picture chosen at the start is kept, and locked with the kit colour for five seasons', t.herder.portrait === 'duck' && await m.locator('[data-restyle]').count() === 0 && /After 5 seasons/.test(await m.locator('[data-style="kit"]').innerText()));
  await load((s) => { s.league.seasonNumber = 6; }); await go(m, 'club', 'manager');
  await m.click('[data-restyle="portrait"]'); await m.click('[data-portrait="hen"]'); await m.click('[data-restyle="kit"]'); await m.click('[data-kit="#3B82F6"]'); t = await now();
  check('Both can be changed after five seasons', t.herder.portrait === 'hen' && t.farm.kitColor === '#3B82F6');
  await load((s) => { s.league.seasonNumber = 2; delete s.herder.portrait; }); await go(m, 'club', 'manager');
  await m.click('[data-restyle="portrait"]'); await m.click('[data-portrait="cow"]'); t = await now();
  check('A career from before pictures can choose one, once', t.herder.portrait === 'cow' && await m.locator('[data-restyle]').count() === 0);
  await load((s) => { s.goats[0].name = 'Mixed Bag'; Object.keys(s.goats[0].attributes).forEach((k, i) => { s.goats[0].attributes[k] = [5, 15, 25, 35, 45, 51][i % 6]; }); });
  await go(m, 'herd', 'mine'); await m.locator('[data-goat="Mixed Bag"] button').first().click();
  check('Stats are coloured by level', new Set(await m.locator('[data-stat-wheel] tspan').evaluateAll(l => l.map(e => e.getAttribute('fill')))).size === 6);
  await load((s) => { const g = s.goats.find(x => x.name === 'Mixed Bag'); Object.keys(g.attributes).forEach((k, i) => { g.attributes[k] = i === 0 ? 51 : i === 1 ? 50 : 40; }); });
  await go(m, 'herd', 'mine'); await m.locator('[data-goat="Mixed Bag"] button').first().click();
  const shades = await m.locator('[data-stat-wheel] tspan').evaluateAll(l => Object.fromEntries(l.map(e => [e.textContent, e.getAttribute('fill')])));
  check('Only stats over 50 are purple, not 50 itself', shades[50] === shades[40] && shades[51] !== shades[50]);
  await m.click('[data-back]');
  t = await load((s) => { s.rivalOffer = null; s.sponsorshipOffer = null; s.competition = null; s.leagueTables[s.farm.leagueLevel].forEach(x => { x.P = 6; }); });
  await go(m, 'home'); await go(m, 'herd', 'market');
  check('Late in the season the window is shut', await m.locator('[data-window="shut"]').count() === 1 && await m.locator('[data-buy]').count() === 0 && await m.locator('[data-next-day]').count() === 0);
  await go(m, 'herd', 'mine'); await m.locator('[data-goat] button').first().click();
  check('Goats cannot be sold while the window is shut', await m.locator('[data-sell]').count() === 0);
  await m.close();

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
  const awardTile = p.locator('[data-award="Top O\' The World"]');
  check("Award shown with its icon and description", /Top O' The World[\s\S]*Won the Goat World Cup/.test(await awardTile.innerText()) && await awardTile.locator('img').evaluate(i => i.complete && i.naturalWidth === 24));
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
  await playMatch(p);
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
