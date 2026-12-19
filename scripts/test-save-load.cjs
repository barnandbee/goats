const { chromium } = require('playwright');
// Run against the production build: npm run build && npx vite preview --port 4173, then: node scripts/test-save-load.cjs
const URL = process.env.GAME_URL || 'http://localhost:4173/goats/';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  let dialogAnswer = true; p.on('dialog', d => dialogAnswer ? d.accept() : d.dismiss());
  const header = async () => (await p.locator('header').innerText()).replace(/\s*\n+\s*/g,' | ');
  const clearModals = async () => {
    for (let i=0;i<5;i++) {
      if (await p.locator('button:has-text("Decline")').count()) { await p.click('button:has-text("Decline")'); continue; }
      if (await p.locator('button:has-text("Acknowledge")').count()) { await p.click('button:has-text("Acknowledge")'); continue; }
      break;
    }
  };
  await p.goto(URL);
  console.log('1. Fresh start has no Continue panel:', await p.locator('text=Saved Career').count() === 0);
  await p.fill('input[placeholder="Enter name..."]', 'Tester');
  await p.locator('form h3').first().click();
  await p.locator('form .md\\:grid-cols-5 > div').first().click();
  await p.click('button[type=submit]');
  for (let i=0;i<3;i++) await p.locator('button:has-text("Vanguard")').first().click();
  await p.click('button:has-text("Lock In Formation")');
  await p.locator('.fixed .cursor-pointer').first().click();
  await p.click('button:has-text("Confirm Captain")');
  for (let i=0;i<4;i++) { await p.click('header button'); await clearModals(); }
  await p.click('aside button:has-text("My Herd")');
  const before = { header: await header(), herd: await p.locator('main').innerText() };
  await p.click('aside button:has-text("Save")');
  console.log('2. Save notification:', await p.locator('text=Saved!').count() > 0);
  console.log('   Before save:', before.header);

  await p.reload();
  const panel = await p.locator('text=Saved Career').locator('..').innerText().catch(()=>null);
  console.log('3. After reload, Continue panel:', panel && panel.replace(/\n/g,' | '));
  await p.click('button:has-text("Continue")');
  await p.waitForSelector('header');
  await p.click('aside button:has-text("My Herd")');
  const after = { header: await header(), herd: await p.locator('main').innerText() };
  console.log('4. After load:', after.header);
  console.log('   Header identical:', before.header === after.header, '| Herd screen identical:', before.herd === after.herd);
  const formationModal = await p.locator('text=Tactical Setup').count(), captainModal = await p.locator('text=Confirm Captain').count();
  console.log('   Setup modals re-shown (should be 0):', formationModal + captainModal);

  for (let i=0;i<2;i++) { if (await p.locator('header button:has-text("Advance Day")').count()) { await p.click('header button'); await clearModals(); } }
  console.log('5. After advancing 2 days on loaded game:', await header());
  console.log('   League match triggered on Saturday:', await p.locator('text=Match Pending').count() > 0);

  dialogAnswer = false; await p.locator('aside button:has-text("New")').dispatchEvent('click');
  console.log('6. New Game cancelled keeps game:', await p.locator('header').count() > 0);
  dialogAnswer = true; await p.locator('aside button:has-text("Load")').dispatchEvent('click');
  console.log('7. In-game Load restores save date:', (await header()).includes('Fri Mar 05 2027'));

  // Legacy save: strip sections older versions didn't have, add a Wednesday bleat date
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_SAVE'));
    delete s.worldCup; delete s.nationalCup; delete s.assistantHerders; delete s.farm.inventory; delete s.league.hasRolledDiceThisSeason;
    s.championsBleat.nextMatchDate = '2027-03-10T12:00:00.000Z'; localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
  await p.locator('aside button:has-text("Load")').dispatchEvent('click');
  for (const scr of ['Competitions','Pastures','Manager Profile','Dashboard']) await p.click(`aside button:has-text("${scr}")`);
  await p.click('header button'); await clearModals();
  console.log('8. Legacy save loads and plays:', (await header()).includes('Sat Mar 06 2027'));

  await p.evaluate(() => localStorage.setItem('GHM_SAVE', '{not json'));
  await p.locator('aside button:has-text("Load")').dispatchEvent('click');
  console.log('9. Corrupt save shows error:', await p.locator('text=could not be read').count() > 0);
  await p.evaluate(() => localStorage.removeItem('GHM_SAVE'));
  await p.locator('aside button:has-text("Load")').dispatchEvent('click');
  console.log('10. Missing save shows message:', await p.locator('text=No saved game found').count() > 0);

  await p.reload();
  console.log('11. No save -> start screen without Continue:', await p.locator('text=Begin Career').count() > 0 && await p.locator('text=Saved Career').count() === 0);
  console.log('Page errors:', errs);
  await b.close();
})();
