// Shared steps for the browser tests. They find things by data attributes, not by wording or styling.
const read = (p, key = 'GHM_AUTOSAVE') => p.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const settle = (p) => p.waitForTimeout(700); // autosave runs half a second after a change

const beginCareer = async (p, { name = 'Tester', club = 0, style = 0, difficulty, portrait } = {}) => {
  await p.fill('[data-name]', name);
  await p.locator('[data-choose="style"] button').nth(style).click();
  await p.locator(`[data-choose="club"] button:has([data-club="L${club + 1}"])`).click();
  if (portrait) await p.click(`[data-portrait="${portrait}"]`);
  if (difficulty) await p.click(`[data-choose="difficulty"] button:has-text("${difficulty}")`);
  await p.click('button[type=submit]');
};
const setUpTeam = async (p) => {
  for (let i = 0; i < 3; i++) await p.locator('[data-modal="formation"] [data-option="vanguard"]').nth(i).click();
  await p.click('[data-modal="formation"] button:has-text("Set formation")');
  await p.locator('[data-modal="captain"] [data-goat-option]').first().click();
  await p.click('[data-modal="captain"] button:has-text("Name captain")');
};
// Opens a screen from the main menu, e.g. go(p, 'club', 'manager'). dispatchEvent works even behind a dialog.
const go = async (p, screen, tab) => {
  await p.locator(`[data-nav="${screen}"]`).dispatchEvent('click');
  if (tab) await p.locator(`main [data-option="${tab}"]`).first().dispatchEvent('click');
};
const gameButton = async (p, action) => { await go(p, 'club', 'game'); await p.locator(`[data-game="${action}"]`).dispatchEvent('click'); };

// Plays the waiting match to the end: picks a side, skips to the result and closes it
const playMatch = async (p) => { await p.click('[data-pick-best]'); await p.click('[data-skip-match]'); await p.click('[data-modal="result"] button'); };

module.exports = { read, settle, beginCareer, setUpTeam, go, gameButton, playMatch };
