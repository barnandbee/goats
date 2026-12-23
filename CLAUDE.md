# Goat Herd Manager (GHM2027)

A browser game: a football-manager-style sim where you run a goat herd. React 19 + Vite + Tailwind, no backend. All game state lives in one React state object in `src/App.jsx`.

## Layout

- `src/App.jsx`: top-level component. Holds `gameState`, the navigation, and which dialog is showing (one at a time, most urgent first).
- `src/planner.js`: the Continue button (`continueGame` plays days until something needs the player), upcoming fixtures, and the "Needs you" list.
- `src/rules.js`: every balance number: difficulty, league strength, goat values, potential, training growth, match performance, prizes. Change balance here, then run the simulator below.
- `src/transfers.js`: transfer windows, the market, haggling, bids for your goats, scouting trips, wages, debt and the club accounts. `src/components/Haggle.jsx`: the bid and offer dialogs.
- `src/match.js`: live matches: team talks, approaches, swaps, round scores, ratings, opponent report. `src/commentary.js`: every line Clive and Nan say, and the event for each stat.
- `src/career.js`: `createNewGame`, `appointCaptain`, `startNextSeason`.
- `src/engine.js`: game simulation. `advanceDay`, `startCompetition` (settles a finished match, or plays one straight through), `processEndOfSeason`. Functions take the previous state and return a new one.
- `src/utils.js`: goat creation, ids (`getUniqueId`), value calculation, achievements (`checkGlobalAchievements`).
- `src/constants.jsx`: names, teams, starting herds, manager styles, tactical roles.
- `src/save.js`: save/load to `localStorage`. Two slots: `GHM_SAVE` (manual, written by the Save button) and `GHM_AUTOSAVE` (written by `App.jsx` half a second after every state change and when the tab is hidden or closed).
- `src/screens/`: `Start`, `Home`, `Herd` (herd, market and goat page), `Training`, `Matches`, `Club` (money and buildings, manager, awards, saves), `MatchDay` (line-up, live match, result).
- `src/components/Shared.jsx`, `src/components/Modals.jsx`: shared pieces (buttons, segments, growth bar, `Sheet` dialog) and the dialogs.
- `src/format.js`: money, dates (always UTC), stat names, kit colour. `src/awards.js`: award descriptions.

## Look

- Phone first: bottom menu with Continue above it, cards instead of tables. From 1024px (`useIsWide`) there is a top menu and side-by-side panels.
- Serious design, silly words: jokes belong in news, results and empty states. No emoji in the interface (`newsText` strips them from news); use the pixel art.
- Colours are Tailwind names in `tailwind.config.js` (`ground`, `panel`, `line`, `ink`, `mute`, `deep`). `kit` is the club's kit colour and the main accent. Text on `kit` is `deep`.
- Abilities and stats out of 50 use the pastels in `STAT_BANDS` (`src/format.js`): coral, peach, yellow, lime, green, then purple above 50 (50 itself is green). Each step is about the standard of the next league. Growth bars stay white and kit colour, because kit colour there means potential.
- Text is Archivo. `.title` and `.figure` use the pixel font Jersey 10, which looks small for its size, so keep it at 24px or more. Use `nameSize` for big team and goat names so long words fit a phone.
- Tap targets are at least 44px and text at least 13px.

## Pixel art

- Everything is drawn in code. `src/art/pixels.js` is the small canvas (shapes, automatic shading and outline).
- Icons are 24x24 PNGs in `src/assets/icons`, written by `node scripts/make-icons.mjs`. Change the drawing in that script and run it again; don't edit the PNGs. A new award or trophy needs an `award-...` or `trophy-...` drawing there, named after it; without one it falls back to a cup.
- `src/art/goat.js` draws goat portraits in the browser. `lookOf(goat)` works the face out from fixed facts about the goat, so nothing extra is saved. Kids and old goats look their age, and some traits and names show. Matches store the `look` code so reports keep the right faces.
- `src/art/manager.js` draws the manager's picture (`PORTRAITS`, saved as `herder.portrait`). `ManagerFace` shows it.
- `src/art/badge.js` draws club badges from the club's name; the player's own badge uses the kit colour.
- `src/components/Art.jsx` has `Icon`, `Face`, `Badge`, `Pundit` and `PageTitle`. Show art at 24, 48 or 72px (icons, badges) and 32, 48, 64 or 96px (faces).

## Save system

The start screen offers the autosave (Continue) and the manual save (Load). Save, Load and New game are under Club > Game; Load loads the manual save.

The whole `gameState` is stored as JSON. Dates become strings in JSON, so `deserializeGame` in `src/save.js` converts them back and fills in fields missing from older saves. When adding to `gameState`:

- A new `Date` field must be revived in `deserializeGame`.
- A new top-level section or nested object must get a default in `deserializeGame`, or older saves will crash when the code reads it.

Players' existing saves live in their browsers, so changes must stay compatible with saves made by earlier versions.

`rulesVersion` marks which balance rules a save uses. `upgradeRules` in `src/save.js` converts careers from before the economy rework (no `rulesVersion`) to the current rules, keeping squad, money and trophies.

The game as it was before the economy and UI overhaul is kept on the `version-spare` branch. Don't change that branch.

## Things that unlock

Under Club > Manager, "Make it yours": the manager's picture and kit colour after five finished seasons (`canRestyle` in `src/career.js`), the club's name after 100 matches, the manager's name after 100 wins. A career from before pictures existed has no `herder.portrait`: it shows the goat, and the player may choose once straight away.

Awards are listed in `src/awards.js` and are secret until earned. A new one needs a description there, a drawing in `scripts/make-icons.mjs`, and code that adds it to `record.managerAwards`.

## Transfers and money

- Two windows a season, worked out by `getWindow` from the league calendar and never stored: season start until the day before matchday 2, and the day after matchday 3 until the day before matchday 5. The last day is deadline day. Buying, selling, bids and swaps only happen in a window. Continue stops when one opens, on deadline day, when a scout returns and when payday leaves the club in debt.
- `marketGoats` and `scouting.finds` are goats with a `listing` (`kind` sale, star, stray or scout; `club`, `mood`, `ask`, `floor`, `patience`, `off`). They are saved, so a reload can't re-roll them. `floor` and an offer's `max` must never be shown.
- `placeBid` and `askForMore` run the haggling. A bid under three quarters of the floor is an insult and costs two patience.
- `getInterest` decides whether a goat would join: willing, persuaded by extra wages (`wageFactor`), or refuses.
- A new signing can't attract bids in the window it arrived in (`arrived`), so goats can't be bought cheap and sold straight on.
- A club with fewer than four goats is always offered free strays, even with the window shut, so nobody gets stuck.
- Wages are paid on Mondays, with a seventh of the season's shop and kit income. Money can go below zero. After `DEBT_WEEKS` Mondays in debt the board sells a goat (or a building, if the herd is small).
- `finance.season` holds the accounts. Any new way of earning or spending should go through `book`. Saves from before wages start paying them the season after they are loaded (`finance.startSeason`).

## Match day

- One round per tested stat. `competition.stage` goes `select` (line-up, team talk), `live`, `result`. `competition.live` holds the match in progress and is saved after every step, so a reload can't lose or re-roll a round.
- Before each round the player picks an approach and may make one swap. Goats that come off can't return, and tiredness builds up round by round.
- Decisions should be worth about 8-10% of the score: they tip close matches, and a much better herd still wins. `RIVAL_CRAFT` in `src/match.js` makes rivals a little stronger to balance that. Skipping plays the rest at a steady pace.
- The scouting eye decides how much of the opponents is shown (`SCOUT_LEVELS`).
- Commentary: Clive is a deadpan broadcaster, Nan is a retired champion goat who disapproves. No line repeats within a match. Don't use he/she for goats in the squad.
- Results keep a full report for the last 30 matches (`REPORTS_KEPT` in `src/engine.js`). A goat's last five ratings are in `goat.form`.

## Game rules the code relies on

- A goat's true potential must never be shown. Screens use `getPotentialRange` / `describePotential`, which narrow as `scoutKnowledge` rises, and values are based on that visible range.
- `trainingFocus` and `trainingIntensity` are the player's plan and are never overwritten by the engine; an exhausted goat gets `recovering: true` instead.

- Team names must be unique across all leagues, including the player's club. League fixtures are matched by name, so a duplicate can stop a season from finishing. `ensureUniqueTeamNames` in `src/utils.js` repairs old saves on load; the rename screen refuses taken names.
- Only one match is played per day (league on Saturdays, cup on Wednesdays, Champions Bleat on Tuesdays, World Cup every 4-5 days). A cup match whose date was taken by another match is played on the next free day (`isDue` in `advanceDay`).
- The season ends (season summary appears) only once the league is finished and the cup, Champions Bleat and World Cup are all over. This check is at the end of `startCompetition`, so every competition branch must reach it.
- `<select>` values are strings but goat ids are usually numbers: convert back before comparing ids.

## Commands

- `npm ci`: install
- `npm run dev`: dev server
- `npm run build`: production build into `dist/`
- `npm run lint`: ESLint (there are some pre-existing unused-variable errors)

The browser tests find things by `data-` attributes (`data-nav`, `data-modal`, `data-continue`, `data-goat`...), with shared steps in `scripts/helpers.cjs`. Keep those attributes when changing screens.

## Testing save/load

`scripts/test-save-load.cjs` plays a game in headless Chromium (Playwright), saves, reloads, continues, and checks autosave, old-format, corrupt and missing saves. Run it against the production build:

```
npm run build
npx vite preview --port 4173 &
node scripts/test-save-load.cjs
```

Every check should print `PASS`; the script exits non-zero if any fail.

## Playtesting

`scripts/playtest-bot.cjs` plays whole careers automatically: matches, offers, season ends, World Cups, plus buying, upgrades, training, tools, selling and exhibitions. It reports crashes, seasons that never end, skipped matches, duplicate team names and broken numbers in the save.

```
node scripts/playtest-bot.cjs 8 4            # 4 games of 8 seasons in parallel
STRESS=1 node scripts/playtest-bot.cjs 6 4   # World Cup + Champions Bleat + cup + league in one season
```

`scripts/test-features.cjs` checks the Continue button, match day, transfers, wages and debt, the Dice of Destiny, difficulty, training plans, quick sales, unique team names in new games, club renaming, and the Top O' The World award.

All three test scripts run against the preview server above. Run them after any change to the engine or save code.

## Balance

`scripts/simulate-careers.mjs` plays careers against the rules without a browser and reports how fast clubs climb, for four ways of running a club on each difficulty.

```
node scripts/simulate-careers.mjs 40 15 5 steady   # careers, seasons, starting league, difficulty
```

`scripts/simulate-matches.mjs` shows how often good, bad and no decisions win against weaker and stronger herds. `scripts/match-players.mjs` holds the simulated players.

Targets, starting in League 5: Brisk up to about 2 seasons per league, Steady 2-3 (up to 4 near the top), Long Haul 4-5. `develop` (training youngsters) must climb faster than `flip` (selling them) on Steady and Long Haul. Wages should take about half of income on Steady (`MONEY=1` in front of the command prints this), and `splash`, which buys everything and never sells, should run into debt in the lower leagues.

## Deployment

GitHub Pages at https://barnandbee.github.io/goats/. `.github/workflows/deploy.yml` builds and deploys on every push to `main`. `vite.config.js` sets `base: '/goats/'` to match the repo name.
